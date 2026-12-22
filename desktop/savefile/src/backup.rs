//! Backup files a person can keep anywhere and open on another PC. The save inside is encrypted
//! with a key made from the password they pick (PBKDF2, then AES-256-GCM), so without the password
//! it can't be read, and a file that was changed in any way doesn't open.

use ring::rand::{SecureRandom, SystemRandom};
use ring::{aead, hmac, pbkdf2};
use std::num::NonZeroU32;

const HEAD: &[u8] = b"STUDY-SHRUB-BACKUP-1\n";
/// Mixed into the password, so opening a backup outside the app takes more than the password.
const PEPPER: &[u8] = b"Study Shrub backup 1: Shrubert packed this himself";
const ROUNDS: u32 = 600_000;
const SALT: usize = 16;

pub const MIN_PASSWORD: usize = 6;

fn key(password: &str, salt: &[u8]) -> Result<aead::LessSafeKey, String> {
    let mixed = hmac::sign(&hmac::Key::new(hmac::HMAC_SHA256, PEPPER), password.as_bytes());
    let mut k = [0u8; 32];
    pbkdf2::derive(pbkdf2::PBKDF2_HMAC_SHA256, NonZeroU32::new(ROUNDS).unwrap(), salt, mixed.as_ref(), &mut k);
    Ok(aead::LessSafeKey::new(aead::UnboundKey::new(&aead::AES_256_GCM, &k).map_err(|_| "no key")?))
}

pub fn lock(save: &str, password: &str) -> Result<Vec<u8>, String> {
    if password.chars().count() < MIN_PASSWORD {
        return Err(format!("Use a password of at least {MIN_PASSWORD} characters."));
    }
    let mut salt = [0u8; SALT];
    let mut nonce = [0u8; aead::NONCE_LEN];
    let r = SystemRandom::new();
    r.fill(&mut salt).and_then(|_| r.fill(&mut nonce)).map_err(|_| "no randomness")?;
    let mut data = save.as_bytes().to_vec();
    key(password, &salt)?
        .seal_in_place_append_tag(aead::Nonce::assume_unique_for_key(nonce), aead::Aad::from(HEAD), &mut data)
        .map_err(|_| "The backup couldn't be locked.")?;
    Ok([HEAD, &salt, &nonce, &data].concat())
}

pub fn unlock(file: &[u8], password: &str) -> Result<String, String> {
    let rest = file.strip_prefix(HEAD).ok_or("That isn't a Study Shrub backup.")?;
    if rest.len() < SALT + aead::NONCE_LEN + aead::AES_256_GCM.tag_len() {
        return Err("That backup is cut short, so it can't be opened.".into());
    }
    let (salt, rest) = rest.split_at(SALT);
    let (nonce, data) = rest.split_at(aead::NONCE_LEN);
    let mut data = data.to_vec();
    let nonce = aead::Nonce::try_assume_unique_for_key(nonce).map_err(|_| "bad nonce")?;
    let open = key(password, salt)?
        .open_in_place(nonce, aead::Aad::from(HEAD), &mut data)
        .map_err(|_| "That password doesn't open this backup.")?;
    String::from_utf8(open.to_vec()).map_err(|_| "That backup is damaged, so it can't be opened.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_password_opens_it() {
        let f = lock(r#"{"v":2}"#, "daisy chain").unwrap();
        assert!(!f.windows(5).any(|w| w == b"\"v\":2"));
        assert_eq!(unlock(&f, "daisy chain").unwrap(), r#"{"v":2}"#);
        assert!(unlock(&f, "daisy chains").is_err());
        let mut changed = f.clone();
        *changed.last_mut().unwrap() ^= 1;
        assert!(unlock(&changed, "daisy chain").is_err());
        assert!(unlock(&f[..40], "daisy chain").is_err());
        assert!(unlock(b"hello", "daisy chain").is_err());
        assert!(lock("{}", "short").is_err());
    }
}
