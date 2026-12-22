//! The saved game on disk. Everything lives in one folder:
//!
//!   garden.json          the save, sealed (see seal.rs)
//!   garden.bak           the save before the last write
//!   backups/garden-N     the save as each day of use began, the newest KEEP_DAYS of them
//!   replaced-T.json      the save a restore replaced
//!   save.json, save.bak  the save from 0.4.19 and earlier. Only ever read, so an old copy of the
//!                        app that is opened by accident still finds its own file
//!   save.v1.json         an untouched copy of it, made before anything new is written
//!   aside-T/             saves that couldn't be opened, moved here when the person moves on
//!
//! Two rules: a file that can't be opened is never written over or deleted, and it is never
//! mistaken for "no save yet".

pub mod backup;
pub mod seal;

use seal::{KeyError, Sealer, KEY_FILE};
use serde::Serialize;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const MAX: usize = 32 * 1024 * 1024;
const KEEP_DAYS: usize = 10;
const KEEP_REPLACED: usize = 3;
const MAIN: &str = "garden.json";
const LAST: &str = "garden.bak";
const OLD: &str = "save.json";
const OLD_LAST: &str = "save.bak";
const ORIGINAL: &str = "save.v1.json";
const DAILY: &str = "backups";

#[derive(Serialize, Debug, PartialEq)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum Read {
    None,
    Ok { data: String },
    Broken { why: Why },
}
#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Why {
    Damaged,
    Locked,
    Key,
    Missing,
}
#[derive(Serialize, Debug, Clone)]
pub struct Copy {
    pub id: String,
    pub at: u64, // ms
    pub kind: &'static str,
}

enum File {
    Missing,
    Locked,
    Bad,
    Good(String),
}

fn secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// A file's bytes, or None if there isn't one. Another program (antivirus, a backup tool) can hold a
/// file for a moment, so a refusal is tried again before it counts.
pub(crate) fn read_file(p: &Path) -> Result<Option<Vec<u8>>, String> {
    let mut last = String::new();
    for i in 0..5 {
        if i > 0 {
            std::thread::sleep(Duration::from_millis(120));
        }
        match std::fs::read(p) {
            Ok(b) => return Ok(Some(b)),
            Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
            Err(e) => last = e.to_string(),
        }
    }
    Err(last)
}

/// Writes to a temporary file, makes sure it is really on the disk, then swaps it in, so losing
/// power halfway leaves the old file whole.
pub(crate) fn write_safely(p: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut name = p.file_name().unwrap_or_default().to_os_string();
    name.push(".tmp");
    let tmp = p.with_file_name(name);
    let mut f = std::fs::File::create(&tmp).map_err(|e| e.to_string())?;
    f.write_all(bytes).and_then(|_| f.sync_all()).map_err(|e| e.to_string())?;
    drop(f);
    std::fs::rename(&tmp, p).map_err(|e| e.to_string())
}

fn copy_safely(from: &Path, to: &Path) -> Result<(), String> {
    let bytes = read_file(from)?.ok_or("the file is gone")?;
    let at = modified(from);
    write_safely(to, &bytes)?;
    // a copy keeps the time of the save in it
    if let Ok(f) = std::fs::File::options().write(true).open(to) {
        let _ = f.set_modified(UNIX_EPOCH + Duration::from_millis(at));
    }
    Ok(())
}

