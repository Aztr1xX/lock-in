//! Live mode: the app sends camera frames and gets back what the models saw in each one.
//!
//! Input on stdin, repeated: width (u32, little-endian), height (u32), then width x height x 3
//! bytes of RGB. A width of 0 means stop. Output on stdout: one JSON line per frame.
//!
//! Each frame gets one detector pass over the whole picture, the pose model on the biggest
//! person, and a second detector pass on a crop around the wrists (or the lower half of the
//! person when the wrists aren't visible), which is where a phone actually is.
//!
//! The small detector is quick enough for every check but misses many phones that aren't close to
//! the camera. So when it even half-suspects one, a stronger and slower detector looks at just that
//! spot, at most once a second, and has the last word.

use crate::runtime::{self, Engine};
use crate::vision::{self, Detection, Keypoint, Manifest, ModelInfo};
use image::{imageops, RgbImage};
use serde_json::{json, Value};
use std::io::Read;
use std::path::Path;
use std::time::Instant;

/// COCO keypoint order: 9 and 10 are the wrists, 5 and 6 the shoulders.
const LEFT_WRIST: usize = 9;
const RIGHT_WRIST: usize = 10;

/// Detector scores for a person: clear enough on its own, clear enough with a head or shoulder,
/// and faint, which needs both shoulders.
const CLEAR_PERSON: f32 = 0.55;
const PERSON: f32 = 0.45;
const FAINT_PERSON: f32 = 0.25;
/// A thing that scores as both a phone and a tablet is a tablet from this share of its phone
/// score. An iPad in someone's hands often scores a little higher as a phone; a real phone hardly
/// ever scores half as high as a tablet.
const TABLET_SHARE: f32 = 0.5;
/// Score from which something the small detector calls a phone is worth a second opinion.
const SUSPECT: f32 = 0.3;
/// The stronger detector agrees there may be a phone from this score; from 0.4 it's one by itself.
const AGREES: f32 = 0.2;
/// The highest score for a phone the stronger detector doesn't see at all: just under counting.
const NOT_COUNTED: f32 = 0.39;
/// Boxes overlapping more than this are the same suspected phone, moved a little.
const SAME_SPOT: f32 = 0.2;
/// How long an answer about one spot is good for, so checking faster never asks more often.
const OPINION_SECS: f64 = 0.95;
/// Each time it sees no phone at a spot again, that answer is good for twice as long, up to this:
/// a mouse or a calculator that looks a bit like a phone shouldn't keep the processor busy.
const NO_PHONE_SECS: f64 = 3.8;

/// The stronger detector's last answer.
struct Opinion {
    at: Instant,
    spot: [f32; 4],
    phones: Vec<Detection>,
    good_for: f64,
}

/// Share of a person box inside a bigger one from which it's the same person.
const SAME_PERSON: f32 = 0.8;
/// How much clearer than usual a phone must be to count without a wrist beside it.
const SURE_PHONE: f32 = 0.05;

pub struct Models {
    detector: (ModelInfo, ort::session::Session),
    hands: (ModelInfo, ort::session::Session),
    pose: (ModelInfo, ort::session::Session),
    second: Option<(ModelInfo, ort::session::Session)>,
    opinion: Option<Opinion>,
    coco80: Vec<String>,
    pub engine: Engine,
}

fn find<'a>(m: &'a Manifest, id: &str) -> Result<&'a ModelInfo, String> {
    m.models
        .iter()
        .find(|x| x.id == id)
        .ok_or_else(|| format!("model {id} isn't in the manifest"))
}

