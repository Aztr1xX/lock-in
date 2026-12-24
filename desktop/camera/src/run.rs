//! Live mode: the app sends camera frames and gets back what the models saw in each one.
//!
//! Input on stdin, repeated: width (u32, little-endian), height (u32), then width x height x 3
//! bytes of RGB. A width of 0 means stop. Output on stdout: one JSON line per frame.
//!
//! Each frame gets one detector pass over the whole picture, the pose model on the biggest
//! person, and a second detector pass on a crop around the wrists (or the lower half of the
//! person when the wrists aren't visible), which is where a phone actually is.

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
/// Share of a person box inside a bigger one from which it's the same person.
const SAME_PERSON: f32 = 0.8;
/// How much clearer than usual a phone must be to count without a wrist beside it.
const SURE_PHONE: f32 = 0.05;

pub struct Models {
    detector: (ModelInfo, ort::session::Session),
    hands: (ModelInfo, ort::session::Session),
    pose: (ModelInfo, ort::session::Session),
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
                    let coco80 = manifest.coco80.clone();
                    return Ok((
                        Models {
                            detector,
                            hands,
                            pose,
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
            let crop = imageops::crop_imm(
                frame,
                cb[0] as u32,
                cb[1] as u32,
                (cb[2] - cb[0]) as u32,
                (cb[3] - cb[1]) as u32,
            )
            .to_image();
            close = self.detect(Which::Hands, &crop)?;
            for d in &mut close {
                d.box_ = [
                    d.box_[0] + cb[0],
                    d.box_[1] + cb[1],
                    d.box_[2] + cb[0],
                    d.box_[3] + cb[1],
                ];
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
        // the picture or behind the phone: with a wrist missing, a clear phone in front of you
        // counts too.
        let sure = self.detector.0.phone_score.unwrap_or(0.4) + SURE_PHONE;
        let yours = |d: &Detection| {
            near_wrist(d.box_)
                || (wrists.len() < 2
                    && d.score >= sure
                    && biggest.is_some_and(|p| centre_in(d.box_, p)))
        };
        // Lock In's own detector knows tablets: an iPad often scores as both, and then it's an iPad
        // (see TABLET_SHARE), so reading yours doesn't count as your phone. The best phone at your
        // hand comes before a clearer one elsewhere, such as someone else's or one on a shelf.
        let phone = found
            .iter()
            .chain(close.iter())
            .filter(|p| p.cls == "cell phone")
            .filter(|p| {
                !found
                    .iter()
                    .chain(close.iter())
                    .any(|t| tablet_wins(t, p))
            })
            .max_by(|a, b| {
                (yours(a), a.score)
                    .partial_cmp(&(yours(b), b.score))
                    .unwrap_or(std::cmp::Ordering::Equal)
            });

        Ok(json!({
            "type": "frame",
            "people": people,
            "person": biggest,
            "phone": phone.map(|d| json!({ "score": vision::phone_scale(d.score, self.detector.0.phone_score), "box": d.box_, "near_wrist": yours(d), "long_side_shoulders": shoulder_w.map(|s| long_side(d.box_) / s) })),
            "tablet": tablet.map(|d| json!({ "score": d.score, "box": d.box_ })),
            "drink": drink.map(|d| json!({ "score": d.score, "box": d.box_, "near_wrist": near_wrist(d.box_) })),
            "keypoints": keypoints.iter().map(|k| [round1(k.x), round1(k.y), (k.score * 100.0).round() / 100.0]).collect::<Vec<_>>(),
            "hands_box": crop_box,
            "ms": { "detect": round1(t_detect as f32), "pose": round1(t_pose as f32), "hands": round1(t_hands as f32) },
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
        assert!(!super::tablet_wins(&d("tablet", 0.26, 0.0), &d("cell phone", 0.8, 5.0)));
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
    fn hands_box_without_wrists_uses_lower_body() {
        let frame = RgbImage::new(640, 480);
        let b = hands_box(&frame, Some([200.0, 0.0, 440.0, 480.0]), &[]).unwrap();
        assert!(b[1] > 100.0, "lower part of the person: {b:?}");
        assert!(hands_box(&frame, None, &[]).is_none());
    }
}
