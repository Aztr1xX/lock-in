//! Cameras that only the app's web view can see, like NVIDIA Broadcast.
//!
//! Media Foundation lists modern cameras, but some virtual cameras (NVIDIA Broadcast among them)
//! register only the older DirectShow way, which Media Foundation never shows. Chromium lists both,
//! so for those cameras the web view opens the camera and hands each frame here. Their ids start
//! with `page:`; everything after that is the web view's own device id.
//!
//! Only one such camera is open at a time. Opening asks the web view to start sending (through the
//! requester the app installs) and waits for the first frame, so a camera that can't start reports
//! why instead of looking frozen.

use crate::{CaptureError, Frame, Source, Stopper};
use std::sync::mpsc::{sync_channel, Receiver, RecvTimeoutError, SyncSender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

pub const PREFIX: &str = "page:";
/// Largest picture accepted from the web view (it sends 640 wide).
const MAX_SIDE: u32 = 1920;

type Requester = Box<dyn Fn(Option<&str>) + Send + Sync>;
static REQUESTER: OnceLock<Requester> = OnceLock::new();
/// Where frames from the web view go, while a page camera is open. The number tells openings apart.
static FEED: Mutex<Option<(u64, SyncSender<Result<Frame, String>>)>> = Mutex::new(None);
static NEXT: Mutex<u64> = Mutex::new(0);

pub fn is_page(id: &str) -> bool {
    id.starts_with(PREFIX)
}

/// How the app asks its web view to start (Some(device id)) or stop (None) sending frames.
pub fn set_requester(f: impl Fn(Option<&str>) + Send + Sync + 'static) {
    let _ = REQUESTER.set(Box::new(f));
}

fn request(id: Option<&str>) {
    if let Some(r) = REQUESTER.get() {
        r(id);
    }
}

/// Reads a frame sent by the web view: width and height (u32, little endian), then RGB rows.
pub fn parse(bytes: &[u8]) -> Result<Frame, String> {
    if bytes.len() < 8 {
        return Err("frame too short".into());
    }
    let width = u32::from_le_bytes(bytes[0..4].try_into().unwrap());
    let height = u32::from_le_bytes(bytes[4..8].try_into().unwrap());
    if width == 0 || height == 0 || width > MAX_SIDE || height > MAX_SIDE {
        return Err("frame size out of range".into());
    }
    let want = width as usize * height as usize * 3;
    if bytes.len() - 8 != want {
        return Err("frame size doesn't match its pixels".into());
    }
    Ok(Frame { width, height, rgb: bytes[8..].to_vec() })
}

/// A frame from the web view. Ignored when no page camera is open.
pub fn push(bytes: &[u8]) -> Result<(), String> {
    let frame = parse(bytes)?;
    if let Some((_, tx)) = FEED.lock().unwrap().as_ref() {
        // A full queue means the reader is behind: dropping this frame keeps the newest coming.
        let _ = tx.try_send(Ok(frame));
    }
    Ok(())
}

/// The web view couldn't open the camera (or lost it).
pub fn fail(message: &str) {
    if let Some((_, tx)) = FEED.lock().unwrap().as_ref() {
        let _ = tx.try_send(Err(message.chars().take(200).collect()));
    }
}

pub struct PageSource {
    rx: Receiver<Result<Frame, String>>,
    last: Option<Frame>,
}

pub struct PageStop(u64);

impl Stopper for PageStop {
    fn stop(&self) {
        close(self.0);
    }
}

fn close(n: u64) {
    let mut feed = FEED.lock().unwrap();
    if feed.as_ref().is_some_and(|(m, _)| *m == n) {
        feed.take();
        drop(feed);
        request(None);
    }
}

/// Opens the page camera with this id (with or without the `page:` prefix).
pub fn open(id: &str) -> Result<(PageSource, Option<Box<dyn Stopper>>), CaptureError> {
    let device = id.strip_prefix(PREFIX).unwrap_or(id);
    if device.is_empty() || device.len() > 256 {
        return Err(CaptureError::NotFound);
    }
    let n = {
        let mut next = NEXT.lock().unwrap();
        *next += 1;
        *next
    };
    let (tx, rx) = sync_channel(2);
    *FEED.lock().unwrap() = Some((n, tx));
    request(Some(device));
    // The first frame shows the camera really started; a failure message says why it didn't.
    match rx.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(first)) => Ok((PageSource { rx, last: Some(first) }, Some(Box::new(PageStop(n))))),
        Ok(Err(why)) => {
            close(n);
            Err(CaptureError::Busy(why))
        }
        Err(_) => {
            close(n);
            Err(CaptureError::Busy("the camera didn't send a picture".into()))
        }
    }
}

impl Source for PageSource {
    fn grab(&mut self) -> Result<(), CaptureError> {
        // Waits as long as it takes: a camera that stops sending shows up as frozen to whoever
        // asks for a frame, and closing the camera ends the wait.
        loop {
            match self.rx.recv_timeout(Duration::from_secs(1)) {
                Ok(Ok(f)) => {
                    self.last = Some(f);
                    return Ok(());
                }
                Ok(Err(why)) => return Err(CaptureError::Busy(why)),
                Err(RecvTimeoutError::Timeout) => continue,
                Err(RecvTimeoutError::Disconnected) => return Err(CaptureError::Other("the camera was closed".into())),
            }
        }
    }

    fn latest(&self) -> Result<Frame, CaptureError> {
        self.last.clone().ok_or(CaptureError::Frozen)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bytes(w: u32, h: u32) -> Vec<u8> {
        let mut b = w.to_le_bytes().to_vec();
        b.extend(h.to_le_bytes());
        b.extend(std::iter::repeat(7).take((w * h * 3) as usize));
        b
    }

    #[test]
    fn frames_must_match_their_size() {
        assert!(parse(&bytes(4, 2)).is_ok());
        let mut b = bytes(4, 2);
        b.pop();
        assert!(parse(&b).is_err());
        assert!(parse(&bytes(0, 2)).is_err());
        assert!(parse(&[1, 2, 3]).is_err());
        let mut big = 5000u32.to_le_bytes().to_vec();
        big.extend(2u32.to_le_bytes());
        assert!(parse(&big).is_err());
    }

    #[test]
    fn opens_on_the_first_frame_and_stops_cleanly() {
        let asked = std::sync::Arc::new(Mutex::new(Vec::<Option<String>>::new()));
        let a = asked.clone();
        set_requester(move |id| a.lock().unwrap().push(id.map(String::from)));
        let sender = std::thread::spawn(|| {
            for _ in 0..50 {
                std::thread::sleep(Duration::from_millis(20));
                let _ = push(&bytes(4, 2));
            }
        });
        let (mut src, stop) = open("page:abc").unwrap();
        assert_eq!(src.latest().unwrap().width, 4);
        src.grab().unwrap();
        stop.unwrap().stop();
        // frames already queued may still come out, then the wait ends
        assert!((0..5).any(|_| src.grab().is_err()), "closing ends the wait");
        sender.join().unwrap();
        let asked = asked.lock().unwrap();
        assert_eq!(asked.first(), Some(&Some("abc".to_string())));
        assert_eq!(asked.last(), Some(&None));
    }
}
