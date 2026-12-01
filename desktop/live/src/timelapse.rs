//! The time-lapse (camera plan, "Time-lapse"): pictures taken only while the round clock runs,
//! squeezed at the end into a video whose length grows slowly with the focused time.
//!
//! Each picture is a blend of every camera frame taken during its stretch of focused time, the
//! way a real time-lapse camera leaves its shutter open: movement becomes a soft blur instead of
//! a jump, so the video looks smooth rather than like a slideshow.
//!
//! - The stretch each picture covers (the gap) is set from the round's planned length, so a
//!   finished round has exactly one picture per video frame: a 25 minute round is 300 frames,
//!   one every 5 focused seconds, each a blend of everything in those 5 seconds.
//! - How many camera frames go into each blend is the smoothness setting: the 2 a second the
//!   camera check already looks at (no extra work), or 5 or 10 a second (a little extra work).
//! - Frames taken between checks wait until the next check says the coast is clear: if it sees a
//!   second person, the whole picture is dropped, so family walking past never ends up in it,
//!   not even as a faint ghost. Nothing is taken while you're away, paused, or the camera can't see.
//! - Video length = 10 s x (focused minutes / 25) ^ 0.4, at most 30 s, at 30 frames a second.
//!
//! Nothing here touches the disk: the app turns the pictures into a video and saves that,
//! encrypted, only when the round ends.

use lockin_capture::Frame;
use serde::Serialize;
use std::borrow::Cow;

/// The shortest stretch a picture covers, in focused seconds.
pub const MIN_GAP: f64 = 0.5;
/// A safety net: more pictures than this (a round far past its plan) thins them out.
pub const MAX_PICTURES: usize = 1800;
pub const FPS: f64 = 30.0;
/// Picture width (and the video's).
pub const WIDTH: u32 = 640;

/// One picture, at a point in the focused time.
pub struct Picture {
    /// Focused seconds at the end of the stretch it covers.
    pub focused: f64,
    /// Session time it was finished.
    pub at: f64,
    /// How many camera frames were blended into it.
    pub blended: u32,
    pub jpeg: Vec<u8>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PictureInfo {
    pub focused: f64,
    pub at: f64,
}

/// A running sum of frames, to average at the end.
#[derive(Default)]
struct Sum {
    rgb: Vec<u32>,
    n: u32,
    width: u32,
    height: u32,
}

impl Sum {
    fn add(&mut self, f: &Frame) {
        if self.n == 0 || self.width != f.width || self.height != f.height {
            self.rgb.clear();
            self.rgb.resize(f.rgb.len(), 0);
            self.n = 0;
            self.width = f.width;
            self.height = f.height;
        }
        for (s, &p) in self.rgb.iter_mut().zip(&f.rgb) {
            *s += p as u32;
        }
        self.n += 1;
    }

    fn take(&mut self, other: &mut Sum) {
        if other.n == 0 {
            return;
        }
        if self.n == 0 || self.width != other.width || self.height != other.height {
            std::mem::swap(self, other);
        } else {
            for (s, &p) in self.rgb.iter_mut().zip(&other.rgb) {
                *s += p;
            }
            self.n += other.n;
        }
        other.clear();
    }

    fn clear(&mut self) {
        self.n = 0;
    }

    fn average(&self) -> Option<Frame> {
        if self.n == 0 {
            return None;
        }
        let half = self.n / 2;
        Some(Frame {
            width: self.width,
            height: self.height,
            rgb: self.rgb.iter().map(|&s| ((s + half) / self.n) as u8).collect(),
        })
    }
}

pub struct TimeLapse {
    gap: f64,
    /// Focused time the picture being built began.
    start: f64,
    /// The last focused time a check reported, to notice the clock going back.
    last_focused: f64,
    /// Frames for the picture being built, already cleared by a check.
    sum: Sum,
    /// Frames taken since the last check, waiting for the next one to clear them.
    waiting: Sum,
    pub pictures: Vec<Picture>,
    pub width: u32,
    pub height: u32,
    /// Pictures left out because someone else was in them.
    pub skipped_people: u32,
}

impl std::fmt::Debug for TimeLapse {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "TimeLapse({} pictures, gap {} s)", self.pictures.len(), self.gap)
    }
}

/// How long the video is for this much focused time, in seconds.
pub fn video_secs(focused_secs: f64) -> f64 {
    if focused_secs <= 0.0 {
        return 0.0;
    }
    (10.0 * (focused_secs / 60.0 / 25.0).powf(0.4)).min(30.0)
}

/// How many frames the video gets for this much focused time.
pub fn frames_for(focused_secs: f64) -> usize {
    (video_secs(focused_secs) * FPS).round() as usize
}

impl TimeLapse {
    /// A time-lapse for a round planned to last this long.
    pub fn new(planned_secs: f64) -> TimeLapse {
        let frames = frames_for(planned_secs).max(1) as f64;
        TimeLapse {
            gap: (planned_secs / frames).max(MIN_GAP),
            start: 0.0,
            last_focused: 0.0,
            sum: Sum::default(),
            waiting: Sum::default(),
            pictures: Vec::new(),
            width: 0,
            height: 0,
            skipped_people: 0,
        }
    }

