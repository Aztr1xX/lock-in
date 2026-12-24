//! Who may tell the Guard what to do.
//!
//! The control key keeps web pages and other people's accounts out, but any program on the PC can
//! read it. So on Windows the Guard also looks at which program is asking:
//!   - Study Shrub itself, at the place it was in when blocking was set up, may do everything;
//!   - the Guard's own program, started by a browser for the add-on, may only report for the add-on;
//!   - a program running as admin may do everything, since it could stop the Guard anyway;
//!   - everything else is refused.
//!
//! The app's place is written down at install, which takes Windows' admin prompt, in a folder only
//! admins can write to. If the app moves, the Guard refuses it and the app offers to set blocking up
//! again, which writes down the new place.

use std::net::TcpStream;
use std::path::{Path, PathBuf};

#[derive(Debug, PartialEq, Clone, Copy)]
pub enum Who {
    /// The app, or an admin.
    App,
    /// The add-on's helper.
    Helper,
}

impl Who {
    pub fn may(self, cmd: &str) -> bool {
        match self {
            Who::App => true,
            Who::Helper => cmd == "addon",
        }
    }
}

/// What the app's program is called, now and in development builds.
#[cfg_attr(not(windows), allow(dead_code))]
const APP_NAMES: &[&str] = &["Study Shrub.exe", "lock-in.exe"];

fn file() -> PathBuf {
    crate::data_dir().join("app")
}

/// Writes down which program the app is: the one next to the installer that was just started. Run from
/// anywhere else (the Guard's own folder), what is already written down stays.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn remember(beside: &Path) -> std::io::Result<()> {
    match APP_NAMES.iter().map(|n| beside.join(n)).find(|p| p.is_file()) {
        Some(app) => std::fs::write(file(), app.to_string_lossy().as_bytes()),
        None => Ok(()),
    }
}

/// The same file, however its path is written (capitals, short names, links).
#[cfg_attr(not(windows), allow(dead_code))]
fn same(a: &Path, b: &Path) -> bool {
    let full = |p: &Path| std::fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf()).to_string_lossy().trim_start_matches(r"\\?\").to_lowercase();
    full(a) == full(b)
}

#[cfg_attr(not(windows), allow(dead_code))]
fn known(exe: &Path, admin: bool, guard: &Path, app: Option<&Path>) -> Option<Who> {
    if admin || app.is_some_and(|a| same(exe, a)) {
        Some(Who::App)
    } else if same(exe, guard) {
        Some(Who::Helper)
    } else {
        None
    }
}

/// Who is on the other end of this connection, if it's anyone the Guard listens to.
#[cfg(windows)]
pub fn who(s: &TcpStream) -> Option<Who> {
    let c = lockin_peer::caller(s.peer_addr().ok()?, s.local_addr().ok()?)?;
    let app = std::fs::read_to_string(file()).ok().map(|t| PathBuf::from(t.trim()));
    known(&c.exe, c.admin, &std::env::current_exe().ok()?, app.as_deref())
}

/// Off Windows the Guard only runs in tests.
#[cfg(not(windows))]
pub fn who(_: &TcpStream) -> Option<Who> {
    Some(Who::App)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_programs_we_know_are_listened_to() {
        let (guard, app) = (Path::new("/pf/Guard/guard.exe"), Path::new("/home/x/Study Shrub/Study Shrub.exe"));
        assert_eq!(known(app, false, guard, Some(app)), Some(Who::App));
        assert_eq!(known(Path::new("/HOME/x/study shrub/study shrub.exe"), false, guard, Some(app)), Some(Who::App));
        assert_eq!(known(guard, false, guard, Some(app)), Some(Who::Helper));
        assert_eq!(known(Path::new("/tmp/Study Shrub.exe"), false, guard, Some(app)), None);
        assert_eq!(known(app, false, guard, None), None); // never set up from an app
        assert_eq!(known(Path::new("/tmp/admin-tool.exe"), true, guard, Some(app)), Some(Who::App));
    }

    #[test]
    fn the_helper_can_only_speak_for_the_add_on() {
        assert!(Who::Helper.may("addon"));
        for cmd in ["status", "block", "unblock", "kill", "apps", "games", ""] {
            assert!(!Who::Helper.may(cmd), "{cmd}");
            assert!(Who::App.may(cmd));
        }
    }
}
