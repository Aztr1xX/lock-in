//! Licence keys. A key carries its own proof: 12 bytes saying what it is, signed (Ed25519) with a private
//! key that never leaves the seller. The app holds only the public half, so it can check a key without
//! asking anyone, and nobody can make keys from what's in the app.
//!
//! What the 12 bytes are: version (1), kind (0 bought, 1 given), days since 2020 it was made on (2 bytes),
//! and a random number of 8 bytes, which is the only thing that names a key anywhere. No name or email.
//! scripts/licence-core.mjs makes them; tests/keys.txt holds keys both sides must agree on.

use ring::signature::{UnparsedPublicKey, ED25519};

const HEAD: &str = "SHRUB";
const DIGITS: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CONTEXT: &[u8] = b"study-shrub licence 1\n";
const BYTES: usize = 12 + 64;
/// How many letters and digits follow SHRUB.
const LEN: usize = (BYTES * 8).div_ceil(5);

#[derive(Debug, Clone, PartialEq)]
pub struct Key {
    /// The key's number, 13 letters and digits: on the list of ended keys, and what to quote for help.
    pub id: String,
    pub given: bool,
    /// The key as it is kept, tidied up.
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Problem {
    /// This build has no public key in it.
    NotReady,
    NotAKey,
    /// It starts like one but the end is missing.
    Cut,
    /// The right shape, but not one of ours (a letter is off, or it's made up).
    Wrong,
}

impl Problem {
    pub fn name(self) -> &'static str {
        match self {
            Problem::NotReady => "notready",
            Problem::NotAKey => "notakey",
            Problem::Cut => "cut",
            Problem::Wrong => "wrong",
        }
    }
}

fn encode(bytes: &[u8]) -> String {
    let (mut out, mut hold, mut bits) = (String::new(), 0u32, 0);
    for b in bytes {
        hold = (hold << 8) | u32::from(*b);
        bits += 8;
        while bits >= 5 {
            bits -= 5;
            out.push(DIGITS[(hold >> bits) as usize & 31] as char);
        }
        hold &= (1 << bits) - 1;
    }
    if bits > 0 {
        out.push(DIGITS[(hold << (5 - bits)) as usize & 31] as char);
    }
    out
}

fn decode(text: &[u8]) -> Option<Vec<u8>> {
    let (mut out, mut hold, mut bits) = (vec![], 0u32, 0);
    for c in text {
        let c = match c {
            b'O' => b'0', // easily mixed up, so the alphabet leaves these out
            b'I' | b'L' => b'1',
            c => *c,
        };
        hold = (hold << 5) | DIGITS.iter().position(|d| *d == c)? as u32;
        bits += 5;
        if bits >= 8 {
            bits -= 8;
            out.push((hold >> bits) as u8);
        }
        hold &= (1 << bits) - 1;
    }
    Some(out)
}

/// The public key in public.key, if it has been filled in.
pub fn public(file: &str) -> Option<[u8; 32]> {
    let line = file.lines().map(str::trim).find(|l| !l.is_empty() && !l.starts_with('#'))?;
    if line.len() != 64 || !line.is_ascii() {
        return None;
    }
    let mut out = [0; 32];
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&line[i * 2..i * 2 + 2], 16).ok()?;
    }
    Some(out)
}

/// Finds the key in whatever was pasted: the key alone, one with spaces or line breaks in it, or the whole
/// email it came in.
pub fn find(pasted: &str, public: Option<&[u8; 32]>) -> Result<Key, Problem> {
    let all: Vec<u8> = pasted.bytes().filter(u8::is_ascii_alphanumeric).take(200_000).map(|b| b.to_ascii_uppercase()).collect();
    let heads: Vec<usize> = all.windows(HEAD.len()).enumerate().filter(|(_, w)| *w == HEAD.as_bytes()).map(|(i, _)| i + HEAD.len()).collect();
    if heads.is_empty() {
        return Err(Problem::NotAKey);
    }
    let public = public.ok_or(Problem::NotReady)?;
    for at in &heads {
        let Some(bytes) = all.get(*at..at + LEN).and_then(decode) else { continue };
        let (what, signature) = bytes.split_at(12);
        let signed = [CONTEXT, what].concat();
        if what[0] == 1 && UnparsedPublicKey::new(&ED25519, public).verify(&signed, &signature[..64]).is_ok() {
            return Ok(Key { id: encode(&what[4..]), given: what[1] == 1, text: format!("{HEAD}{}", encode(&bytes[..BYTES])) });
        }
    }
    // "Study Shrub" is in the email too, so only what follows the last SHRUB can be a key cut short
    let left = all.len() - heads[heads.len() - 1];
    Err(if (20..LEN).contains(&left) && all[all.len() - left..].iter().any(u8::is_ascii_digit) {
        Problem::Cut
    } else if left < 20 {
        Problem::NotAKey
    } else {
        Problem::Wrong
    })
}

