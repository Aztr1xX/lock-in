//! Seals your saved game, so it can't be changed by editing the file.
//!
//! Every save is written with a signature (HMAC-SHA256) made from a secret key that only this app
//! and this Windows account can read: the key is random, made the first time the app runs, and
//! stored encrypted by Windows (DPAPI), so copying it to another account or PC doesn't work. A save
//! whose signature doesn't match is never loaded, and never deleted either (see lib.rs).
//!
//! This stops hand-editing the save. It can't stop someone who reverse-engineers the app on their
//! own PC, which no offline game can; the aim is that cheating takes real effort and gets nothing
//! you couldn't get by studying.

use ring::hmac;
use ring::rand::{SecureRandom, SystemRandom};
use std::path::Path;

/// First line of every sealed file. The number changes if the format ever does.
const HEAD: &str = "LOCKIN-SAVE-1 ";
/// Mixed into the key, so the key file on its own isn't the whole secret.
const PEPPER: &[u8] = b"Lock In save seal 1: Shrubert says hi, and no peeking";

pub const KEY_FILE: &str = "seal.key";

/// Why the key couldn't be loaded.
#[derive(Debug, PartialEq)]
pub enum KeyError {
    Missing,
    /// Windows wouldn't let us read it just now.
    Locked,
    /// Damaged, or it belongs to another Windows account.
    Unusable,
}

pub struct Sealer {
    key: hmac::Key,
}

impl Sealer {
    /// Loads this account's key from `dir`. Never makes one: a new key can't open the old saves.
    pub fn load(dir: &Path) -> Result<Sealer, KeyError> {
        let bytes = match crate::read_file(&dir.join(KEY_FILE)) {
            Ok(Some(b)) => b,
            Ok(None) => return Err(KeyError::Missing),
            Err(_) => return Err(KeyError::Locked),
        };
        match dpapi::open(&bytes) {
            Ok(s) if s.len() == 32 => Ok(Sealer::from(&s)),
            _ => Err(KeyError::Unusable),
        }
    }

    /// Makes a new key, for a folder with no saves in it. Won't replace a key that is there.
    pub fn create(dir: &Path) -> Result<Sealer, String> {
        let path = dir.join(KEY_FILE);
        if path.exists() {
            return Err("there is a save key already".into());
        }
        let mut s = vec![0u8; 32];
        SystemRandom::new().fill(&mut s).map_err(|_| "no randomness")?;
        crate::write_safely(&path, &dpapi::seal(&s)?)?;
        Ok(Sealer::from(&s))
    }

    fn from(secret: &[u8]) -> Sealer {
        let mut material = PEPPER.to_vec();
        material.extend_from_slice(secret);
        Sealer { key: hmac::Key::new(hmac::HMAC_SHA256, &material) }
    }

    /// The file text for a save: the header with its signature, then the save itself.
    pub fn seal(&self, body: &str) -> String {
        let tag = hmac::sign(&self.key, body.as_bytes());
        let hex: String = tag.as_ref().iter().map(|b| format!("{b:02x}")).collect();
        format!("{HEAD}{hex}\n{body}")
    }

    /// The save inside a sealed file, or None if it was changed (or isn't one of ours).
    pub fn open<'a>(&self, text: &'a str) -> Option<&'a str> {
        let (head, body) = text.split_once('\n')?;
        let hex = head.strip_prefix(HEAD)?;
        if hex.len() != 64 {
            return None;
        }
        let tag: Vec<u8> = (0..32).map(|i| u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16)).collect::<Result<_, _>>().ok()?;
        // constant time, so timing doesn't help anyone guess a signature
        hmac::verify(&self.key, body.as_bytes(), &tag).ok()?;
        Some(body)
    }
}

#[cfg(windows)]
mod dpapi {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    fn blob(data: &[u8]) -> CRYPT_INTEGER_BLOB {
        CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 }
    }

    fn take(out: CRYPT_INTEGER_BLOB) -> Vec<u8> {
        // SAFETY: Windows filled `out` with a buffer it allocated, which we copy and free.
        unsafe {
            let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
            let _ = LocalFree(Some(HLOCAL(out.pbData as _)));
            v
        }
    }

    pub fn seal(data: &[u8]) -> Result<Vec<u8>, String> {
        let input = blob(data);
        let mut out = CRYPT_INTEGER_BLOB::default();
        // SAFETY: `input` points at `data`, which outlives the call.
        unsafe { CryptProtectData(&input, windows::core::w!("Lock In save key"), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out) }
            .map_err(|e| format!("couldn't protect the save key: {e}"))?;
        Ok(take(out))
    }

    pub fn open(data: &[u8]) -> Result<Vec<u8>, String> {
        let input = blob(data);
        let mut out = CRYPT_INTEGER_BLOB::default();
        // SAFETY: as above.
        unsafe { CryptUnprotectData(&input, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out) }
            .map_err(|_| "the save key belongs to another Windows account".to_string())?;
        Ok(take(out))
    }
}

// Development builds on other systems: no DPAPI, so the key is stored as it is.
#[cfg(not(windows))]
mod dpapi {
    pub fn seal(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }
    pub fn open(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn edits_are_caught() {
        let dir = std::env::temp_dir().join(format!("lockin-seal-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(Sealer::load(&dir).err(), Some(KeyError::Missing));
        let s = Sealer::create(&dir).unwrap();
        let text = s.seal(r#"{"rounds":[]}"#);
        assert_eq!(s.open(&text), Some(r#"{"rounds":[]}"#));
        // the same key comes back next time
        let again = Sealer::load(&dir).unwrap();
        assert_eq!(again.open(&text), Some(r#"{"rounds":[]}"#));
        // any change to the save, or a plain unsealed file, is refused
        assert_eq!(s.open(&text.replace("[]", "[1]")), None);
        assert_eq!(s.open(r#"{"rounds":[]}"#), None);
        assert_eq!(s.open(&format!("{HEAD}{}\n{{}}", "0".repeat(64))), None);
        // another key can't open it
        let other = std::env::temp_dir().join(format!("lockin-seal-test-b-{}", std::process::id()));
        std::fs::create_dir_all(&other).unwrap();
        assert_eq!(Sealer::create(&other).unwrap().open(&text), None);
        // a key is never replaced, and a damaged one is reported instead of quietly remade
        assert!(Sealer::create(&dir).is_err());
        std::fs::write(dir.join(KEY_FILE), b"??").unwrap();
        assert_eq!(Sealer::load(&dir).err(), Some(KeyError::Unusable));
        let _ = std::fs::remove_dir_all(&dir);
        let _ = std::fs::remove_dir_all(&other);
    }
}
