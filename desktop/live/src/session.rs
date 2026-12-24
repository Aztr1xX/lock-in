//! One live camera session: the camera on its thread, the worker in its sandbox, and the rules,
//! run twice a second until stopped. Everything it reports goes out through one callback.

use crate::posture::{Baseline, Saved};
use crate::round::{RoundClock, RoundState, RoundSummary};
use crate::rules::{Event, Health, Look, PhoneSeen, Presence, Rules, Settings, State};
use crate::timelapse::{self, TimeLapse};
use crate::worker::{Live, SandboxState};
use lockin_capture::{CaptureError, Frame, Stream};
use serde::Serialize;
use serde_json::Value;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

#[derive(Debug, Clone)]
pub struct Options {
    pub camera_id: String,
    pub camera_name: String,
    /// The worker exe and its models folder.
    pub worker: PathBuf,
    pub models: PathBuf,
    /// Which full check from the models' manifest to run.
    pub check: String,
    /// Try the graphics chip first.
    pub gpu: bool,
    pub settings: Settings,
    /// Where your posture normals are remembered (a small JSON file), if anywhere.
    pub posture_file: Option<PathBuf>,
    /// A study round: the session runs the round clock and stops (closing the camera) when the
    /// round is over. None: just the live check.
    pub round: Option<RoundPlan>,
    /// Checks a second (2 to 10). None: automatic, the fastest that keeps the models under
    /// about 8% of one core on this PC.
    pub check_rate: Option<f64>,
}

/// Where a finished round's time-lapse pictures are handed over, in memory.
pub type SharedTimeLapse = Arc<Mutex<Option<TimeLapse>>>;

#[derive(Debug, Clone)]
pub struct RoundPlan {
    pub planned_secs: f64,
    /// Take time-lapse pictures, and leave them here when the round ends.
    pub timelapse: Option<SharedTimeLapse>,
    /// Camera frames a second blended into the time-lapse: 2 uses only the frames the camera
    /// check looks at anyway; more takes extra frames between checks (a little more work).
    pub smoothness: f64,
}

/// What a finished round's time-lapse holds, for making the video.
#[derive(Debug, Clone, Serialize)]
pub struct TimeLapseInfo {
    pub pictures: usize,
    pub width: u32,
    pub height: u32,
    /// Frames and seconds of video for the round's focused time.
    pub frames: usize,
    pub video_secs: f64,
    pub skipped_people: u32,
    /// Average camera frames blended into each picture.
    pub blended: f64,
}