impl Models {
    /// Opens the three models of one check from the manifest. Tries the graphics chip first
    /// when asked, and falls back to the CPU.
    pub fn open(
        dir: &Path,
        check: &str,
        prefer_gpu: bool,
        ort_path: Option<&Path>,
    ) -> Result<(Models, ort::environment::Environment), String> {
        let manifest: Manifest = serde_json::from_slice(
            &std::fs::read(dir.join("manifest.json")).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        let c = manifest
            .checks
            .iter()
            .find(|c| c.name == check)
            .ok_or_else(|| format!("no check named {check}"))?;
        let env = runtime::load(ort_path)?;
        // On the CPU, one thread: the small detectors barely get faster with more (CI: 30 ms on one
        // core against 21 ms on four) but use more CPU time in total, and studying comes first.
        let engines: &[Engine] = if prefer_gpu {
            &[Engine::Gpu, Engine::Cpu1]
        } else {
            &[Engine::Cpu1]
        };
        let mut last_err = String::new();
        for &engine in engines {
            let open = |id: &str| -> Result<(ModelInfo, ort::session::Session), String> {
                let m = find(&manifest, id)?.clone();
                let e = if engine.is_gpu() && m.cpu_only {
                    Engine::Cpu
                } else {
                    engine
                };
                let s = runtime::open(&env, &dir.join(&m.file), e)?;
                Ok((m, s))
            };
            match (|| Ok::<_, String>((open(&c.frame)?, open(&c.hands)?, open(&c.pose)?)))() {
                Ok((detector, hands, pose)) => {
                    // Without its file (or if it won't open) the check still works, just less well.
                    let second = c.second.as_deref().and_then(|id| {
                        let m = find(&manifest, id).ok()?.clone();
                        let e = if m.cpu_only { Engine::Cpu1 } else { engine };
                        let s = runtime::open(&env, &dir.join(&m.file), e).ok()?;
                        Some((m, s))
                    });
                    let coco80 = manifest.coco80.clone();
                    return Ok((
                        Models {
                            detector,
                            hands,
                            pose,
                            second,
                            opinion: None,
                            coco80,
                            engine,
                        },
                        env,
                    ));
                }
                Err(e) => last_err = e,
            }
        }
        Err(last_err)
    }

    fn detect(&mut self, which: Which, img: &RgbImage) -> Result<Vec<Detection>, String> {
        let (info, session) = match which {
            Which::Frame => (&self.detector.0, &mut self.detector.1),
            Which::Hands => (&self.hands.0, &mut self.hands.1),
        };
        let input = vision::prepare_detector(img, info);
        let raw = infer(session, &input)?;
        let outs: Vec<vision::Output> = raw
            .iter()
            .map(|(n, s, d)| vision::Output {
                name: n,
                shape: s.clone(),
                data: d,
            })
            .collect();
        Ok(vision::decode_detector(
            info,
            &outs,
            input.map,
            0.25,
            &self.coco80,
        ))
    }

    /// Asks the stronger detector about the phone suspected at `spot`: the phones it sees there, or
    /// None when there's no stronger detector. An answer about one spot is good for a while (see above).
    fn ask(
        &mut self,
        frame: &RgbImage,
        spot: [f32; 4],
        person: [f32; 4],
    ) -> Result<Option<Vec<Detection>>, String> {
        let Some((info, session)) = self.second.as_mut() else {
            return Ok(None);
        };
        let mut good_for = OPINION_SECS;
        if let Some(o) = &self.opinion {
            if vision::iou(o.spot, spot) > SAME_SPOT {
                if o.at.elapsed().as_secs_f64() < o.good_for {
                    return Ok(Some(o.phones.clone()));
                }
                if o.phones.is_empty() {
                    good_for = (o.good_for * 2.0).min(NO_PHONE_SECS);
                }
            }
        }
        let cb = spot_box(frame, spot, person);
        let input = vision::prepare_detector(&cut(frame, cb), info);
        let raw = infer(session, &input)?;
        let outs: Vec<vision::Output> = raw
            .iter()
            .map(|(n, s, d)| vision::Output {
                name: n,
                shape: s.clone(),
                data: d,
            })
            .collect();
        let mut phones = vision::decode_detector(info, &outs, input.map, AGREES, &self.coco80);
        phones.retain(|d| d.cls == "cell phone");
        for d in &mut phones {
            d.box_ = shifted(d.box_, cb);
        }
        self.opinion = Some(Opinion {
            at: Instant::now(),
            spot,
            phones: phones.clone(),
            good_for: if phones.is_empty() {
                good_for
            } else {
                OPINION_SECS
            },
        });
        Ok(Some(phones))
    }

    fn pose(&mut self, img: &RgbImage, person: [f32; 4]) -> Result<Vec<Keypoint>, String> {
        let input = vision::prepare_pose(img, &self.pose.0, person);
        let raw = infer(&mut self.pose.1, &input)?;
        let outs: Vec<vision::Output> = raw
            .iter()
            .map(|(n, s, d)| vision::Output {
                name: n,
                shape: s.clone(),
                data: d,
            })
            .collect();
        Ok(vision::decode_pose(&outs, input.map))
    }

    /// Looks at one frame.
    pub fn look(&mut self, frame: &RgbImage) -> Result<Value, String> {
        let t0 = Instant::now();
        // In a dark room the models see far better in a brightened copy. The app still judges
        // "covered" and "too dark" by the camera's own picture.
        let bright = vision::brighten(frame);
        let frame = bright.as_ref().unwrap_or(frame);
        let found = self.detect(Which::Frame, frame)?;
        let t_detect = t0.elapsed().as_secs_f64() * 1000.0;

        // Everyone in the picture. One person is sometimes boxed twice, whole and in part (a sleeve,
        // a face above a guitar), so a box mostly inside a bigger one isn't somebody else.
        let mut people: Vec<&Detection> = found
            .iter()
            .filter(|d| d.cls == "person" && d.score >= PERSON)
            .collect();
        people.sort_by(|a, b| area(b.box_).total_cmp(&area(a.box_)));
        let mut apart: Vec<&Detection> = Vec::new();
        for d in people {
            if !apart.iter().any(|p| overlap(p.box_, d.box_) >= SAME_PERSON) {
                apart.push(d);
            }
        }

        // You: the biggest clear person. A less clear one (a hood, a blurry camera, a dark corner)
        // is you only if the pose model finds a head or shoulders there, so an empty chair stays
        // empty.
        let t1 = Instant::now();
        let you = apart.first().copied().or_else(|| {
            found
                .iter()
                .filter(|d| d.cls == "person" && d.score >= FAINT_PERSON)
                .max_by(|a, b| a.score.total_cmp(&b.score))
        });
        let mut biggest = None;
        let mut keypoints = Vec::new();
        if let Some(d) = you {
            let k = self.pose(frame, d.box_)?;
            let sure = |i: usize| k.get(i).map_or(0.0, |p| p.score);
            let real = if d.score >= CLEAR_PERSON {
                true
            } else if d.score >= PERSON {
                (0..=6).any(|i| sure(i) >= 0.3)
            } else {
                sure(5).min(sure(6)) >= 0.5
            };
            if real {
                biggest = Some(d.box_);
                keypoints = k;
            }
        }
        let people = if biggest.is_some() {
            apart.len().max(1)
        } else {
            0
        };
        let t_pose = t1.elapsed().as_secs_f64() * 1000.0;

        // The closer look: around the wrists when the pose model sees them, else the lower half
        // of the person, else skipped.
        let t2 = Instant::now();
        let wrists: Vec<&Keypoint> = [LEFT_WRIST, RIGHT_WRIST]
            .iter()
            .filter_map(|&i| keypoints.get(i))
            .filter(|k| k.score >= 0.3)
            .collect();
        let crop_box = hands_box(frame, biggest, &wrists);
        let mut close: Vec<Detection> = Vec::new();
        if let Some(cb) = crop_box {
            close = self.detect(Which::Hands, &cut(frame, cb))?;
            for d in &mut close {
                d.box_ = shifted(d.box_, cb);
            }
        }
        let t_hands = t2.elapsed().as_secs_f64() * 1000.0;

        let best = |cls: &[&str]| -> Option<&Detection> {
            found
                .iter()
                .chain(close.iter())
                .filter(|d| cls.contains(&d.cls.as_str()))
                .max_by(|a, b| a.score.total_cmp(&b.score))
        };
        let tablet = best(&["tablet"]);
        let drink = best(&["cup", "bottle", "wine glass"]);
        let shoulder_w = shoulder_width(&keypoints);
        let near_wrist = |b: [f32; 4]| {
            let reach = shoulder_w.unwrap_or(80.0) * 0.6;
            wrists.iter().any(|w| {
                w.x >= b[0] - reach
                    && w.x <= b[2] + reach
                    && w.y >= b[1] - reach
                    && w.y <= b[3] + reach
            })
        };

        // A phone is yours when it's at a wrist. Up close to a laptop your wrists are often below
        // the picture or behind the phone: with a wrist missing, one in front of you counts too.
        let in_front = |b: [f32; 4]| {
            near_wrist(b) || (wrists.len() < 2 && biggest.is_some_and(|p| centre_in(b, p)))
        };
        // Lock In's own detector knows tablets: an iPad often scores as both, and then it's an iPad
        // (see TABLET_SHARE), so reading yours doesn't count as your phone.
        let tablets: Vec<&Detection> = found
            .iter()
            .chain(close.iter())
            .filter(|d| d.cls == "tablet")
            .collect();
        let is_phone =
            |p: &Detection| p.cls == "cell phone" && !tablets.iter().any(|t| tablet_wins(t, p));
        // Every phone seen, as (at your hand, score on the app's scale where 0.4 counts, box).
        let small = &self.detector.0;
        let sure = small.phone_score.unwrap_or(0.4) + SURE_PHONE;
        let mut phones: Vec<(bool, f32, [f32; 4])> = found
            .iter()
            .chain(close.iter())
            .filter(|p| is_phone(p))
            .map(|p| {
                let yours = near_wrist(p.box_) || (p.score >= sure && in_front(p.box_));
                (
                    yours,
                    vision::phone_scale(p.score, small.phone_score),
                    p.box_,
                )
            })
            .collect();
        // The spot most worth a second opinion: something at your hands before something elsewhere.
        let suspect = found
            .iter()
            .chain(close.iter())
            .filter(|p| p.cls == "cell phone" && p.score >= SUSPECT)
            .map(|p| (in_front(p.box_), p.score, p.box_))
            .max_by(by_hand_then_score)
            .map(|(_, _, b)| b);
        let t3 = Instant::now();
        if let (Some(spot), Some(person)) = (suspect, biggest) {
            if let Some(seen) = self.ask(frame, spot, person)? {
                if seen.is_empty() {
                    // It sees no phone at all there, so neither does the app.
                    for p in &mut phones {
                        p.1 = p.1.min(NOT_COUNTED);
                    }
                }
                phones.extend(
                    seen.iter()
                        .filter(|p| is_phone(p))
                        .map(|p| (in_front(p.box_), p.score, p.box_)),
                );
            }
        }
        let t_second = t3.elapsed().as_secs_f64() * 1000.0;
        // The best phone at your hand comes before a clearer one elsewhere, such as someone else's
        // or one on a shelf.
        let phone = phones.into_iter().max_by(by_hand_then_score);

        Ok(json!({
            "type": "frame",
            "people": people,
            "person": biggest,
            "phone": phone.map(|(yours, score, b)| json!({ "score": score, "box": b, "near_wrist": yours, "long_side_shoulders": shoulder_w.map(|s| long_side(b) / s) })),
            "tablet": tablet.map(|d| json!({ "score": d.score, "box": d.box_ })),
            "drink": drink.map(|d| json!({ "score": d.score, "box": d.box_, "near_wrist": near_wrist(d.box_) })),
            "keypoints": keypoints.iter().map(|k| [round1(k.x), round1(k.y), (k.score * 100.0).round() / 100.0]).collect::<Vec<_>>(),
            "hands_box": crop_box,
            "ms": { "detect": round1(t_detect as f32), "pose": round1(t_pose as f32), "hands": round1(t_hands as f32), "second": round1(t_second as f32) },
        }))
    }
}

#[derive(Clone, Copy)]
enum Which {
    Frame,
    Hands,
}

type RawOutputs = Vec<(String, Vec<usize>, Vec<f32>)>;

fn infer(session: &mut ort::session::Session, p: &vision::Prepared) -> Result<RawOutputs, String> {
    let input = session.inputs()[0].name().to_string();
    let tensor =
        ort::value::Tensor::from_array((p.shape, p.data.clone())).map_err(|e| e.to_string())?;
    let outputs = session
        .run(ort::inputs![input => tensor])
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for (name, value) in outputs.iter() {
        if let Ok((shape, data)) = value.try_extract_tensor::<f32>() {
            out.push((
                name.to_string(),
                shape.iter().map(|&d| d.max(0) as usize).collect(),
                data.to_vec(),
            ));
        }
    }
    Ok(out)
}

fn round1(x: f32) -> f32 {
    (x * 10.0).round() / 10.0
}

fn area(b: [f32; 4]) -> f32 {
    (b[2] - b[0]).max(0.0) * (b[3] - b[1]).max(0.0)
}

fn long_side(b: [f32; 4]) -> f32 {
    (b[2] - b[0]).max(b[3] - b[1])
}

/// Distance between the shoulders, the ruler for sizes: a "phone" longer than about
/// 1.1 shoulder widths is really a tablet.
fn shoulder_width(k: &[Keypoint]) -> Option<f32> {
    let (l, r) = (k.get(5)?, k.get(6)?);
    (l.score >= 0.3 && r.score >= 0.3)
        .then(|| ((l.x - r.x).powi(2) + (l.y - r.y).powi(2)).sqrt())
        .filter(|w| *w > 10.0)
}

/// The square to look at more closely for a phone, in frame pixels, clamped to the frame.
pub fn hands_box(
    frame: &RgbImage,
    person: Option<[f32; 4]>,
    wrists: &[&Keypoint],
) -> Option<[f32; 4]> {
    let (fw, fh) = (frame.width() as f32, frame.height() as f32);
    let (cx, cy, side) = if !wrists.is_empty() {
        let cx = wrists.iter().map(|w| w.x).sum::<f32>() / wrists.len() as f32;
        let cy = wrists.iter().map(|w| w.y).sum::<f32>() / wrists.len() as f32;
        let spread = if wrists.len() == 2 {
            (wrists[0].x - wrists[1].x)
                .abs()
                .max((wrists[0].y - wrists[1].y).abs())
        } else {
            0.0
        };
        let base = person.map(|p| (p[2] - p[0]) * 0.6).unwrap_or(fw * 0.3);
        (cx, cy, (spread + base * 0.8).max(base))
    } else {
        let p = person?;
        let h = p[3] - p[1];
        (
            (p[0] + p[2]) / 2.0,
            p[1] + h * 0.75,
            (p[2] - p[0]).max(h * 0.5),
        )
    };
    let side = side.min(fw).min(fh).max(64.0);
    let x1 = (cx - side / 2.0).clamp(0.0, (fw - side).max(0.0));
    let y1 = (cy - side / 2.0).clamp(0.0, (fh - side).max(0.0));
    Some([
        x1.floor(),
        y1.floor(),
        (x1 + side).min(fw).floor(),
        (y1 + side).min(fh).floor(),
    ])
}

/// Reads frames from stdin until told to stop, answering each one on stdout.
pub fn serve(models: &mut Models, emit: &mut dyn FnMut(Value)) -> Result<(), String> {
    let mut stdin = std::io::stdin().lock();
    let mut header = [0u8; 8];
    loop {
        if stdin.read_exact(&mut header).is_err() {
            return Ok(()); // the app went away
        }
        let w = u32::from_le_bytes(header[0..4].try_into().unwrap());
        let h = u32::from_le_bytes(header[4..8].try_into().unwrap());
        if w == 0 {
            return Ok(());
        }
        if w > 4096 || h > 4096 {
            return Err(format!("frame too big: {w}x{h}"));
        }
        let mut rgb = vec![0u8; (w * h * 3) as usize];
        stdin
            .read_exact(&mut rgb)
            .map_err(|e| format!("frame cut short: {e}"))?;
        let frame = RgbImage::from_raw(w, h, rgb).ok_or("bad frame")?;
        match models.look(&frame) {
            Ok(v) => emit(v),
            Err(e) => emit(json!({ "type": "frame_error", "message": e })),
        }
    }
}

/// Phones at your hand first, then the clearer ones.
fn by_hand_then_score(a: &(bool, f32, [f32; 4]), b: &(bool, f32, [f32; 4])) -> std::cmp::Ordering {
    a.0.cmp(&b.0).then(a.1.total_cmp(&b.1))
}

/// The part of the frame inside a box.
fn cut(frame: &RgbImage, b: [f32; 4]) -> RgbImage {
    imageops::crop_imm(
        frame,
        b[0] as u32,
        b[1] as u32,
        (b[2] - b[0]) as u32,
        (b[3] - b[1]) as u32,
    )
    .to_image()
}

/// A box found in a cut-out, back in the frame's own pixels.
fn shifted(b: [f32; 4], cut: [f32; 4]) -> [f32; 4] {
    [b[0] + cut[0], b[1] + cut[1], b[2] + cut[0], b[3] + cut[1]]
}

/// The square around a suspected phone for the stronger detector: three times its size, and at
/// least 60% of the person's width, so it also sees the hands around it.
fn spot_box(frame: &RgbImage, spot: [f32; 4], person: [f32; 4]) -> [f32; 4] {
    let (fw, fh) = (frame.width() as f32, frame.height() as f32);
    let side = (3.0 * long_side(spot))
        .max(0.6 * (person[2] - person[0]))
        .max(96.0)
        .min(fw)
        .min(fh)
        .floor();
    let x = ((spot[0] + spot[2] - side) / 2.0)
        .clamp(0.0, fw - side)
        .floor();
    let y = ((spot[1] + spot[3] - side) / 2.0)
        .clamp(0.0, fh - side)
        .floor();
    [x, y, x + side, y + side]
}

/// Whether the middle of box `a` is inside box `b`.
fn centre_in(a: [f32; 4], b: [f32; 4]) -> bool {
    let (x, y) = ((a[0] + a[2]) / 2.0, (a[1] + a[3]) / 2.0);
    x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]
}

