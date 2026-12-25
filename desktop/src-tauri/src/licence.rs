//! What this copy may do: a free trial at first, then a licence key (see ../../licence for both).
//!
//! Only in the version for sale (LOCKIN_PUBLIC=1, `cfg(sold)`). Every other build is the maker's own: it asks
//! for nothing and notes nothing, but a key can already be put in, so it carries on when a sold version
//! replaces it. Where things are bought, and how long the trial is, is in desktop/shop.json.
//!
//! Without a licence, new rounds stop. The garden, history, exams and backups always stay open.
//!
//! The internet is used for one thing: a small public list of licences that have ended. Nothing is sent with
//! it. The answer also says what time it is, which the trial trusts more than the PC's clock.

use lockin_licence::key::{self, Key, Problem};
use lockin_licence::{date, trial};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::Manager;

const ENDED_URL: &str = "https://raw.githubusercontent.com/Aztr1xX/lock-in/main/licences/ended.txt";
const SOLD: bool = cfg!(sold);
/// A round that began in time is never cut off, so what Rust refuses starts a day after what the page does.
const SPARE: i64 = trial::DAY;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Shop {
    trial_days: i64,
    buy_url: String,
    privacy_url: String,
    terms_url: String,
    help_url: String,
}
static SHOP: LazyLock<Shop> = LazyLock::new(|| serde_json::from_str(include_str!("../../shop.json")).expect("shop.json"));

#[derive(Serialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
enum State {
    /// Not a version for sale.
    Own,
    Licensed,
    Trial,
    Ended,
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    state: State,
    /// Seconds left of the trial.
    left: i64,
    /// Seconds since it ended.
    #[serde(skip)]
    over: i64,
    /// When the trial began (ms), once that is certain. The save remembers it too.
    began: Option<i64>,
    /// The number of the key that was put in.
    key: Option<String>,
    given: bool,
    /// That key's licence has ended (refunded).
    stopped: bool,
    /// The real time has been known since the app opened.
    checked: bool,
}

/// One look at a time: the page, a round and the Guard can all ask at once.
static BUSY: Mutex<()> = Mutex::new(());
static CHECKED: AtomicBool = AtomicBool::new(false);

fn folder(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("licence"))
}

fn clock() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64)
}

fn public() -> Option<[u8; 32]> {
    key::public(include_str!("../../licence/public.key"))
}

fn text(p: PathBuf) -> String {
    std::fs::read_to_string(p).unwrap_or_default()
}

fn look(folder: &std::path::Path, sold: bool, public: Option<[u8; 32]>, real: Option<i64>, saved: Option<i64>) -> Status {
    let _one = BUSY.lock().unwrap_or_else(|e| e.into_inner());
    if real.is_some() {
        CHECKED.store(true, Ordering::Relaxed);
    }
    let mine: Option<Key> = key::find(&text(folder.join("key.txt")), public.as_ref()).ok();
    let stopped = mine.as_ref().is_some_and(|k| key::ended(&text(folder.join("ended.txt")), &k.id));
    let mut s = Status { state: State::Own, left: 0, over: 0, began: None, key: mine.as_ref().map(|k| k.id.clone()), given: mine.as_ref().is_some_and(|k| k.given), stopped, checked: CHECKED.load(Ordering::Relaxed) };
    if mine.is_some() && !stopped {
        s.state = State::Licensed;
    } else if sold {
        let (n, now) = trial::Trial::new(trial::places(folder), &trial::machine()).look(clock(), real, saved);
        let left = n.start + SHOP.trial_days * trial::DAY - now;
        (s.left, s.over) = (left.max(0), (-left).max(0));
        s.state = if s.left > 0 { State::Trial } else { State::Ended };
        s.began = (n.began == trial::Began::Checked).then_some(n.start * 1000);
    }
    s
}

/// May blocking and the camera go on for a round? The page has already said no to a new one.
pub fn allowed(app: &tauri::AppHandle) -> bool {
    if !SOLD {
        return true;
    }
    let Ok(f) = folder(app) else { return true };
    let s = look(&f, SOLD, public(), None, None);
    s.state != State::Ended || s.over < SPARE
}

/// Where this copy stands. With `online`, asks for the list of ended licences (and so the time) first.
/// `saved` is the start of the trial your garden remembers, in ms.
#[tauri::command]
pub async fn licence_status(app: tauri::AppHandle, saved: Option<f64>, online: bool) -> Result<Status, String> {
    let f = folder(&app)?;
    // the maker's own copy without a key has nothing to ask about
    let real = if online && (SOLD || f.join("key.txt").exists()) { ask(&f).await } else { None };
    let saved = saved.map(|ms| (ms / 1000.0) as i64);
    tauri::async_runtime::spawn_blocking(move || look(&f, SOLD, public(), real, saved)).await.map_err(|e| e.to_string())
}