/// How the session is doing, for the "does it keep running when minimised" test.
#[derive(Debug, Clone, Default, Serialize)]
pub struct Stats {
    pub running_secs: f64,
    pub checks: u64,
    pub failed_checks: u64,
    /// Frames the camera sent (most are skipped; only the newest is checked).
    pub camera_frames: u64,
    /// Median of the recent checks' time in the worker without second opinions on phones, ms.
    pub check_ms: f64,
    /// The longest time between two finished checks, in seconds.
    pub longest_gap: f64,
    /// Time the app window was minimised or hidden while checks kept running, in seconds.
    pub hidden_secs: f64,
    /// Checks finished while the window was hidden.
    pub hidden_checks: u64,
    /// Checks per second right now.
    pub rate: f64,
    /// The rate is picked automatically.
    pub auto_rate: bool,
    /// Share of one CPU core the camera work used (worker plus this app), when Windows says.
    pub core_pct: Option<f64>,
    /// The same split into the sandboxed worker (the models) and this app (reading the camera,
    /// preview pictures), to see where the time goes.
    pub worker_pct: Option<f64>,
    pub app_pct: Option<f64>,
    pub worker_restarts: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Update {
    Started {
        camera: String,
        engine: String,
        check: String,
        sandbox: SandboxState,
        width: u32,
        height: u32,
    },
    Check {
        state: State,
        stats: Stats,
        /// What the models saw: boxes and points, for the live preview.
        seen: Value,
        brightness: f32,
    },
    /// A small JPEG of the camera picture, base64, 15 times a second while the preview is open
    /// (separate from the checks, so the picture moves smoothly whatever the check speed).
    Picture {
        jpeg: String,
    },
    Events {
        events: Vec<Event>,
    },
    /// The round clock, every check during a round. `now` is the session time, which
    /// `hold_since` is measured in.
    Round {
        round: RoundState,
        now: f64,
    },
    /// The round is over (finished, or stopped early). The camera closes right after.
    RoundDone {
        summary: RoundSummary,
        #[serde(skip_serializing_if = "Option::is_none")]
        timelapse: Option<TimeLapseInfo>,
    },
    /// Something went wrong. `fatal` means the session has stopped.
    Problem {
        message: String,
        fatal: bool,
    },
    Stopped {
        stats: Stats,
    },
}

pub struct Session {
    stop: Arc<AtomicBool>,
    preview: Arc<AtomicBool>,
    posture_here: Arc<AtomicBool>,
    paused: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

/// A round in progress inside the session.
struct RoundRun {
    clock: RoundClock,
    timelapse: Option<(TimeLapse, SharedTimeLapse)>,
    last_t: f64,
    smoothness: f64,
    /// The last check said the time-lapse may record (clock running, you there, camera fine).
    recording: bool,
    /// Extra time-lapse frames still to take before the next check.
    extra_left: u32,
    next_extra: Instant,
    extra_step: Duration,
}

impl Session {
    /// Starts the session on its own thread. `hidden` says whether the app window is
    /// minimised or hidden right now.
    pub fn start(
        opts: Options,
        mut on_update: impl FnMut(Update) + Send + 'static,
        hidden: impl Fn() -> bool + Send + 'static,
    ) -> Session {
        let stop = Arc::new(AtomicBool::new(false));
        let preview = Arc::new(AtomicBool::new(false));
        let posture_here = Arc::new(AtomicBool::new(false));
        let paused = Arc::new(AtomicBool::new(false));
        let (s, p, h, z) = (stop.clone(), preview.clone(), posture_here.clone(), paused.clone());
        let thread = std::thread::Builder::new()
            .name("camera-check".into())
            .spawn(move || {
                let mut round = opts.round.as_ref().map(|r| RoundRun {
                    clock: RoundClock::new(r.planned_secs, 0.0),
                    timelapse: r.timelapse.clone().map(|shared| (TimeLapse::new(r.planned_secs), shared)),
                    last_t: 0.0,
                    smoothness: r.smoothness,
                    recording: false,
                    extra_left: 0,
                    next_extra: Instant::now(),
                    extra_step: Duration::ZERO,
                });
                let flags = Flags { stop: &s, preview: &p, posture_here: &h, paused: &z };
                let stats = run(&opts, flags, &mut round, &mut on_update, &hidden);
                if let Some(r) = round {
                    end_round(r, &mut on_update);
                }
                on_update(Update::Stopped { stats });
            })
            .ok();
        Session {
            stop,
            preview,
            posture_here,
            paused,
            thread,
        }
    }

    /// The Pause button during a round: the clock stands still until it's let go.
    pub fn set_paused(&self, on: bool) {
        self.paused.store(on, Ordering::SeqCst);
    }

    /// "This is how I sit": takes how you're sitting at the next check as your normal.
    pub fn set_posture_here(&self) {
        self.posture_here.store(true, Ordering::SeqCst);
    }

    /// Turns the live preview pictures on or off (off when nobody is looking, to save work).
    pub fn set_preview(&self, on: bool) {
        self.preview.store(on, Ordering::SeqCst);
    }

