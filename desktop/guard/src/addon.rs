//! The browser add-on that keeps YouTube to studying in normal mode (see ../../extension).
//!
//! In normal mode YouTube is in the hosts file like any other blocked site. It is let out only
//! while the add-on is there to filter it: every browser with a window open must have the add-on
//! running and allowed in private windows. If any of that stops being true, YouTube is shut again
//! within seconds. So no add-on, a removed add-on or a second browser all mean no YouTube.
//!
//! How they talk: the browser starts this same program as the add-on's helper ("native messaging").
//! Windows is told about the helper at install, and the browser only starts it for our add-on's id.
//! The helper runs as the person, not as SYSTEM. It tells the Guard which browser it is in and
//! which browsers have windows, and tells the add-on whether a round is on and when it ends.
//! The add-on can't ask the Guard for anything else.

use serde_json::{json, Value};
use std::io::{Read, Write};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};

/// Ids of the add-on. The first is the unpacked one (from the "key" in its manifest); each store
/// gives its own, to be added here once there is a listing.
pub const IDS: &[&str] = &["bjbeikdmfcmgfdoopjdjoaoieebcjifo"];
#[cfg_attr(not(windows), allow(dead_code))]
pub const HOST_NAME: &str = "app.studyshrub.guard";

/// Browsers by program name. One that isn't here still can't open anything in the hosts file.
const BROWSERS: &[(&str, &str)] = &[
    ("chrome", "Chrome"), ("msedge", "Edge"), ("brave", "Brave"), ("opera", "Opera"), ("vivaldi", "Vivaldi"),
    ("firefox", "Firefox"), ("arc", "Arc"), ("chromium", "Chromium"), ("thorium", "Thorium"), ("librewolf", "LibreWolf"),
    ("waterfox", "Waterfox"), ("floorp", "Floorp"), ("zen", "Zen"), ("duckduckgo", "DuckDuckGo"), ("maxthon", "Maxthon"),
    ("browser", "Yandex Browser"), ("iexplore", "Internet Explorer"), ("palemoon", "Pale Moon"), ("comet", "Comet"),
];

pub fn browser_name(program: &str) -> Option<&'static str> {
    let p = program.to_ascii_lowercase();
    let p = p.strip_suffix(".exe").unwrap_or(&p);
    BROWSERS.iter().find(|(exe, _)| *exe == p).map(|(_, name)| *name)
}

// ---------- the Guard's side ----------

/// How long word from an add-on counts for. Helpers report every two seconds.
const FRESH: Duration = Duration::from_secs(8);
const MAX_SEEN: usize = 32;

struct Seen {
    id: String,
    browser: &'static str,
    private_ok: bool,
    open: Vec<&'static str>,
    at: Instant,
}

static SEEN: Mutex<Vec<Seen>> = Mutex::new(Vec::new());