/// Puts a key in. The error is a word the page knows (see key::Problem), or "ended".
#[tauri::command]
pub async fn licence_use(app: tauri::AppHandle, text: String) -> Result<Status, String> {
    let f = folder(&app)?;
    let public = public();
    let k = key::find(&text, public.as_ref()).map_err(|p: Problem| p.name().to_string())?;
    // a key that has ended is told so now, if there's internet, instead of in an hour's time
    let real = ask(&f).await;
    tauri::async_runtime::spawn_blocking(move || {
        if key::ended(&self::text(f.join("ended.txt")), &k.id) {
            return Err("ended".to_string());
        }
        std::fs::create_dir_all(&f).and_then(|_| std::fs::write(f.join("key.txt"), &k.text)).map_err(|e| format!("The key couldn't be saved. {e}"))?;
        Ok(look(&f, SOLD, public, real, None))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Fetches the list of ended licences and keeps it for when there's no internet. The time in the answer,
/// if there was one.
async fn ask(folder: &std::path::Path) -> Option<i64> {
    let c = reqwest::Client::builder().timeout(Duration::from_secs(10)).https_only(true).build().ok()?;
    let mut r = c.get(ENDED_URL).send().await.ok()?;
    let time = date::parse(r.headers().get("date")?.to_str().ok()?)?;
    if r.status().is_success() {
        let mut body = vec![];
        while let Ok(Some(part)) = r.chunk().await {
            body.extend_from_slice(&part);
            if body.len() > 1024 * 1024 {
                return Some(time);
            }
        }
        if body.starts_with(b"#") {
            let _ = std::fs::create_dir_all(folder).and_then(|_| std::fs::write(folder.join("ended.txt"), body));
        }
    }
    Some(time)
}

/// Opens one of the shop's own pages in the browser. The page can only name it, never give an address.
#[tauri::command]
pub fn open_page(which: String) -> Result<(), String> {
    let url = match which.as_str() {
        "buy" => &SHOP.buy_url,
        "privacy" => &SHOP.privacy_url,
        "terms" => &SHOP.terms_url,
        "help" => &SHOP.help_url,
        _ => return Err("unknown page".into()),
    };
    if !url.starts_with("https://") {
        return Err("That page isn't online yet.".into());
    }
    browse(url)
}

#[cfg(windows)]
fn browse(url: &str) -> Result<(), String> {
    use windows::core::{w, HSTRING};
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    // SAFETY: plain strings that outlive the call.
    let r = unsafe { ShellExecuteW(None, w!("open"), &HSTRING::from(url), None, None, SW_SHOWNORMAL) };
    // more than 32 means it worked (that is how Windows says it)
    if r.0 as usize > 32 { Ok(()) } else { Err("Your browser didn't open.".into()) }
}

#[cfg(not(windows))]
fn browse(_url: &str) -> Result<(), String> {
    Err("Pages only open on Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fresh(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("shrub-licence-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }
    fn sample() -> (Option<[u8; 32]>, String, String) {
        let file = include_str!("../../licence/tests/keys.txt");
        let k: Vec<&str> = file.lines().find_map(|l| l.strip_prefix("key bought ")).unwrap().split(' ').collect();
        (key::public(file.lines().find_map(|l| l.strip_prefix("public ")).unwrap()), k[0].into(), k[1].into())
    }

    #[test]
    fn the_makers_own_copy_is_never_on_a_trial() {
        let d = fresh("own");
        assert_eq!(look(&d, false, None, None, None).state, State::Own);
        assert!(!d.join("trial.txt").exists());
    }

    #[test]
    fn a_trial_ends_a_key_opens_it_and_a_refund_closes_it() {
        let d = fresh("sold");
        let (public, id, text) = sample();
        let now = clock().max(trial::FLOOR);
        let s = look(&d, true, public, Some(now), None);
        assert_eq!((s.state, s.left, s.began), (State::Trial, SHOP.trial_days * trial::DAY, Some(now * 1000)));
        let late = now + SHOP.trial_days * trial::DAY;
        assert_eq!(look(&d, true, public, Some(late - 60), None).state, State::Trial);
        assert_eq!(look(&d, true, public, Some(late), None).state, State::Ended);
        std::fs::write(d.join("key.txt"), &text).unwrap();
        let s = look(&d, true, public, None, None);
        assert_eq!((s.state, s.key.as_deref()), (State::Licensed, Some(id.as_str())));
        std::fs::write(d.join("ended.txt"), format!("# list\n{id}\n")).unwrap();
        let s = look(&d, true, public, None, None);
        assert_eq!((s.state, s.stopped), (State::Ended, true));
        // a key for another seller's app is no key
        std::fs::write(d.join("ended.txt"), "#").unwrap();
        assert_eq!(look(&d, true, Some([7; 32]), None, None).state, State::Ended);
    }

    #[test]
    fn the_shop_is_filled_in_properly_or_not_at_all() {
        assert!((1..=60).contains(&SHOP.trial_days));
        for u in [&SHOP.buy_url, &SHOP.privacy_url, &SHOP.terms_url, &SHOP.help_url] {
            assert!(u.is_empty() || u.starts_with("https://"));
        }
        assert!(open_page("other".into()).is_err());
    }
}