    pub fn is_running(&self) -> bool {
        self.thread.as_ref().is_some_and(|t| !t.is_finished())
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

/// The loop comes round every few seconds at worst, so a gap this long means the PC slept.
const SLEEP_SECS: f64 = 90.0;
const FRAME_TIMEOUT: Duration = Duration::from_secs(2);
const LOOK_TIMEOUT: Duration = Duration::from_secs(10);
/// Over this, a check is slow enough to drop to one a second (camera plan).
const SLOW_MS: f64 = 150.0;
/// Check speeds.
const MIN_RATE: f64 = 2.0;
const MAX_RATE: f64 = 10.0;
/// Automatic speed keeps the models under this share of one core.
const AUTO_BUDGET_PCT: f64 = 8.0;
/// A check may take at most this share of the time between checks.
const BUSY_SHARE: f64 = 0.4;
const PREVIEW_FPS: f64 = 15.0;
const MAX_RESTARTS: u32 = 3;

#[derive(Clone, Copy)]
struct Flags<'a> {
    stop: &'a AtomicBool,
    preview: &'a AtomicBool,
    posture_here: &'a AtomicBool,
    paused: &'a AtomicBool,
}

/// Closes the round (as stopped, if it didn't finish) and hands over its time-lapse.
fn end_round(mut r: RoundRun, emit: &mut dyn FnMut(Update)) {
    if !r.clock.done() {
        r.clock.stop(r.last_t);
    }
    let summary = r.clock.summary();
    let last_t = r.last_t;
    let timelapse = r.timelapse.and_then(|(mut tl, shared)| {
        tl.close(summary.focused_secs, last_t);
        if tl.pictures.is_empty() {
            return None;
        }
        let info = TimeLapseInfo {
            pictures: tl.pictures.len(),
            width: tl.width,
            height: tl.height,
            frames: timelapse::frames_for(summary.focused_secs),
            video_secs: timelapse::video_secs(summary.focused_secs),
            skipped_people: tl.skipped_people,
            blended: tl.blended(),
        };
        *shared.lock().unwrap_or_else(|e| e.into_inner()) = Some(tl);
        Some(info)
    });
    emit(Update::RoundDone { summary, timelapse });
}

fn run(
    opts: &Options,
    flags: Flags,
    round: &mut Option<RoundRun>,
    emit: &mut dyn FnMut(Update),
    hidden: &dyn Fn() -> bool,
) -> Stats {
    let Flags {
        stop,
        preview,
        posture_here,
        paused,
    } = flags;
    let mut stats = Stats {
        rate: opts.check_rate.unwrap_or(MIN_RATE).clamp(MIN_RATE, MAX_RATE),
        auto_rate: opts.check_rate.is_none(),
        ..Stats::default()
    };
    let mut auto_rate = MIN_RATE;
    let preview_step = Duration::from_secs_f64(1.0 / PREVIEW_FPS);
    let mut next_preview = Instant::now();
    let stream = match Stream::open(&opts.camera_id, 640, 480) {
        Ok(s) => s,
        Err(e) => {
            emit(Update::Problem {
                message: e.to_string(),
                fatal: true,
            });
            return stats;
        }
    };
    let mut worker = match Live::start(&opts.worker, &opts.models, &opts.check, opts.gpu) {
        Ok(w) => w,
        Err(e) => {
            emit(Update::Problem {
                message: e,
                fatal: true,
            });
            return stats;
        }
    };
    let first = stream.frame(Duration::from_secs(5)).ok();
    emit(Update::Started {
        camera: opts.camera_name.clone(),
        engine: worker.engine.clone(),
        check: worker.check.clone(),
        sandbox: worker.sandbox().clone(),
        width: first.as_ref().map_or(0, |f| f.width),
        height: first.as_ref().map_or(0, |f| f.height),
    });

    let mut saved = opts
        .posture_file
        .as_deref()
        .map(load_postures)
        .unwrap_or_default();
    let mut rules = Rules::new(opts.settings).with_normal(saved.normal(&opts.camera_id));
    let start = Instant::now();
    let mut prev: Option<Frame> = first;
    let mut recent_ms: Vec<f64> = Vec::new();
    let mut last_done = Instant::now();
    let mut last_loop = 0.0;
    let mut next = Instant::now();
    let mut cpu_mark = (Instant::now(), cpu_split(&worker));

    while !stop.load(Ordering::SeqCst) {
        // Wait for the next tick in small steps so stopping is quick.
        while Instant::now() < next {
            if stop.load(Ordering::SeqCst) {
                return finish(stats, start);
            }
            let mut wait = (next - Instant::now()).min(Duration::from_millis(50));
            if let Some(r) = round.as_mut() {
                if let Some(due) = extra_frame(r, &stream) {
                    wait = wait.min(due.saturating_duration_since(Instant::now()));
                }
            }
            if preview.load(Ordering::Relaxed) {
                let now = Instant::now();
                // Not right before a check: it brings its own picture.
                if now >= next_preview && next.saturating_duration_since(now) > Duration::from_millis(20) {
                    if let Some(jpeg) = stream.frame(Duration::from_millis(200)).ok().as_ref().and_then(jpeg) {
                        emit(Update::Picture { jpeg });
                    }
                    next_preview = now.max(next_preview) + preview_step;
                }
                wait = wait.min(next_preview.saturating_duration_since(Instant::now()));
            }
            std::thread::sleep(wait);
        }
        let interval = Duration::from_secs_f64(1.0 / stats.rate);
        next += interval;
        if Instant::now() > next {
            next = Instant::now() + interval; // fell behind (slow PC or the PC slept): don't race
        }
        let t = start.elapsed().as_secs_f64();
        if t - last_loop > SLEEP_SECS {
            if let Some(r) = round.as_mut() {
                r.clock.slept(last_loop, t);
            }
        }
        last_loop = t;
        let was_hidden = hidden();

        let frame = match stream.frame(FRAME_TIMEOUT) {
            Ok(f) => f,
            Err(CaptureError::Frozen) => {
                let ev = rules.camera_stalled(t);
                if !ev.is_empty() {
                    emit(Update::Events { events: ev });
                }
                stats.failed_checks += 1;
                continue;
            }
            Err(e) => {
                emit(Update::Problem {
                    message: e.to_string(),
                    fatal: true,
                });
                return finish(stats, start);
            }
        };
        let brightness = frame.brightness();
        let change = prev.as_ref().map_or(255.0, |p| frame.difference(p));

        let began = Instant::now();
        let seen = match worker.look(&frame, LOOK_TIMEOUT) {
            Ok(v) => v,
            Err(e) => {
                stats.failed_checks += 1;
                if stats.worker_restarts >= MAX_RESTARTS {
                    emit(Update::Problem {
                        message: format!(
                            "{e}. Stopped the camera check after {MAX_RESTARTS} restarts."
                        ),
                        fatal: true,
                    });
                    return finish(stats, start);
                }
                emit(Update::Problem {
                    message: format!("{e}. Restarting it."),
                    fatal: false,
                });
                stats.worker_restarts += 1;
                drop(worker);
                worker = match Live::start(&opts.worker, &opts.models, &opts.check, opts.gpu) {
                    Ok(w) => w,
                    Err(e) => {
                        emit(Update::Problem {
                            message: e,
                            fatal: true,
                        });
                        return finish(stats, start);
                    }
                };
                continue;
            }
        };
        // The second opinion on a phone has its own limit (once a second), so it doesn't count
        // towards the pace: checks mustn't slow down just when there may be a phone.
        let took = (began.elapsed().as_secs_f64() * 1000.0 - second_ms(&seen)).max(0.0);

        let look = to_look(t, &seen, (frame.width, frame.height), brightness, change);
        let mut events = rules.update(&look);
        if posture_here.swap(false, Ordering::SeqCst) {
            events.extend(rules.set_posture_here());
        }
        remember_postures(opts, &mut saved, &events);

        // ---- the round ----
        let mut round_over = false;
        if let Some(r) = round.as_mut() {
            round_over = r.clock.tick(t, &events, paused.load(Ordering::SeqCst));
            r.last_t = t;
            if let Some((tl, _)) = r.timelapse.as_mut() {
                // Leaving is only known 15 s later: the time-lapse drops what was taken after
                // you'd gone when the clock goes back.
                let state = rules.state();
                r.recording = r.clock.running()
                    && state.health == Health::Ok
                    && state.presence != Presence::Away
                    && (look.person || look.shoulders);
                tl.check(r.clock.focused(), t, look.people, r.recording, &frame);
                // Extra frames before the next check, evenly spaced, for the smoother settings.
                let per_check = (r.smoothness / stats.rate).round().max(1.0) as u32;
                r.extra_left = if r.recording { per_check - 1 } else { 0 };
                r.extra_step = interval.div_f64(per_check as f64);
                r.next_extra = Instant::now() + r.extra_step;
            }
            emit(Update::Round {
                round: r.clock.state(),
                now: t,
            });
        }
        if !events.is_empty() {
            emit(Update::Events { events });
        }
        if round_over {
            return finish(stats, start);
        }

        // ---- stats ----
        stats.checks += 1;
        let gap = last_done.elapsed().as_secs_f64();
        if stats.checks > 1 {
            stats.longest_gap = stats.longest_gap.max(gap);
        }
        last_done = Instant::now();
        if was_hidden && hidden() {
            stats.hidden_secs += gap.min(5.0);
            stats.hidden_checks += 1;
        }
        recent_ms.push(took);
        if recent_ms.len() > 20 {
            recent_ms.remove(0);
        }
        stats.check_ms = median(&recent_ms);
        // The speed: what you picked (or the automatic pick), but never so fast that checks
        // take up most of the time between them, and one a second on a really slow PC.
        let measured = recent_ms.len() >= 6;
        let limit = if measured && stats.check_ms > SLOW_MS {
            1.0
        } else if measured {
            (BUSY_SHARE * 1000.0 / stats.check_ms.max(1.0)).clamp(MIN_RATE, MAX_RATE)
        } else {
            MAX_RATE
        };
        let want = opts.check_rate.unwrap_or(auto_rate).clamp(MIN_RATE, MAX_RATE);
        stats.rate = want.min(limit);
        stats.camera_frames = stream.frames_seen();
        if cpu_mark.0.elapsed() >= Duration::from_secs(10) {
            let now = cpu_split(&worker);
            let wall = cpu_mark.0.elapsed().as_secs_f64() * 1000.0;
            let pct = |a: Option<f64>, b: Option<f64>| Some(((b? - a?) / wall * 100.0).max(0.0));
            stats.worker_pct = pct(cpu_mark.1 .0, now.0);
            stats.app_pct = pct(cpu_mark.1 .1, now.1);
            stats.core_pct = stats.worker_pct.zip(stats.app_pct).map(|(w, a)| w + a);
            cpu_mark = (Instant::now(), now);
            // Automatic speed: from what each check really costs here, the fastest that stays
            // in budget, moving halfway there each time so it settles without see-sawing.
            if let Some(w) = stats.worker_pct.filter(|w| *w > 0.05) {
                let per_check = w / stats.rate;
                let target = (AUTO_BUDGET_PCT / per_check).clamp(MIN_RATE, MAX_RATE);
                auto_rate = ((auto_rate + target) / 2.0 * 2.0).round() / 2.0;
            }
        }
        stats.running_secs = start.elapsed().as_secs_f64();

        emit(Update::Check {
            state: rules.state(),
            stats: stats.clone(),
            seen: trim(seen),
            brightness,
        });
        if preview.load(Ordering::Relaxed) && Instant::now() >= next_preview {
            if let Some(jpeg) = jpeg(&frame) {
                emit(Update::Picture { jpeg });
            }
            next_preview = Instant::now() + preview_step;
        }
        prev = Some(frame);
    }
    finish(stats, start)
}

/// Takes the next extra time-lapse frame if it's due. Returns when the one after is due.
fn extra_frame(r: &mut RoundRun, stream: &Stream) -> Option<Instant> {
    let (tl, _) = r.timelapse.as_mut()?;
    if r.extra_left == 0 || !r.recording {
        return None;
    }
    if Instant::now() >= r.next_extra {
        if let Ok(f) = stream.frame(Duration::from_millis(200)) {
            tl.extra(&f);
        }
        r.extra_left -= 1;
        r.next_extra += r.extra_step;
    }
    Some(r.next_extra)
}

fn finish(mut stats: Stats, start: Instant) -> Stats {
    stats.running_secs = start.elapsed().as_secs_f64();
    stats
}

/// CPU time so far, in ms: the worker's, and this app's (which reads the camera).
fn cpu_split(w: &Live) -> (Option<f64>, Option<f64>) {
    #[cfg(windows)]
    let own = lockin_sandbox::cpu_ms(None);
    #[cfg(not(windows))]
    let own: Option<f64> = None;
    (w.cpu_ms(), own)
}

/// How long the worker's stronger detector took in this check, in ms (0 when it wasn't asked).
fn second_ms(seen: &Value) -> f64 {
    seen["ms"]["second"].as_f64().unwrap_or(0.0)
}

fn median(v: &[f64]) -> f64 {
    let mut s = v.to_vec();
    s.sort_by(f64::total_cmp);
    s.get(s.len() / 2).copied().unwrap_or(0.0)
}

/// Reads the worker's answer for the rules.
fn load_postures(path: &std::path::Path) -> Saved {
    std::fs::read(path)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

/// Keeps a newly learned or set posture normal in the file, so the next session starts from it.
fn remember_postures(opts: &Options, saved: &mut Saved, events: &[Event]) {
    let Some(path) = opts.posture_file.as_deref() else {
        return;
    };
    let mut changed = false;
    for e in events {
        if let Event::PostureNormal { normal, set, .. } = e {
            let at = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            saved.remember(Baseline {
                s: *normal,
                camera: opts.camera_id.clone(),
                at,
                set: *set,
            });
            changed = true;
        }
    }
    if changed {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(path, serde_json::to_vec_pretty(saved).unwrap_or_default());
    }
}

/// `size`: the frame's width and height, which posture is measured against.
pub fn to_look(t: f64, v: &Value, size: (u32, u32), brightness: f32, change: f32) -> Look {
    let num = |x: &Value| x.as_f64().map(|f| f as f32);
    let kp = v["keypoints"].as_array();
    let point_ok = |i: usize| {
        kp.and_then(|k| k.get(i))
            .and_then(|p| p.get(2))
            .and_then(Value::as_f64)
            .is_some_and(|s| s >= 0.3)
    };
    let phone = v.get("phone").filter(|p| !p.is_null()).map(|p| PhoneSeen {
        score: num(&p["score"]).unwrap_or(0.0),
        near_wrist: p["near_wrist"].as_bool().unwrap_or(false),
        long_side_shoulders: num(&p["long_side_shoulders"]),
    });
    let points: Vec<[f32; 3]> = kp
        .into_iter()
        .flatten()
        .map(|p| [0, 1, 2].map(|i| p.get(i).and_then(Value::as_f64).unwrap_or(0.0) as f32))
        .collect();
    let pose = crate::posture::measure(&points, size.0 as f32, size.1 as f32);
    Look {
        pose,
        t,
        people: v["people"].as_u64().unwrap_or(0) as u32,
        person: !v["person"].is_null(),
        shoulders: point_ok(5) && point_ok(6),
        phone,
        drink_at_hand: v["drink"]["near_wrist"].as_bool().unwrap_or(false),
        brightness,
        change,
    }
}

/// Only what the preview draws.
fn trim(mut v: Value) -> Value {
    if let Some(o) = v.as_object_mut() {
        o.remove("type");
    }
    v
}

/// A 320 px wide JPEG of the frame, base64, for the preview. Made in memory only.
pub fn jpeg(f: &Frame) -> Option<String> {
    use base64::Engine;
    let img = image::RgbImage::from_raw(f.width, f.height, f.rgb.clone())?;
    let w = 320u32.min(f.width);
    let h = (f.height as f64 * w as f64 / f.width as f64).round() as u32;
    let small = image::imageops::resize(&img, w, h.max(1), image::imageops::FilterType::Triangle);
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 70)
        .encode_image(&small)
        .ok()?;
    Some(base64::engine::general_purpose::STANDARD.encode(out))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_second_opinion_is_left_out_of_the_pace() {
        assert_eq!(second_ms(&json!({ "ms": { "detect": 24.0, "second": 275.5 } })), 275.5);
        assert_eq!(second_ms(&json!({ "ms": { "detect": 24.0 } })), 0.0);
    }

    #[test]
    fn reads_the_worker_answer() {
        let v = json!({
            "type": "frame", "people": 1, "person": [1, 2, 3, 4],
            "phone": { "score": 0.8, "box": [0, 0, 1, 1], "near_wrist": true, "long_side_shoulders": 0.5 },
            "drink": null,
            "keypoints": [[0,0,0.9],[0,0,0.9],[0,0,0.9],[0,0,0.9],[0,0,0.9],[1,1,0.8],[2,2,0.2]],
        });
        let l = to_look(3.0, &v, (640, 480), 100.0, 2.0);
        assert_eq!(l.people, 1);
        assert!(l.person);
        assert!(!l.shoulders, "right shoulder too unsure");
        let p = l.phone.unwrap();
        assert!(p.near_wrist && (p.score - 0.8).abs() < 1e-6 && p.long_side_shoulders == Some(0.5));
        assert!(!l.drink_at_hand);
        let none = to_look(
            0.0,
            &json!({ "people": 0, "person": null, "phone": null }),
            (640, 480),
            0.0,
            0.0,
        );
        assert!(!none.person && none.phone.is_none());
    }

    #[test]
    fn preview_is_a_small_jpeg() {
        let f = Frame {
            width: 640,
            height: 480,
            rgb: vec![128; 640 * 480 * 3],
        };
        let b = jpeg(&f).unwrap();
        assert!(b.len() < 20_000, "{}", b.len());
    }
}
