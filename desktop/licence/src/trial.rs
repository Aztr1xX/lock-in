//! When the free trial began, and how much of it is left.
//!
//! There's no account, so this PC remembers it, in a few places at once: whichever copy is left counts, and
//! the missing ones are put back. Each is signed for this PC, so one can't be edited or brought along from
//! another PC. Uninstalling leaves the ones outside the app's own folder, which is what stops the trial from
//! starting over (the privacy page has to say so).
//!
//! The PC's clock isn't trusted by itself. It can be turned back, or be wrong by years with a flat battery:
//!   - turning it back gains nothing: the trial's own clock carries on from where it was;
//!   - whenever the real time is known (from the web, see src-tauri/src/licence.rs) that is used instead;
//!   - a trial that began under a wrong clock is moved to the right date the first time the real one is known.
//!
//! Someone who can take the app apart can get round this, as with any app that works offline. It is meant
//! to make another free week more trouble than it's worth.

use ring::hmac;
use std::path::{Path, PathBuf};

const HEAD: &str = "SHRUB-TRIAL-1";
const ABOUT: &str = "Study Shrub keeps this note so that its free trial starts once on this PC. It says nothing about you.";
const PEPPER: &[u8] = b"Study Shrub trial 1: one week each, and thank you for trying it";
pub const DAY: i64 = 86_400;
/// 25 December 2026, when the trial was built. Any date before it is a wrong clock.
pub const FLOOR: i64 = 1_798_156_800;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Note {
    /// When the trial began (seconds since 1970, as is all time here).
    pub start: i64,
    /// The latest time this trial has seen.
    seen: i64,
    /// What to add to the PC's clock to get the trial's own.
    shift: i64,
    /// How far `start` can be trusted.
    pub began: Began,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Began {
    /// Checked against the real time.
    Checked = 1,
    /// What the PC's clock said.
    Guess = 0,
    /// The clock was plainly wrong (before FLOOR), so the week begins once it isn't.
    Wrong = 2,
}

/// Somewhere a note can be kept.
pub trait Place: Send + Sync {
    fn read(&self) -> Option<String>;
    /// Not every place can always be written, so a failure is not a problem.
    fn write(&self, text: &str);
}

pub struct Trial {
    places: Vec<Box<dyn Place>>,
    key: hmac::Key,
}

impl Trial {
    /// `machine` is something that is the same on this PC for good and different on every other.
    pub fn new(places: Vec<Box<dyn Place>>, machine: &str) -> Trial {
        Trial { places, key: hmac::Key::new(hmac::HMAC_SHA256, &[PEPPER, machine.as_bytes()].concat()) }
    }

    fn seal(&self, n: &Note) -> String {
        let body = format!("{} {} {} {}", n.start, n.seen, n.shift, n.began as u8);
        let tag: String = hmac::sign(&self.key, body.as_bytes()).as_ref().iter().map(|b| format!("{b:02x}")).collect();
        format!("{ABOUT}\n{HEAD} {body} {tag}\n")
    }

    fn open(&self, text: &str) -> Option<Note> {
        let line = text.lines().find_map(|l| l.trim().strip_prefix(HEAD))?.trim();
        let (body, tag) = line.rsplit_once(' ')?;
        let tag: Vec<u8> = (0..32).map(|i| tag.get(i * 2..i * 2 + 2).and_then(|x| u8::from_str_radix(x, 16).ok())).collect::<Option<_>>()?;
        hmac::verify(&self.key, body.as_bytes(), &tag).ok()?;
        let v: Vec<i64> = body.split(' ').map(|x| x.parse().ok()).collect::<Option<_>>()?;
        let [start, seen, shift, began] = v[..] else { return None };
        let began = match began {
            0 => Began::Guess,
            1 => Began::Checked,
            _ => Began::Wrong,
        };
        Some(Note { start, seen, shift, began })
    }

    /// The trial as it stands, and its own time. The first look begins it. `clock` is the PC's clock, `real` the
    /// real time if it is known, and `saved` the start your garden's save remembers (so a trial isn't begun
    /// again by moving the garden to a fresh Windows account).
    pub fn look(&self, clock: i64, real: Option<i64>, saved: Option<i64>) -> (Note, i64) {
        let texts: Vec<Option<String>> = self.places.iter().map(|p| p.read()).collect();
        let notes: Vec<Note> = texts.iter().flatten().filter_map(|t| self.open(t)).collect();
        // the earliest start counts, and one checked against the real time before one that wasn't
        let trust = |n: &Note| [Began::Checked, Began::Guess, Began::Wrong].iter().position(|b| *b == n.began);
        let first = notes.iter().min_by_key(|n| (trust(n), n.start));
        let last = notes.iter().max_by_key(|n| n.seen);
        let clock = clock.clamp(0, 1 << 40);
        let begin = |began| Note { start: clock.max(FLOOR), seen: clock.max(FLOOR), shift: 0, began };
        let mut n = match (first, last) {
            (Some(f), Some(l)) => Note { start: f.start, began: f.began, ..*l },
            _ => begin(if clock < FLOOR { Began::Wrong } else { Began::Guess }),
        };
        if n.began == Began::Wrong && clock >= FLOOR {
            n = begin(Began::Guess);
        }

        // the trial's own clock never goes back
        let mut now = clock + n.shift;
        if now < n.seen {
            n.shift = n.seen - clock;
            now = n.seen;
        }
        if let Some(real) = real.filter(|r| (FLOOR..1 << 40).contains(r)) {
            match n.began {
                Began::Checked => {}
                Began::Guess => n.start += real - now, // as long ago as it was, on the right date
                Began::Wrong => n.start = real,
            }
            n.began = Began::Checked;
            n.shift = real - clock;
            now = real;
        }
        if let Some(s) = saved.filter(|s| *s >= FLOOR && *s <= now) {
            n.start = n.start.min(s);
        }
        n.start = n.start.clamp(FLOOR, now.max(FLOOR));
        n.seen = now;

        let text = self.seal(&n);
        for (p, was) in self.places.iter().zip(&texts) {
            if was.as_deref() != Some(text.as_str()) {
                p.write(&text);
            }
        }
        (n, now)
    }
}

/// A note in a file.
pub struct File(pub PathBuf);
impl Place for File {
    fn read(&self) -> Option<String> {
        std::fs::read(&self.0).ok().filter(|b| b.len() < 4096).and_then(|b| String::from_utf8(b).ok())
    }
    fn write(&self, text: &str) {
        if let Some(d) = self.0.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        let _ = std::fs::write(&self.0, text);
    }
}

/// Where the notes go on this PC: the app's own folder, one shared by every Windows account, and the registry.
pub fn places(own: &Path) -> Vec<Box<dyn Place>> {
    #[allow(unused_mut)]
    let mut v: Vec<Box<dyn Place>> = vec![Box::new(File(own.join("trial.txt")))];
    #[cfg(windows)]
    {
        if let Some(shared) = std::env::var_os("ProgramData") {
            v.push(Box::new(File(PathBuf::from(shared).join("Study Shrub").join("trial.txt"))));
        }
        v.push(Box::new(registry::Value { key: "Software\\Study Shrub", name: "Trial" }));
    }
    v
}

/// Something that stays the same on this PC.
pub fn machine() -> String {
    #[cfg(windows)]
    if let Some(id) = registry::machine() {
        return id;
    }
    "this pc".into()
}

#[cfg(windows)]
pub mod registry {
    use windows::core::HSTRING;
    use windows::Win32::System::Registry::{
        RegGetValueW, RegSetKeyValueW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, REG_ROUTINE_FLAGS, REG_SZ, RRF_RT_REG_SZ, RRF_SUBKEY_WOW6464KEY,
    };

    fn get(root: HKEY, key: &str, name: &str, flags: REG_ROUTINE_FLAGS) -> Option<String> {
        let mut buf = [0u16; 1024];
        let mut size = std::mem::size_of_val(&buf) as u32;
        // SAFETY: `size` is the buffer's own size in bytes, and Windows writes no more than that.
        unsafe { RegGetValueW(root, &HSTRING::from(key), &HSTRING::from(name), RRF_RT_REG_SZ | flags, None, Some(buf.as_mut_ptr().cast()), Some(&mut size)) }.ok().ok()?;
        let len = (size as usize / 2).min(buf.len());
        Some(String::from_utf16_lossy(&buf[..len]).trim_end_matches('\0').to_string())
    }

    pub fn machine() -> Option<String> {
        get(HKEY_LOCAL_MACHINE, "SOFTWARE\\Microsoft\\Cryptography", "MachineGuid", RRF_SUBKEY_WOW6464KEY).filter(|s| !s.is_empty())
    }

    /// A note in the registry, for this Windows account.
    pub struct Value {
        pub key: &'static str,
        pub name: &'static str,
    }
    impl super::Place for Value {
        fn read(&self) -> Option<String> {
            get(HKEY_CURRENT_USER, self.key, self.name, REG_ROUTINE_FLAGS(0))
        }
        fn write(&self, text: &str) {
            let wide: Vec<u16> = text.encode_utf16().chain([0]).collect();
            // SAFETY: the pointer and the size in bytes are those of `wide`, which outlives the call.
            let _ = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(self.key), &HSTRING::from(self.name), REG_SZ.0, Some(wide.as_ptr().cast()), (wide.len() * 2) as u32) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    #[derive(Clone, Default)]
    struct Mem(Arc<Mutex<Option<String>>>);
    impl Place for Mem {
        fn read(&self) -> Option<String> {
            self.0.lock().unwrap().clone()
        }
        fn write(&self, text: &str) {
            *self.0.lock().unwrap() = Some(text.into());
        }
    }
    fn pc() -> ([Mem; 3], Trial) {
        let m: [Mem; 3] = Default::default();
        let t = on(&m, "pc-1");
        (m, t)
    }
    fn on(m: &[Mem; 3], machine: &str) -> Trial {
        Trial::new(m.iter().map(|x| Box::new(x.clone()) as Box<dyn Place>).collect(), machine)
    }
    const T0: i64 = FLOOR + 100 * DAY;
    /// Whole days used so far.
    fn used((n, now): (Note, i64)) -> i64 {
        (now - n.start) / DAY
    }

    #[test]
    fn time_passes() {
        let (_, t) = pc();
        assert_eq!(used(t.look(T0, None, None)), 0);
        assert_eq!(used(t.look(T0 + 3 * DAY, None, None)), 3);
        assert_eq!(used(t.look(T0 + 9 * DAY, Some(T0 + 9 * DAY), None)), 9);
    }

    #[test]
    fn any_one_note_is_enough_and_the_others_come_back() {
        for keep in 0..3 {
            let (m, t) = pc();
            t.look(T0, Some(T0), None);
            for (i, x) in m.iter().enumerate() {
                if i != keep {
                    *x.0.lock().unwrap() = if i % 2 == 0 { None } else { Some("scribbles".into()) };
                }
            }
            assert_eq!(used(t.look(T0 + 5 * DAY, None, None)), 5);
            let all: Vec<_> = m.iter().map(|x| x.read().unwrap()).collect();
            assert!(all.iter().all(|x| *x == all[0]));
        }
    }

    #[test]
    fn notes_cannot_be_edited_or_carried_over() {
        let (m, t) = pc();
        t.look(T0, Some(T0), None);
        let was = m[0].read().unwrap();
        assert!(t.open(&was).is_some());
        assert_eq!(t.open(&was.replace(&T0.to_string(), &(T0 + DAY).to_string())), None);
        assert_eq!(on(&m, "pc-2").open(&was), None);
        for junk in ["", HEAD, "SHRUB-TRIAL-1 1 2 3 1 zz", "SHRUB-TRIAL-1 é é"] {
            assert_eq!(t.open(junk), None);
        }
    }

    #[test]
    fn turning_the_clock_back_gains_nothing() {
        let (_, t) = pc();
        t.look(T0, None, None);
        t.look(T0 + 6 * DAY, None, None);
        // back to the first day: it carries on from day 6 all the same
        assert_eq!(used(t.look(T0, None, None)), 6);
        assert_eq!(used(t.look(T0 + 2 * DAY, None, None)), 8);
        // begun far in the future, then put right: no endless first day
        let (_, t) = pc();
        t.look(T0 + 9000 * DAY, None, None);
        t.look(T0, None, None);
        assert_eq!(used(t.look(T0 + 8 * DAY, None, None)), 8);
    }

    #[test]
    fn an_honest_wrong_clock_costs_nothing_once_the_real_time_is_known() {
        // a flat battery: the PC thinks it is 2001 on the first two days
        let (_, t) = pc();
        t.look(1_000_000_000, None, None);
        assert_eq!(used(t.look(1_000_000_000 + DAY, None, None)), 1);
        assert_eq!(used(t.look(1_000_000_000 + DAY, Some(T0), None)), 0);
        assert_eq!(used(t.look(T0 + 4 * DAY, Some(T0 + 4 * DAY), None)), 4);
        // the same, but Windows put the clock right before the app got online
        let (_, t) = pc();
        t.look(1_000_000_000, None, None);
        assert_eq!(used(t.look(T0, None, None)), 0);
        assert_eq!(used(t.look(T0 + DAY, Some(T0 + DAY), None)), 1);
        // a clock that was years ahead for a moment
        let (_, t) = pc();
        t.look(T0, Some(T0), None);
        assert!(used(t.look(T0 + 5000 * DAY, None, None)) > 7);
        assert_eq!(used(t.look(T0 + 2 * DAY, Some(T0 + 2 * DAY), None)), 2);
        assert_eq!(used(t.look(T0 + 3 * DAY, None, None)), 3);
    }

    #[test]
    fn the_real_time_wins_over_a_frozen_clock() {
        let (_, t) = pc();
        t.look(T0, Some(T0), None);
        for _ in 0..5 {
            t.look(T0, None, None);
        }
        assert_eq!(used(t.look(T0, Some(T0 + 20 * DAY), None)), 20);
        assert_eq!(used(t.look(T0, None, None)), 20);
    }

    #[test]
    fn the_garden_remembers_too() {
        let (_, t) = pc(); // a fresh PC or account, with a garden brought over
        assert_eq!(used(t.look(T0 + 6 * DAY, Some(T0 + 6 * DAY), Some(T0))), 6);
        assert_eq!(used(t.look(T0 + 7 * DAY, None, None)), 7);
        // a start that can't be right is left out
        assert_eq!(used(pc().1.look(T0, None, Some(5))), 0);
        assert_eq!(used(pc().1.look(T0, None, Some(T0 + DAY))), 0);
    }

    #[test]
    fn odd_numbers_do_not_break_it() {
        for c in [i64::MIN, -1, 0, i64::MAX] {
            let (_, t) = pc();
            t.look(c, None, None);
            t.look(T0, None, Some(i64::MAX));
            assert_eq!(used(t.look(T0, Some(T0), None)), 0, "{c}");
        }
    }

    #[test]
    fn notes_in_files() {
        let d = std::env::temp_dir().join(format!("shrub-trial-{}", std::process::id()));
        let f = File(d.join("deep").join("trial.txt"));
        assert_eq!(f.read(), None);
        f.write("hello");
        assert_eq!(f.read().as_deref(), Some("hello"));
        let _ = std::fs::remove_dir_all(d);
    }

    #[cfg(windows)]
    #[test]
    fn notes_in_the_registry() {
        assert!(registry::machine().is_some_and(|m| m.len() > 30));
        let v = registry::Value { key: "Software\\Study Shrub tests", name: "Trial" };
        let t = Trial::new(vec![Box::new(registry::Value { key: v.key, name: v.name })], "pc-1");
        t.look(T0, Some(T0), None);
        assert!(v.read().unwrap().contains(HEAD));
        assert_eq!(used(t.look(T0 + 2 * DAY, None, None)), 2);
    }
}