/// Whether the tablet `t` and the phone `p` are one thing, and it's the tablet.
fn tablet_wins(t: &Detection, p: &Detection) -> bool {
    t.cls == "tablet" && t.score > TABLET_SHARE * p.score && covers(t.box_, p.box_)
}

/// The share of box `b` that lies inside box `a`.
fn overlap(a: [f32; 4], b: [f32; 4]) -> f32 {
    let inter =
        (a[2].min(b[2]) - a[0].max(b[0])).max(0.0) * (a[3].min(b[3]) - a[1].max(b[1])).max(0.0);
    let area = (b[2] - b[0]) * (b[3] - b[1]);
    if area > 0.0 {
        inter / area
    } else {
        0.0
    }
}

/// Whether box `a` covers most of box `b` (the same object found twice, once by the closer look).
fn covers(a: [f32; 4], b: [f32; 4]) -> bool {
    overlap(a, b) >= 0.6
}

#[cfg(test)]
mod tests {

    #[test]
    fn an_ipad_that_also_scores_as_a_phone_is_an_ipad() {
        let d = |cls: &str, score: f32, x: f32| super::Detection {
            cls: cls.into(),
            score,
            box_: [x, 0.0, x + 100.0, 100.0],
        };
        let ipad = d("tablet", 0.45, 0.0);
        assert!(super::tablet_wins(&ipad, &d("cell phone", 0.7, 5.0)));
        // A phone beside the iPad is still a phone, and so is one that barely looks like a tablet.
        assert!(!super::tablet_wins(&ipad, &d("cell phone", 0.7, 90.0)));
        assert!(!super::tablet_wins(
            &d("tablet", 0.26, 0.0),
            &d("cell phone", 0.8, 5.0)
        ));
    }