    /// The focused seconds each picture covers.
    pub fn gap(&self) -> f64 {
        self.gap
    }

    /// A frame taken between checks. It only counts once the next check clears it.
    pub fn extra(&mut self, frame: &Frame) {
        if let Some(f) = small(frame) {
            self.waiting.add(&f);
        }
    }

    /// The camera check's own frame. `recording`: the clock is running and you're there, with
    /// the camera working. `people`: how many the detector counted.
    pub fn check(&mut self, focused: f64, at: f64, people: u32, recording: bool, frame: &Frame) {
        self.rewind(focused);
        self.last_focused = focused;
        if !recording {
            // Paused, away or the camera can't see: frames since the last check don't count.
            self.waiting.clear();
            return;
        }
        if people > 1 {
            // Someone else is here: drop the whole picture, including what came before them.
            if self.sum.n > 0 || self.waiting.n > 0 {
                self.skipped_people += 1;
            }
            self.sum.clear();
            self.waiting.clear();
            self.start = focused;
            return;
        }
        self.sum.take(&mut self.waiting);
        if let Some(f) = small(frame) {
            self.sum.add(&f);
        }
        if focused + 1e-9 >= self.start + self.gap {
            self.finish(self.start + self.gap, focused, at);
        }
    }

    /// Finishes the picture being built as covering up to `end`. `focused`: the clock now.
    fn finish(&mut self, end: f64, focused: f64, at: f64) {
        if let Some(avg) = self.sum.average() {
            if let Some(jpeg) = jpeg(&avg) {
                self.width = avg.width;
                self.height = avg.height;
                self.pictures.push(Picture {
                    focused: end,
                    at,
                    blended: self.sum.n,
                    jpeg,
                });
            }
        }
        self.sum.clear();
        // Usually the next stretch starts where this one ended; after a long pause in checks
        // (the PC slept) it starts now.
        self.start = if focused < end + self.gap { end } else { focused };
        if self.pictures.len() >= MAX_PICTURES {
            let mut i = 0;
            self.pictures.retain(|_| {
                i += 1;
                i % 2 == 0
            });
            self.gap *= 2.0;
        }
    }

    /// Drops what was taken after this focused time (the clock went back because you'd left).
    pub fn rewind(&mut self, focused: f64) {
        if focused + 1e-6 >= self.last_focused {
            return;
        }
        self.pictures.retain(|p| p.focused <= focused + 1e-6);
        self.sum.clear();
        self.waiting.clear();
        self.start = self.pictures.last().map_or(0.0, |p| p.focused).min(focused);
        self.last_focused = focused;
    }

    /// At the end of the round: keeps the last part-built picture if it has enough in it.
    pub fn close(&mut self, focused: f64, at: f64) {
        self.rewind(focused);
        if self.sum.n > 0 && focused - self.start >= self.gap / 2.0 {
            self.finish(focused, focused, at);
        }
        self.sum = Sum::default();
        self.waiting = Sum::default();
    }

    pub fn infos(&self) -> Vec<PictureInfo> {
        self.pictures
            .iter()
            .map(|p| PictureInfo {
                focused: p.focused,
                at: p.at,
            })
            .collect()
    }

    /// Average number of camera frames in each picture.
    pub fn blended(&self) -> f64 {
        if self.pictures.is_empty() {
            return 0.0;
        }
        self.pictures.iter().map(|p| p.blended as f64).sum::<f64>() / self.pictures.len() as f64
    }

    /// Bytes held, for the "how much memory" check.
    pub fn bytes(&self) -> usize {
        self.pictures.iter().map(|p| p.jpeg.len()).sum::<usize>() + (self.sum.rgb.len() + self.waiting.rgb.len()) * 4
    }
}

/// The frame at most `WIDTH` wide, with even sizes (video encoders want them).
fn small(f: &Frame) -> Option<Cow<'_, Frame>> {
    let w = WIDTH.min(f.width) & !1;
    let h = (((f.height as f64 * w as f64 / f.width as f64).round() as u32) & !1).max(2);
    if w == f.width && h == f.height {
        return Some(Cow::Borrowed(f));
    }
    let img = image::RgbImage::from_raw(f.width, f.height, f.rgb.clone())?;
    let small = image::imageops::resize(&img, w, h, image::imageops::FilterType::Triangle);
    Some(Cow::Owned(Frame {
        width: w,
        height: h,
        rgb: small.into_raw(),
    }))
}