/// Whether this key's number is on the list of ended ones.
pub fn ended(list: &str, id: &str) -> bool {
    list.lines().map(str::trim).any(|l| !l.starts_with('#') && l.split_whitespace().next() == Some(id))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Made by scripts/licence-core.mjs with a pair used only here.
    fn samples() -> ([u8; 32], Vec<(&'static str, &'static str, &'static str)>) {
        let file = include_str!("../tests/keys.txt");
        let keys = file.lines().filter_map(|l| l.strip_prefix("key ")).map(|l| { let v: Vec<_> = l.split(' ').collect(); (v[0], v[1], v[2]) }).collect();
        (public(file.lines().find_map(|l| l.strip_prefix("public ")).unwrap()).unwrap(), keys)
    }

    #[test]
    fn reads_the_keys_the_seller_makes() {
        let (pk, keys) = samples();
        assert_eq!(keys.len(), 2);
        for (kind, id, text) in keys {
            let k = find(text, Some(&pk)).unwrap();
            assert_eq!((k.id.as_str(), k.given, k.text.as_str()), (id, kind == "given", text));
        }
    }

    #[test]
    fn finds_a_key_however_it_was_pasted() {
        let (pk, keys) = samples();
        let t = keys[0].2;
        let wrapped: String = t.as_bytes().chunks(40).map(|c| format!("> {}\r\n", String::from_utf8_lossy(c))).collect();
        for paste in [t.to_lowercase(), format!("  {t}\n"), wrapped, format!("Thanks for buying Study Shrub!\n\nYour key:\n{t}\n\nThe Study Shrub team, 2026. Study Shrub is made in South Africa.")] {
            assert_eq!(find(&paste, Some(&pk)).unwrap().text, t);
        }
    }

    #[test]
    fn says_what_is_wrong_with_the_rest() {
        let (pk, keys) = samples();
        let t = keys[0].2;
        assert_eq!(find("", Some(&pk)), Err(Problem::NotAKey));
        assert_eq!(find("my order number is 1234", Some(&pk)), Err(Problem::NotAKey));
        assert_eq!(find("Study Shrub", Some(&pk)), Err(Problem::NotAKey));
        assert_eq!(find(&t[..t.len() - 1], Some(&pk)), Err(Problem::Cut));
        assert_eq!(find(t, None), Err(Problem::NotReady));
        // one letter changed anywhere that counts, or the right key for another seller
        for i in 5..t.len() - 1 {
            let mut b = t.as_bytes().to_vec();
            b[i] = if b[i] == b'7' { b'8' } else { b'7' };
            assert_eq!(find(std::str::from_utf8(&b).unwrap(), Some(&pk)), Err(Problem::Wrong), "letter {i}");
        }
        assert_eq!(find(t, Some(&[7; 32])), Err(Problem::Wrong));
    }

    #[test]
    fn the_file_in_the_app_can_be_empty_but_not_half_filled() {
        assert_eq!(public("# nothing yet\n"), None);
        assert_eq!(public("# x\nabcd\n"), None);
        assert_eq!(public(&format!("# x\n{}\n", "0a".repeat(32))), Some([10; 32]));
        // the real one: nothing yet, or a whole key
        let real = include_str!("../public.key");
        assert_eq!(public(real).is_some(), real.lines().any(|l| !l.is_empty() && !l.starts_with('#')));
    }

    #[test]
    fn ended_keys_are_found_by_number() {
        let list = "# 0123456789ABC in a comment\nAAAAAAAAAAAAA refunded\n\nBBBBBBBBBBBBB\r\n";
        assert!(ended(list, "AAAAAAAAAAAAA") && ended(list, "BBBBBBBBBBBBB"));
        assert!(!ended(list, "0123456789ABC") && !ended(list, "AAAA"));
    }
}