/// Why YouTube has to stay shut.
#[derive(Debug, PartialEq, Clone, Copy)]
pub enum Shut {
    /// No browser has the add-on running.
    NoAddon,
    /// The add-on isn't allowed in this browser's private windows.
    Private(&'static str),
    /// This browser is open without the add-on.
    Browser(&'static str),
}

impl Shut {
    fn json(self) -> Value {
        match self {
            Shut::NoAddon => json!({ "why": "addon" }),
            Shut::Private(b) => json!({ "why": "private", "browser": b }),
            Shut::Browser(b) => json!({ "why": "browser", "browser": b }),
        }
    }
}

/// Notes what a helper said. False if it isn't in a browser we know.
pub fn report(id: &str, browser: &str, private_ok: bool, open: &[String]) -> bool {
    let Some(&(_, browser)) = BROWSERS.iter().find(|(_, n)| *n == browser) else { return false };
    let open = open.iter().take(MAX_SEEN).filter_map(|o| BROWSERS.iter().find(|(_, n)| n == o).map(|(_, n)| *n)).collect();
    let mut seen = SEEN.lock().unwrap();
    seen.retain(|s| s.at.elapsed() < FRESH && s.id != id);
    if id.len() > 40 || seen.len() >= MAX_SEEN {
        return false;
    }
    seen.push(Seen { id: id.into(), browser, private_ok, open, at: Instant::now() });
    true
}

fn judge(seen: &[Seen]) -> Result<(), Shut> {
    let fresh: Vec<&Seen> = seen.iter().filter(|s| s.at.elapsed() < FRESH).collect();
    if fresh.is_empty() {
        return Err(Shut::NoAddon);
    }
    if let Some(s) = fresh.iter().find(|s| !s.private_ok) {
        return Err(Shut::Private(s.browser));
    }
    match fresh.iter().flat_map(|s| &s.open).find(|o| !fresh.iter().any(|s| s.browser == **o)) {
        Some(o) => Err(Shut::Browser(o)),
        None => Ok(()),
    }
}

/// Whether the add-on has YouTube covered right now.
pub fn covered() -> Result<(), Shut> {
    judge(&SEEN.lock().unwrap())
}

/// For the app: is YouTube open for studying, and if not, why.
pub fn status() -> Value {
    let mut v = match covered() {
        Ok(()) => json!({ "why": null }),
        Err(s) => s.json(),
    };
    let mut names: Vec<&str> = SEEN.lock().unwrap().iter().filter(|s| s.at.elapsed() < FRESH).map(|s| s.browser).collect();
    names.sort_unstable();
    names.dedup();
    v["browsers"] = json!(names);
    v
}

// ---------- the helper the browser starts ----------

/// Whether the browser started us, and for our add-on: Chromium passes the add-on's address first.
pub fn started_by_browser(arg: &str) -> bool {
    arg.starts_with("chrome-extension://")
}

/// One message from the browser: a length, then that much JSON. None when the browser is gone.
fn read_message(r: &mut impl Read) -> Option<Value> {
    let mut len = [0u8; 4];
    r.read_exact(&mut len).ok()?;
    let len = u32::from_ne_bytes(len) as usize;
    if len > 4096 {
        return None; // ours are tiny
    }
    let mut buf = vec![0u8; len];
    r.read_exact(&mut buf).ok()?;
    serde_json::from_slice(&buf).ok()
}

fn write_message(w: &mut impl Write, v: &Value) -> std::io::Result<()> {
    let b = v.to_string().into_bytes();
    w.write_all(&(b.len() as u32).to_ne_bytes())?;
    w.write_all(&b)?;
    w.flush()
}

/// The browser that started us: the nearest program above us that is one.
fn my_browser() -> Option<&'static str> {
    let sys = crate::processes();
    let mut pid = sysinfo::get_current_pid().ok()?;
    for _ in 0..5 {
        pid = sys.process(pid)?.parent()?;
        if let Some(b) = browser_name(&sys.process(pid)?.name().to_string_lossy()) {
            return Some(b);
        }
    }
    None
}

fn ask_guard(browser: &str, private_ok: bool) -> Option<Value> {
    use std::io::{BufRead, BufReader};
    let key = std::fs::read_to_string(crate::data_dir().join("control.key")).ok()?;
    let req = json!({
        "cmd": "addon", "key": key.trim(), "id": std::process::id().to_string(),
        "browser": browser, "private_ok": private_ok, "open": open_browsers(),
    });
    let addr = crate::CONTROL_ADDR.parse().ok()?;
    let mut s = std::net::TcpStream::connect_timeout(&addr, Duration::from_millis(800)).ok()?;
    s.set_read_timeout(Some(Duration::from_secs(3))).ok()?;
    writeln!(s, "{req}").ok()?;
    let mut line = String::new();
    BufReader::new(s).take(4096).read_line(&mut line).ok()?;
    serde_json::from_str(&line).ok()
}

/// Runs until the browser closes, the add-on is removed or it is switched off.
pub fn helper(origin: &str) -> Result<(), String> {
    if !IDS.iter().any(|id| origin == format!("chrome-extension://{id}/")) {
        return Err("not our add-on".into());
    }
    let browser = my_browser().ok_or("not started by a browser we know")?;
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        let mut stdin = std::io::stdin().lock();
        while let Some(m) = read_message(&mut stdin) {
            if tx.send(m).is_err() {
                break;
            }
        }
    });
    let mut private_ok: Option<bool> = None;
    let mut told: Option<(Value, u64, Instant)> = None;
    let mut out = std::io::stdout().lock();
    loop {
        match rx.recv_timeout(Duration::from_secs(2)) {
            Ok(m) => private_ok = Some(m.get("private").and_then(Value::as_bool).unwrap_or(false)),
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(mpsc::RecvTimeoutError::Disconnected) => return Ok(()),
        }
        // The add-on speaks first, once it is ready to filter.
        let Some(ok) = private_ok else { continue };
        let r = ask_guard(browser, ok).unwrap_or(json!({ "ok": false }));
        let left = r["secondsLeft"].as_u64().unwrap_or(0);
        let state = json!({ "guard": r["ok"], "on": r["on"].as_bool().unwrap_or(false), "mode": r["mode"], "why": r["why"], "browser": r["browser"] });
        // Say it again when something changed, when the end moved, and now and then regardless.
        let ends = crate::now() + left;
        let same = told.as_ref().is_some_and(|(s, e, at)| *s == state && e.abs_diff(ends) < 4 && at.elapsed() < Duration::from_secs(15));
        if !same {
            let mut m = state.clone();
            m["secondsLeft"] = json!(left);
            write_message(&mut out, &m).map_err(|e| e.to_string())?;
            told = Some((state, ends, Instant::now()));
        }
    }
}

