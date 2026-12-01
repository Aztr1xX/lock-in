//! The time-lapse (camera plan, "Time-lapse"): pictures taken only while the round clock runs,
//! squeezed at the end into a video whose length grows slowly with the focused time.
//!
//! - A picture every 2 focused seconds goes into a buffer, as a small JPEG in memory.
//! - When the buffer reaches 1,800 pictures, every second one is dropped and the gap doubles,
//!   so the spacing stays even however long you study.
//! - Pictures with a second person in them are skipped, so family walking past never ends up in
//!   the video. Nothing is taken while you're away, paused, or the camera can't see.
//! - Video length = 10 s x (focused minutes / 25) ^ 0.4, at most 30 s, at 30 frames a second.
//!
//! Nothing here touches the disk: the app turns the buffer into a video and saves that,
//! encrypted, only when the round ends.

use lockin_capture::Frame;
use serde::Serialize;

pub const START_GAP: f64 = 2.0;
pub const MAX_PICTURES: usize = 1800;
pub const FPS: f64 = 30.0;
/// Picture width in the buffer (and the video).
pub const WIDTH: u32 = 640;

/// One picture, at a point in the focused time.
pub struct Picture {
    pub focused: f64,
    /// Session time it was taken.
    pub at: f64,
    pub jpeg: Vec<u8>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PictureInfo {
    pub focused: f64,
    pub at: f64,
}

#[derive(Default)]
pub struct TimeLapse {
    gap: f64,
    next: f64,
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

impl TimeLapse {
    pub fn new() -> TimeLapse {
        TimeLapse {
            gap: START_GAP,
            ..TimeLapse::default()
        }
    }

    /// The gap between pictures right now, in focused seconds.
    pub fn gap(&self) -> f64 {
        self.gap
    }

    /// Whether a picture is due at this focused time.
    pub fn due(&self, focused: f64) -> bool {
        focused + 1e-9 >= self.next
    }

    /// Offers the frame at this focused time. `people`: how many the detector counted.
    pub fn offer(&mut self, focused: f64, at: f64, people: u32, frame: &Frame) {
        if !self.due(focused) {
            return;
        }
        if people > 1 {
            self.skipped_people += 1;
            self.next = focused + self.gap;
            return;
        }
        let Some((jpeg, w, h)) = small_jpeg(frame) else {
            return;
        };
        self.width = w;
        self.height = h;
        self.push(Picture { focused, at, jpeg });
    }

    fn push(&mut self, p: Picture) {
        self.next = p.focused + self.gap;
        self.pictures.push(p);
        if self.pictures.len() >= MAX_PICTURES {
            let mut i = 0;
            self.pictures.retain(|_| {
                i += 1;
                i % 2 == 1
            });
            self.gap *= 2.0;
            if let Some(last) = self.pictures.last() {
                self.next = last.focused + self.gap;
            }
        }
    }

    /// Drops pictures taken after this focused time (the clock went back because you'd left).
    pub fn rewind(&mut self, focused: f64) {
        let before = self.pictures.len();
        self.pictures.retain(|p| p.focused <= focused + 1e-6);
        if self.pictures.len() != before {
            self.next = self.pictures.last().map_or(0.0, |p| p.focused + self.gap);
        }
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

    /// How many frames the video gets for this much focused time.
    pub fn frames_for(focused_secs: f64) -> usize {
        (video_secs(focused_secs) * FPS).round() as usize
    }

    /// Bytes held, for the "how much memory" check.
    pub fn bytes(&self) -> usize {
        self.pictures.iter().map(|p| p.jpeg.len()).sum()
    }

    #[cfg(test)]
    fn push_test(&mut self, focused: f64) {
        if self.due(focused) {
            self.push(Picture {
                focused,
                at: focused,
                jpeg: vec![0],
            });
        }
    }
}

/// The frame as a JPEG `WIDTH` wide (or smaller if the camera is).
fn small_jpeg(f: &Frame) -> Option<(Vec<u8>, u32, u32)> {
    let img = image::RgbImage::from_raw(f.width, f.height, f.rgb.clone())?;
    let w = WIDTH.min(f.width);
    // Even sizes: video encoders want them.
    let w = w & !1;
    let h = ((f.height as f64 * w as f64 / f.width as f64).round() as u32) & !1;
    let small = image::imageops::resize(&img, w, h.max(2), image::imageops::FilterType::Triangle);
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 82)
        .encode_image(&small)
        .ok()?;
    Some((out, w, h.max(2)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn video_lengths_follow_the_plan() {
        let m = |x: f64| x * 60.0;
        assert!((video_secs(m(25.0)) - 10.0).abs() < 0.05);
        assert!((video_secs(m(60.0)) - 14.2).abs() < 0.1);
        assert!((video_secs(m(120.0)) - 18.7).abs() < 0.1);
        assert!((video_secs(m(240.0)) - 24.7).abs() < 0.1);
        assert_eq!(video_secs(m(480.0)), 30.0);
        assert_eq!(TimeLapse::frames_for(m(25.0)), 300);
    }

    #[test]
    fn thins_out_evenly_as_the_session_grows() {
        let mut tl = TimeLapse::new();
        let mut f = 0.0;
        // 4 hours of focused time, offered twice a second.
        while f <= 4.0 * 3600.0 {
            tl.push_test(f);
            f += 0.5;
        }
        let n = tl.pictures.len();
        assert!((MAX_PICTURES / 2..MAX_PICTURES).contains(&n), "{n}");
        // Even spacing: every gap the same.
        let gaps: Vec<f64> = tl.pictures.windows(2).map(|w| w[1].focused - w[0].focused).collect();
        let g = gaps[0];
        assert!(gaps.iter().all(|x| (x - g).abs() < 1e-6), "uneven");
        assert_eq!(g, tl.gap());
        // Enough pictures for the video at any length.
        assert!(n >= TimeLapse::frames_for(4.0 * 3600.0));
    }

    #[test]
    fn a_25_minute_round_has_enough_pictures() {
        let mut tl = TimeLapse::new();
        let mut f = 0.0;
        while f <= 1500.0 {
            tl.push_test(f);
            f += 0.5;
        }
        assert_eq!(tl.pictures.len(), 751);
        assert!(tl.pictures.len() >= TimeLapse::frames_for(1500.0));
    }

    #[test]
    fn skips_pictures_with_someone_else_in_them() {
        let frame = Frame {
            width: 64,
            height: 48,
            rgb: vec![100; 64 * 48 * 3],
        };
        let mut tl = TimeLapse::new();
        tl.offer(0.0, 0.0, 2, &frame);
        tl.offer(2.0, 2.0, 1, &frame);
        tl.offer(2.5, 2.5, 1, &frame); // not due yet
        assert_eq!(tl.pictures.len(), 1);
        assert_eq!(tl.skipped_people, 1);
        assert_eq!((tl.width, tl.height), (64, 48));
    }

    #[test]
    fn rewinding_drops_the_empty_chair() {
        let mut tl = TimeLapse::new();
        for i in 0..20 {
            tl.push_test(i as f64 * 2.0);
        }
        tl.rewind(20.0);
        assert_eq!(tl.pictures.len(), 11);
        assert!(tl.due(22.0) && !tl.due(21.0));
    }
}