    #[test]
    fn a_stronger_tablet_box_hides_the_phone_inside_it() {
        assert!(super::covers(
            [0.0, 0.0, 100.0, 100.0],
            [10.0, 10.0, 60.0, 60.0]
        ));
        assert!(!super::covers(
            [0.0, 0.0, 100.0, 100.0],
            [90.0, 90.0, 140.0, 140.0]
        ));
        assert!(!super::covers([0.0, 0.0, 10.0, 10.0], [5.0, 5.0, 5.0, 5.0]));
    }
    use super::*;

    #[test]
    fn hands_box_follows_the_wrists_and_stays_in_frame() {
        let frame = RgbImage::new(640, 480);
        let w1 = Keypoint {
            x: 300.0,
            y: 400.0,
            score: 0.9,
        };
        let w2 = Keypoint {
            x: 360.0,
            y: 410.0,
            score: 0.9,
        };
        let b = hands_box(&frame, Some([200.0, 50.0, 440.0, 480.0]), &[&w1, &w2]).unwrap();
        assert!(b[0] <= 300.0 && b[2] >= 360.0 && b[1] <= 400.0 && b[3] <= 480.0 && b[3] >= 410.0);
        assert!((b[2] - b[0] - (b[3] - b[1])).abs() <= 1.0, "square");
    }