/// Which browsers have a window on screen (minimised ones too). A browser that only runs in the
/// background, as Edge likes to, doesn't count.
#[cfg(windows)]
fn open_browsers() -> Vec<&'static str> {
    use windows_sys::Win32::Foundation::{CloseHandle, HWND, LPARAM};
    use windows_sys::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION};
    use windows_sys::Win32::UI::WindowsAndMessaging::{EnumWindows, GetWindowTextLengthW, GetWindowThreadProcessId, IsWindowVisible};

    unsafe extern "system" fn each(w: HWND, out: LPARAM) -> i32 {
        // SAFETY: `out` is the Vec below, alive for the whole EnumWindows call.
        let pids = unsafe { &mut *(out as *mut Vec<u32>) };
        unsafe {
            if IsWindowVisible(w) != 0 && GetWindowTextLengthW(w) > 0 {
                let mut pid = 0u32;
                GetWindowThreadProcessId(w, &mut pid);
                if pid != 0 && !pids.contains(&pid) {
                    pids.push(pid);
                }
            }
        }
        1
    }
    let mut pids: Vec<u32> = vec![];
    // SAFETY: plain Win32 calls; every handle opened is closed.
    unsafe { EnumWindows(Some(each), &mut pids as *mut _ as LPARAM) };
    let mut out = vec![];
    for pid in pids {
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = unsafe {
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if h.is_null() {
                continue;
            }
            let ok = QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut len);
            CloseHandle(h);
            ok != 0
        };
        if !ok {
            continue;
        }
        let path = String::from_utf16_lossy(&buf[..len as usize]);
        if let Some(b) = browser_name(path.rsplit('\\').next().unwrap_or("")) {
            if !out.contains(&b) {
                out.push(b);
            }
        }
    }
    out
}

/// Off Windows there's only testing: LOCKIN_OPEN_BROWSERS names a file listing them.
#[cfg(not(windows))]
fn open_browsers() -> Vec<&'static str> {
    std::env::var_os("LOCKIN_OPEN_BROWSERS")
        .and_then(|f| std::fs::read_to_string(f).ok())
        .map(|t| t.split_whitespace().filter_map(browser_name).collect())
        .unwrap_or_default()
}

/// What browsers read to find the helper.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn host_file(exe: &std::path::Path) -> String {
    let origins: Vec<String> = IDS.iter().map(|id| format!("chrome-extension://{id}/")).collect();
    serde_json::to_string_pretty(&json!({
        "name": HOST_NAME,
        "description": "Tells the Study Shrub add-on when a round is on",
        "path": exe.to_string_lossy(),
        "type": "stdio",
        "allowed_origins": origins,
    }))
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seen(browser: &'static str, private_ok: bool, open: &[&'static str], ago: u64) -> Seen {
        Seen { id: browser.into(), browser, private_ok, open: open.to_vec(), at: Instant::now() - Duration::from_secs(ago) }
    }

    #[test]
    fn youtube_opens_only_when_every_browser_is_covered() {
        assert_eq!(judge(&[]), Err(Shut::NoAddon));
        assert_eq!(judge(&[seen("Chrome", true, &["Chrome"], 0)]), Ok(()));
        assert_eq!(judge(&[seen("Chrome", true, &["Chrome"], 9)]), Err(Shut::NoAddon)); // gone quiet
        assert_eq!(judge(&[seen("Chrome", false, &["Chrome"], 0)]), Err(Shut::Private("Chrome")));
        assert_eq!(judge(&[seen("Chrome", true, &["Chrome", "Opera"], 0)]), Err(Shut::Browser("Opera")));
        assert_eq!(judge(&[seen("Chrome", true, &["Chrome", "Edge"], 0), seen("Edge", true, &["Chrome", "Edge"], 0)]), Ok(()));
    }

    #[test]
    fn unknown_browsers_are_not_believed() {
        assert!(!report("1", "Notepad", true, &[]));
        assert_eq!(browser_name("MSEDGE.EXE"), Some("Edge"));
        assert_eq!(browser_name("msedgewebview2.exe"), None);
    }

    #[test]
    fn messages_go_there_and_back() {
        let mut b = vec![];
        write_message(&mut b, &json!({ "private": true })).unwrap();
        assert_eq!(read_message(&mut &b[..]), Some(json!({ "private": true })));
        assert_eq!(read_message(&mut &[255u8, 255, 255, 127][..]), None);
    }

    #[test]
    fn the_first_id_matches_the_manifest_key() {
        let m: Value = serde_json::from_str(include_str!("../../extension/manifest.json")).unwrap();
        let b64 = m["key"].as_str().unwrap();
        let mut der = vec![];
        let (mut acc, mut bits) = (0u32, 0);
        for c in b64.bytes().filter(|c| *c != b'=') {
            let v = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".iter().position(|x| *x == c).unwrap() as u32;
            acc = (acc << 6) | v;
            bits += 6;
            if bits >= 8 {
                bits -= 8;
                der.push((acc >> bits) as u8);
            }
        }
        let sum = ring::digest::digest(&ring::digest::SHA256, &der);
        let id: String = sum.as_ref()[..16].iter().flat_map(|b| [b >> 4, b & 15]).map(|n| (b'a' + n) as char).collect();
        assert_eq!(id, IDS[0]);
    }
}