fn jpeg(f: &Frame) -> Option<Vec<u8>> {
    let img = image::RgbImage::from_raw(f.width, f.height, f.rgb.clone())?;
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 85)
        .encode_image(&img)
        .ok()?;
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn frame(v: u8) -> Frame {
        Frame {
            width: 64,
            height: 48,
            rgb: vec![v; 64 * 48 * 3],
        }
    }

    /// Runs a round: checks twice a second, `extra` frames between checks.
    fn run(tl: &mut TimeLapse, secs: f64, extra: usize) {
        let mut f = 0.0;
        while f <= secs {
            for _ in 0..extra {
                tl.extra(&frame(100));
            }
            tl.check(f, f, 1, true, &frame(100));
            f += 0.5;
        }
    }

    #[test]
    fn video_lengths_follow_the_plan() {
        let m = |x: f64| x * 60.0;
        assert!((video_secs(m(25.0)) - 10.0).abs() < 0.05);
        assert!((video_secs(m(60.0)) - 14.2).abs() < 0.1);
        assert!((video_secs(m(120.0)) - 18.7).abs() < 0.1);
        assert!((video_secs(m(240.0)) - 24.7).abs() < 0.1);
        assert_eq!(video_secs(m(480.0)), 30.0);
        assert_eq!(frames_for(m(25.0)), 300);
    }

    #[test]
    fn a_finished_round_has_one_blended_picture_per_video_frame() {
        let mut tl = TimeLapse::new(1500.0);
        assert!((tl.gap() - 5.0).abs() < 1e-9);
        run(&mut tl, 1500.0, 4); // "Smooth": 5 frames a second
        assert_eq!(tl.pictures.len(), frames_for(1500.0));
        // 5 s x (2 checks + 8 extra frames) a second = 50, give or take the edges.
        assert!((45.0..=55.0).contains(&tl.blended()), "{}", tl.blended());
        let gaps: Vec<f64> = tl.pictures.windows(2).map(|w| w[1].focused - w[0].focused).collect();
        assert!(gaps.iter().all(|g| (g - 5.0).abs() < 1e-6));
    }

    #[test]
    fn long_rounds_stay_small() {
        let mut tl = TimeLapse::new(8.0 * 3600.0);
        run(&mut tl, 8.0 * 3600.0, 0);
        assert_eq!(tl.pictures.len(), 900);
        assert!(tl.bytes() < 2_000_000);
    }

    #[test]
    fn blends_are_averages() {
        let mut tl = TimeLapse::new(60.0);
        let g = tl.gap();
        tl.check(0.0, 0.0, 1, true, &frame(0));
        tl.extra(&frame(200));
        tl.check(g, g, 1, true, &frame(100));
        assert_eq!(tl.pictures.len(), 1);
        let img = image::load_from_memory(&tl.pictures[0].jpeg).unwrap().to_rgb8();
        let v = img.get_pixel(10, 10)[0] as i32;
        assert!((v - 100).abs() <= 3, "{v}");
    }

    #[test]
    fn someone_else_drops_the_whole_picture() {
        let mut tl = TimeLapse::new(60.0);
        let g = tl.gap();
        tl.check(0.0, 0.0, 1, true, &frame(100));
        tl.extra(&frame(100)); // they walked in here, before the check saw them
        tl.check(g / 2.0, g / 2.0, 2, true, &frame(100));
        assert_eq!(tl.skipped_people, 1);
        // A fresh picture starts once they've gone.
        tl.check(g / 2.0 + 0.1, 1.0, 1, true, &frame(100));
        tl.check(g * 1.5 + 0.1, 2.0, 1, true, &frame(100));
        assert_eq!(tl.pictures.len(), 1);
        assert_eq!(tl.pictures[0].blended, 2);
    }

    #[test]
    fn frames_while_away_or_paused_never_count() {
        let mut tl = TimeLapse::new(60.0);
        tl.check(0.0, 0.0, 1, true, &frame(100));
        tl.extra(&frame(0));
        tl.check(0.0, 0.5, 1, false, &frame(0)); // paused
        tl.extra(&frame(100));
        tl.check(tl.gap(), 1.0, 1, true, &frame(100));
        assert_eq!(tl.pictures[0].blended, 3);
    }

    #[test]
    fn rewinding_drops_the_empty_chair() {
        let mut tl = TimeLapse::new(1500.0);
        run(&mut tl, 100.0, 0);
        assert_eq!(tl.pictures.len(), 20);
        tl.check(52.0, 120.0, 1, true, &frame(100)); // the clock went back to 52 s
        assert_eq!(tl.pictures.len(), 10);
        tl.check(55.0, 123.0, 1, true, &frame(100));
        assert_eq!(tl.pictures.len(), 11);
        assert!((tl.pictures[10].focused - 55.0).abs() < 1e-9);
    }

    #[test]
    fn closing_keeps_a_mostly_full_last_picture() {
        let mut tl = TimeLapse::new(1500.0);
        run(&mut tl, 13.5, 0);
        assert_eq!(tl.pictures.len(), 2);
        tl.close(13.5, 13.5);
        assert_eq!(tl.pictures.len(), 3);
        assert_eq!(tl.pictures[2].focused, 13.5);
    }
}