    #[test]
    fn the_second_look_is_a_square_inside_the_frame() {
        let frame = RgbImage::new(640, 480);
        let person = [200.0, 50.0, 440.0, 480.0];
        // A small phone near the corner: at least 60% of the person's width, moved into the frame.
        let b = spot_box(&frame, [600.0, 440.0, 630.0, 478.0], person);
        assert_eq!((b[2] - b[0], b[3] - b[1]), (144.0, 144.0));
        assert_eq!((b[2], b[3]), (640.0, 480.0));
        // A phone filling the picture: never bigger than the frame.
        let b = spot_box(&frame, [10.0, 10.0, 400.0, 470.0], person);
        assert_eq!((b[2] - b[0], b[3] - b[1]), (480.0, 480.0));
        assert_eq!(
            shifted([1.0, 2.0, 3.0, 4.0], [10.0, 20.0, 0.0, 0.0]),
            [11.0, 22.0, 13.0, 24.0]
        );
    }

    #[test]
    fn a_phone_at_your_hand_comes_before_a_clearer_one_elsewhere() {
        let b = [0.0; 4];
        let best = [(false, 0.9, b), (true, 0.5, b), (true, 0.6, b)]
            .into_iter()
            .max_by(by_hand_then_score);
        assert_eq!(best, Some((true, 0.6, b)));
    }

    #[test]
    fn hands_box_without_wrists_uses_lower_body() {
        let frame = RgbImage::new(640, 480);
        let b = hands_box(&frame, Some([200.0, 0.0, 440.0, 480.0]), &[]).unwrap();
        assert!(b[1] > 100.0, "lower part of the person: {b:?}");
        assert!(hands_box(&frame, None, &[]).is_none());
    }
}
