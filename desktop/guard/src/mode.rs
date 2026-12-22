//! Normal or strong blocking, and what each one is allowed to put on the PC.
//!
//! Normal is what new people get: the hosts file, secure DNS switched off and a firewall rule for
//! the round, and the browser add-on for YouTube (addon.rs). Strong adds the WinDivert driver
//! (divert.rs) and a certificate for each round (page.rs), and is only ever turned on by asking for it.
//!
//! The choice is a file in the Guard's data folder, which only admins can write, so changing it
//! always goes through Windows' admin prompt. The driver's files are only copied in for strong
//! mode, and only if they are byte for byte the ones we ship.

use std::path::Path;
use std::sync::OnceLock;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Mode {
    Normal,
    Strong,
}

impl Mode {
    pub fn name(self) -> &'static str {
        match self {
            Mode::Normal => "normal",
            Mode::Strong => "strong",
        }
    }

    pub fn parse(s: &str) -> Option<Mode> {
        match s.trim() {
            "normal" => Some(Mode::Normal),
            "strong" => Some(Mode::Strong),
            _ => None,
        }
    }
}

fn file() -> std::path::PathBuf {
    crate::data_dir().join("mode")
}

pub fn saved() -> Option<Mode> {
    std::fs::read_to_string(file()).ok().and_then(|t| Mode::parse(&t))
}

#[cfg_attr(not(windows), allow(dead_code))]
pub fn save(m: Mode) -> std::io::Result<()> {
    std::fs::write(file(), m.name())
}

/// The mode this Guard runs in. Read once: changing it restarts the service.
pub fn current() -> Mode {
    static M: OnceLock<Mode> = OnceLock::new();
    *M.get_or_init(|| saved().unwrap_or(Mode::Normal))
}

pub fn strong() -> bool {
    current() == Mode::Strong
}

/// Which mode an install ends up in. A Guard from before there were modes was always strong, and
/// updating it must not change what someone already has.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn choose(asked: Option<Mode>, saved: Option<Mode>, had_guard: bool) -> Mode {
    asked.or(saved).unwrap_or(if had_guard { Mode::Strong } else { Mode::Normal })
}

// ---------- the driver's files ----------

pub const DRIVER_FILES: [&str; 2] = ["WinDivert.dll", "WinDivert64.sys"];
/// What the real files hash to. The app checks its download against the same list.
const SUMS: &str = include_str!("../windivert/SHA256SUMS");

/// True if `bytes` are exactly the file we ship under this name.
pub fn genuine(name: &str, bytes: &[u8]) -> bool {
    let got: String = ring::digest::digest(&ring::digest::SHA256, bytes).as_ref().iter().map(|b| format!("{b:02x}")).collect();
    SUMS.lines().filter_map(|l| l.split_once("  ")).any(|(sum, n)| n.trim() == name && sum == got)
}

/// Reads the driver's files from the first folder that has the real ones. They are checked in
/// memory and written from memory, so swapping a file after the check does nothing.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn read_driver(folders: &[&Path]) -> Option<Vec<(&'static str, Vec<u8>)>> {
    DRIVER_FILES
        .iter()
        .map(|&f| folders.iter().find_map(|d| std::fs::read(d.join(f)).ok().filter(|b| genuine(f, b))).map(|b| (f, b)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nobody_is_moved_without_asking() {
        use Mode::*;
        assert_eq!(choose(None, None, false), Normal); // new
        assert_eq!(choose(None, None, true), Strong); // had blocking before there were modes
        assert_eq!(choose(None, Some(Normal), true), Normal);
        assert_eq!(choose(None, Some(Strong), true), Strong);
        assert_eq!(choose(Some(Strong), Some(Normal), true), Strong);
        assert_eq!(choose(Some(Normal), None, true), Normal);
    }

    #[test]
    fn only_the_real_driver_is_taken() {
        let ours = Path::new(env!("CARGO_MANIFEST_DIR")).join("windivert");
        assert_eq!(read_driver(&[&ours]).unwrap().len(), 2);
        assert!(!genuine("WinDivert64.sys", b"something else"));
        assert!(!genuine("other.sys", &std::fs::read(ours.join("WinDivert64.sys")).unwrap()));
        assert!(read_driver(&[&std::env::temp_dir()]).is_none());
    }
}
