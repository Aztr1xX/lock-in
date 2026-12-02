//! Camera capture with Windows Media Foundation.
//!
//! The camera is read by the app's own process instead of its window, because WebView2 slows
//! down and can unload a hidden or minimised window, and a study app spends most of its time
//! minimised. Frames stay in memory: they are handed to the camera worker and dropped.

/// One camera Windows knows about.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CameraInfo {
    /// The name people see, like "NVIDIA Broadcast" or "Integrated Camera".
    pub name: String,
    /// Windows' stable id for the device (its symbolic link).
    pub id: String,
}

/// One picture: tightly packed RGB, top row first.
#[derive(Debug, Clone)]
pub struct Frame {
    pub width: u32,
    pub height: u32,
    pub rgb: Vec<u8>,
}

impl Frame {
    /// Average brightness, 0 to 255. Used to tell a covered camera or a dark room.
    pub fn brightness(&self) -> f32 {
        let px = self.rgb.chunks_exact(3).step_by(7);
        let (sum, n) = px.fold((0u64, 0u64), |(s, n), p| (s + (p[0] as u64 * 299 + p[1] as u64 * 587 + p[2] as u64 * 114) / 1000, n + 1));
        if n == 0 { 0.0 } else { sum as f32 / n as f32 }
    }

    /// Mirrors the picture left to right and/or top to bottom, in place.
    pub fn flip(&mut self, horizontal: bool, vertical: bool) {
        let (w, h) = (self.width as usize, self.height as usize);
        if self.rgb.len() != w * h * 3 {
            return;
        }
        let row = w * 3;
        if horizontal {
            for r in self.rgb.chunks_exact_mut(row) {
                for x in 0..w / 2 {
                    let (a, b) = (x * 3, (w - 1 - x) * 3);
                    for c in 0..3 {
                        r.swap(a + c, b + c);
                    }
                }
            }
        }
        if vertical {
            for y in 0..h / 2 {
                let (top, rest) = self.rgb.split_at_mut((h - 1 - y) * row);
                top[y * row..(y + 1) * row].swap_with_slice(&mut rest[..row]);
            }
        }
    }

    /// How different two frames are, 0 (identical) to 255. Used to tell a frozen picture.
    pub fn difference(&self, other: &Frame) -> f32 {
        if self.rgb.len() != other.rgb.len() {
            return 255.0;
        }
        let (sum, n) = self.rgb.iter().zip(&other.rgb).step_by(13).fold((0u64, 0u64), |(s, n), (a, b)| (s + a.abs_diff(*b) as u64, n + 1));
        if n == 0 { 0.0 } else { sum as f32 / n as f32 }
    }
}

#[derive(Debug, Clone)]
pub enum CaptureError {
    /// The camera is open but no new picture has arrived for a while.
    Frozen,
    /// No camera with that id is plugged in.
    NotFound,
    /// Another app has the camera to itself, or Windows' privacy settings block it.
    Busy(String),
    Other(String),
}

impl std::fmt::Display for CaptureError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CaptureError::NotFound => write!(f, "That camera isn't plugged in"),
            CaptureError::Frozen => write!(f, "The camera stopped sending pictures"),
            CaptureError::Busy(e) => write!(f, "The camera is in use by another app or blocked in Windows privacy settings ({e})"),
            CaptureError::Other(e) => write!(f, "{e}"),
        }
    }
}

/// Something that delivers camera frames: the real camera, or a stand-in in tests.
pub trait Source {
    /// Waits for the next frame and keeps it.
    fn grab(&mut self) -> Result<(), CaptureError>;
    /// The frame kept by the last grab, as RGB.
    fn latest(&self) -> Result<Frame, CaptureError>;
}

/// Stops a source from another thread.
pub trait Stopper: Send {
    fn stop(&self);
}

mod stream;
pub use stream::Stream;

pub mod page;

/// Flips every camera's pictures, for a camera mounted upside down or one that mirrors.
/// Bit 0 flips left to right, bit 1 top to bottom. Applies to every stream, at once.
static FLIP: std::sync::atomic::AtomicU8 = std::sync::atomic::AtomicU8::new(0);
pub fn set_flip(horizontal: bool, vertical: bool) {
    FLIP.store(horizontal as u8 | (vertical as u8) << 1, std::sync::atomic::Ordering::Relaxed);
}
pub(crate) fn flip_now() -> (bool, bool) {
    let f = FLIP.load(std::sync::atomic::Ordering::Relaxed);
    (f & 1 != 0, f & 2 != 0)
}

pub mod yuv;

#[cfg(windows)]
mod mf;
#[cfg(windows)]
pub use mf::{list, Camera};

#[cfg(not(windows))]
mod other {
    use super::*;
    pub fn list() -> Result<Vec<CameraInfo>, CaptureError> {
        Ok(Vec::new())
    }
    pub struct Camera;
    impl Camera {
        pub fn open(_id: &str, _width: u32, _height: u32) -> Result<Camera, CaptureError> {
            Err(CaptureError::NotFound)
        }
        pub fn frame(&mut self) -> Result<Frame, CaptureError> {
            Err(CaptureError::NotFound)
        }
        pub fn size(&self) -> (u32, u32) {
            (0, 0)
        }
    }
    impl Source for Camera {
        fn grab(&mut self) -> Result<(), CaptureError> {
            Err(CaptureError::NotFound)
        }
        fn latest(&self) -> Result<Frame, CaptureError> {
            Err(CaptureError::NotFound)
        }
    }
}
#[cfg(not(windows))]
pub use other::{list, Camera};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flips_both_ways() {
        // 2 x 2: pixels 1 2 / 3 4 (one byte each channel)
        let px = |v: u8| [v, v, v];
        let mut f = Frame { width: 2, height: 2, rgb: [px(1), px(2), px(3), px(4)].concat() };
        f.flip(true, false);
        assert_eq!(f.rgb, [px(2), px(1), px(4), px(3)].concat());
        f.flip(false, true);
        assert_eq!(f.rgb, [px(4), px(3), px(2), px(1)].concat());
    }

    #[test]
    fn brightness_and_difference() {
        let black = Frame { width: 2, height: 2, rgb: vec![0; 12] };
        let white = Frame { width: 2, height: 2, rgb: vec![255; 12] };
        assert_eq!(black.brightness(), 0.0);
        assert!((white.brightness() - 255.0).abs() < 1.0);
        assert_eq!(black.difference(&black), 0.0);
        assert_eq!(black.difference(&white), 255.0);
    }
}