fn modified(p: &Path) -> u64 {
    std::fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn names(dir: &Path, prefix: &str) -> Vec<String> {
    let mut v: Vec<String> = std::fs::read_dir(dir)
        .map(|d| d.flatten().filter_map(|e| e.file_name().into_string().ok()).collect())
        .unwrap_or_default();
    v.retain(|n| n.starts_with(prefix) && !n.ends_with(".tmp"));
    v.sort();
    v
}

fn is_save(text: &str) -> bool {
    text.len() <= MAX && serde_json::from_str::<serde_json::Value>(text).map(|v| v.is_object()).unwrap_or(false)
}

pub struct Saves {
    dir: PathBuf,
}

impl Saves {
    pub fn new(dir: PathBuf) -> Result<Saves, String> {
        std::fs::create_dir_all(dir.join(DAILY)).map_err(|e| e.to_string())?;
        Ok(Saves { dir })
    }

    fn at(&self, name: &str) -> PathBuf {
        self.dir.join(name)
    }

    fn open(&self, name: &str, seal: &Sealer) -> File {
        match read_file(&self.at(name)) {
            Ok(None) => File::Missing,
            Err(_) => File::Locked,
            Ok(Some(b)) => match std::str::from_utf8(&b).ok().and_then(|t| seal.open(t)) {
                Some(body) if is_save(body) => File::Good(body.to_string()),
                _ => File::Bad,
            },
        }
    }

    /// Whether anything here was ever a save, openable or not.
    fn any(&self) -> bool {
        [MAIN, LAST, OLD, OLD_LAST, ORIGINAL].iter().any(|n| self.at(n).exists())
            || !names(&self.at(DAILY), "garden-").is_empty()
            || !names(&self.dir, "replaced-").is_empty()
            // set aside by 0.4.19 and earlier
            || names(&self.dir, "save.").iter().any(|n| n.contains(".rejected-"))
    }

    /// The saved game, or why it can't be opened. Changes nothing on disk.
    pub fn read(&self) -> Read {
        if !self.any() {
            return Read::None;
        }
        let broken = |why| Read::Broken { why };
        let seal = match Sealer::load(&self.dir) {
            Ok(s) => s,
            Err(KeyError::Locked) => return broken(Why::Locked),
            Err(_) => return broken(Why::Key),
        };
        let newer = self.at(LAST).exists() || !names(&self.at(DAILY), "garden-").is_empty();
        match self.open(MAIN, &seal) {
            File::Good(data) => Read::Ok { data },
            File::Bad => broken(Why::Damaged),
            File::Locked => broken(Why::Locked),
            File::Missing if newer => broken(Why::Missing),
            File::Missing => match self.open(OLD, &seal) {
                File::Good(data) => Read::Ok { data },
                File::Bad => broken(Why::Damaged),
                File::Locked => broken(Why::Locked),
                File::Missing => broken(Why::Missing),
            },
        }
    }

    pub fn write(&self, data: &str) -> Result<(), String> {
        if !is_save(data) {
            return Err("not a save".into());
        }
        let seal = match Sealer::load(&self.dir) {
            Ok(s) => s,
            Err(KeyError::Missing) if !self.any() => Sealer::create(&self.dir)?,
            Err(KeyError::Locked) => return Err("Windows wouldn't let the app read its save key.".into()),
            Err(_) => return Err("the save key can't be used".into()),
        };
        match self.open(MAIN, &seal) {
            File::Good(_) => {
                let _ = copy_safely(&self.at(MAIN), &self.at(LAST));
                self.daily();
            }
            File::Bad => std::fs::rename(self.at(MAIN), self.at(&format!("{MAIN}.damaged-{}", secs()))).map_err(|e| e.to_string())?,
            File::Locked => return Err("Windows wouldn't let the app read the save.".into()),
            File::Missing => {}
        }
        if self.at(OLD).exists() && !self.at(ORIGINAL).exists() {
            copy_safely(&self.at(OLD), &self.at(ORIGINAL))?;
        }
        write_safely(&self.at(MAIN), seal.seal(data).as_bytes())
    }

    /// Once a day, before the day's first change: a copy of the save as it was.
    fn daily(&self) {
        let dir = self.at(DAILY);
        let today = dir.join(format!("garden-{:06}.json", secs() / 86_400));
        if today.exists() || copy_safely(&self.at(MAIN), &today).is_err() {
            return;
        }
        prune(&dir, "garden-", KEEP_DAYS);
    }

    fn sealer(&self) -> Result<Sealer, String> {
        Sealer::load(&self.dir).map_err(|_| "the save key can't be used".to_string())
    }

    /// Every copy that opens, newest first.
    pub fn copies(&self) -> Vec<Copy> {
        let Ok(seal) = self.sealer() else { return vec![] };
        let mut ids: Vec<(String, &'static str)> = vec![(LAST.into(), "last")];
        ids.extend(names(&self.at(DAILY), "garden-").into_iter().map(|n| (format!("{DAILY}/{n}"), "daily")));
        ids.extend(names(&self.dir, "replaced-").into_iter().map(|n| (n, "replaced")));
        // the old save, its untouched copy and its own backup: one of them is enough
        if let Some(n) = [OLD, ORIGINAL, OLD_LAST].into_iter().find(|n| matches!(self.open(n, &seal), File::Good(_))) {
            ids.push((n.into(), "original"));
        }
        let mut v: Vec<Copy> = ids
            .into_iter()
            .filter(|(id, _)| matches!(self.open(id, &seal), File::Good(_)))
            .map(|(id, kind)| Copy { at: modified(&self.at(&id)), id, kind })
            .collect();
        v.sort_by(|a, b| b.at.cmp(&a.at));
        v
    }

    pub fn copy(&self, id: &str) -> Result<String, String> {
        let seal = self.sealer()?;
        // only names from the list, so the page can't ask for any other file
        if !self.copies().iter().any(|c| c.id == id) {
            return Err("There's no such copy.".into());
        }
        match self.open(id, &seal) {
            File::Good(s) => Ok(s),
            _ => Err("That copy can't be opened.".into()),
        }
    }

    /// The save as it is on disk, for a backup file.
    pub fn current(&self) -> Result<String, String> {
        match self.open(MAIN, &self.sealer()?) {
            File::Good(s) => Ok(s),
            _ => Err("There's no saved garden to back up yet.".into()),
        }
    }

    /// Keeps the save as it is now, before a restore replaces it.
    pub fn keep(&self) -> Result<(), String> {
        copy_safely(&self.at(MAIN), &self.at(&format!("replaced-{:012}.json", secs())))?;
        prune(&self.dir, "replaced-", KEEP_REPLACED);
        Ok(())
    }

    /// Moves a save that can't be opened out of the way. If the key is the trouble, everything it
    /// sealed goes along with it, so it all still opens if the key ever works again.
    pub fn set_aside(&self) -> Result<(), String> {
        let mut list = vec![MAIN.to_string()];
        match Sealer::load(&self.dir) {
            Err(KeyError::Locked) => return Err("Windows wouldn't let the app read its save key. Try again in a moment.".into()),
            Err(_) => {
                list.extend([LAST, OLD, OLD_LAST, ORIGINAL, DAILY].map(String::from));
                list.extend(names(&self.dir, "replaced-"));
                list.extend(names(&self.dir, "save.").into_iter().filter(|n| n.contains(".rejected-")));
                list.push(KEY_FILE.into()); // last, so stopping halfway never leaves saves with a new key
            }
            Ok(seal) => {
                if matches!(self.open(OLD, &seal), File::Bad) {
                    list.push(OLD.into());
                }
            }
        }
        let to = self.at(&format!("aside-{}", secs()));
        for n in list.iter().filter(|n| self.at(n).exists()) {
            std::fs::create_dir_all(&to).map_err(|e| e.to_string())?;
            std::fs::rename(self.at(n), to.join(n)).map_err(|e| e.to_string())?;
        }
        std::fs::create_dir_all(self.at(DAILY)).map_err(|e| e.to_string())
    }
}

fn prune(dir: &Path, prefix: &str, keep: usize) {
    let all = names(dir, prefix);
    for n in all.iter().take(all.len().saturating_sub(keep)) {
        let _ = std::fs::remove_file(dir.join(n));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    fn fresh() -> Saves {
        static N: AtomicU32 = AtomicU32::new(0);
        let d = std::env::temp_dir().join(format!("shrub-saves-{}-{}", std::process::id(), N.fetch_add(1, Ordering::Relaxed)));
        let _ = std::fs::remove_dir_all(&d);
        Saves::new(d).unwrap()
    }
    fn ok(s: &str) -> Read {
        Read::Ok { data: s.into() }
    }
    fn broken(why: Why) -> Read {
        Read::Broken { why }
    }
    const V1: &str = r#"{"v":1}"#;

    /// A folder as 0.4.19 left it.
    fn old_app() -> Saves {
        let s = fresh();
        let seal = Sealer::create(&s.dir).unwrap();
        std::fs::write(s.at(OLD), seal.seal(V1)).unwrap();
        s
    }

    #[test]
    fn first_run_then_writes() {
        let s = fresh();
        assert_eq!(s.read(), Read::None);
        s.write(r#"{"n":1}"#).unwrap();
        s.write(r#"{"n":2}"#).unwrap();
        assert_eq!(s.read(), ok(r#"{"n":2}"#));
        assert_eq!(s.copy(LAST).unwrap(), r#"{"n":1}"#);
        assert!(s.write("nonsense").is_err());
        assert_eq!(names(&s.at(DAILY), "garden-").len(), 1);
    }

    #[test]
    fn the_old_save_is_never_touched() {
        let s = old_app();
        let before = std::fs::read(s.at(OLD)).unwrap();
        assert_eq!(s.read(), ok(V1));
        for n in 0..3 {
            s.write(&format!(r#"{{"v":2,"n":{n}}}"#)).unwrap();
        }
        assert_eq!(s.read(), ok(r#"{"v":2,"n":2}"#));
        assert_eq!(std::fs::read(s.at(OLD)).unwrap(), before);
        assert_eq!(std::fs::read(s.at(ORIGINAL)).unwrap(), before);
        let c = s.copies().into_iter().find(|c| c.kind == "original").unwrap();
        assert_eq!(s.copy(&c.id).unwrap(), V1);
    }

    #[test]
    fn damage_is_reported_and_kept() {
        let s = fresh();
        s.write(r#"{"n":1}"#).unwrap();
        s.write(r#"{"n":2}"#).unwrap();
        std::fs::write(s.at(MAIN), "half a fi").unwrap();
        assert_eq!(s.read(), broken(Why::Damaged));
        assert_eq!(s.read(), broken(Why::Damaged)); // still there the next time the app opens
        let good = s.copies();
        assert_eq!(s.copy(&good[0].id).unwrap(), r#"{"n":1}"#);
        s.set_aside().unwrap();
        s.write(&s.copy(LAST).unwrap()).unwrap();
        assert_eq!(s.read(), ok(r#"{"n":1}"#));
        let aside = names(&s.dir, "aside-");
        assert_eq!(std::fs::read(s.at(&aside[0]).join(MAIN)).unwrap(), b"half a fi");
        // damaged while the app is open: the next write keeps it too
        std::fs::write(s.at(MAIN), "again").unwrap();
        s.write(r#"{"n":3}"#).unwrap();
        assert_eq!(names(&s.dir, "garden.json.damaged-").len(), 1);
    }

    #[test]
    fn a_missing_save_with_backups_is_not_a_first_run() {
        let s = fresh();
        s.write(r#"{"n":1}"#).unwrap();
        s.write(r#"{"n":2}"#).unwrap();
        std::fs::remove_file(s.at(MAIN)).unwrap();
        assert_eq!(s.read(), broken(Why::Missing));
        let s = old_app();
        std::fs::rename(s.at(OLD), s.at("save.json.rejected-12")).unwrap();
        assert_eq!(s.read(), broken(Why::Missing));
    }

    #[test]
    fn a_lost_key_never_leads_to_an_empty_garden() {
        let s = old_app();
        std::fs::write(s.at(KEY_FILE), "??").unwrap();
        assert_eq!(s.read(), broken(Why::Key));
        assert!(s.write("{}").is_err());
        std::fs::remove_file(s.at(KEY_FILE)).unwrap();
        assert_eq!(s.read(), broken(Why::Key));
        assert!(s.write("{}").is_err());
        assert!(s.at(OLD).exists());
        s.set_aside().unwrap();
        assert_eq!(s.read(), Read::None);
        s.write("{}").unwrap();
        assert_eq!(s.read(), ok("{}"));
        assert!(s.at(&names(&s.dir, "aside-")[0]).join(OLD).exists());
    }

    #[test]
    fn copies_are_kept_a_while_and_only_they_can_be_read() {
        let s = fresh();
        s.write("{}").unwrap();
        for d in 0..30 {
            std::fs::copy(s.at(MAIN), s.at(DAILY).join(format!("garden-{d:06}.json"))).unwrap();
        }
        s.write("{}").unwrap();
        assert_eq!(names(&s.at(DAILY), "garden-").len(), KEEP_DAYS);
        s.keep().unwrap();
        assert!(s.copies().iter().any(|c| c.kind == "replaced"));
        assert!(s.copy("../secret.json").is_err());
        assert!(s.copy(KEY_FILE).is_err());
        assert_eq!(serde_json::to_string(&s.read()).unwrap(), r#"{"state":"ok","data":"{}"}"#);
        assert_eq!(serde_json::to_string(&broken(Why::Key)).unwrap(), r#"{"state":"broken","why":"key"}"#);
    }
}
