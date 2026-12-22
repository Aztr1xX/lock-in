//! Extra blocking layers on top of the hosts file, so a block holds in every browser.
//!
//! The hosts file alone can be slipped past in three ways, and each one has a layer here:
//!   1. Secure DNS (DNS over HTTPS) asks a resolver on the internet instead of Windows, so the
//!      hosts file is never read. The names of the common DoH resolvers go into the hosts file too,
//!      and a firewall rule blocks their addresses, so browsers fall back to normal Windows DNS.
//!      This is what covers Opera, Vivaldi and anything else built on Chromium.
//!   2. A browser keeps using connections it already has open, so a site that was open before the
//!      round keeps working. The browsers' open connections are cut when the round starts (after
//!      that, only ones to the shut sites' own addresses), and QUIC (HTTP/3 over UDP 443) is
//!      blocked for the round so nothing can hide there.
//!   3. Subdomains (music.youtube.com, old.reddit.com) aren't in the hosts file. The name layer
//!      (divert.rs) catches those in strong mode; hosts.rs lists the common ones for normal mode.
//!
//! Everything added is written down in the Guard's saved state, so it is always removed again,
//! even after a crash or a restart.

use crate::log;
use std::net::{IpAddr, Ipv4Addr, ToSocketAddrs};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};

/// Hosts of the common DNS over HTTPS resolvers. Browsers look these up through Windows first,
/// so pointing them at nothing turns secure DNS off for the round.
pub const DOH_HOSTS: &[&str] = &[
    "dns.google", "dns.google.com", "8888.google",
    "cloudflare-dns.com", "mozilla.cloudflare-dns.com", "chrome.cloudflare-dns.com", "one.one.one.one",
    "1dot1dot1dot1.cloudflare-dns.com", "security.cloudflare-dns.com", "family.cloudflare-dns.com",
    "dns.quad9.net", "dns9.quad9.net", "dns10.quad9.net", "dns11.quad9.net",
    "doh.opendns.com", "doh.familyshield.opendns.com", "dns.nextdns.io", "doh.cleanbrowsing.org",
    "dns.adguard.com", "dns.adguard-dns.com", "doh.dns.sb", "dns.sb", "doh.mullvad.net", "dns.mullvad.net",
    "freedns.controld.com", "dns.controld.com", "doh.opera.com", "dns.brave.com",
];

/// Addresses of the same resolvers, for the firewall rule (port 443 and 853 only, so normal
/// DNS on port 53 to the same servers keeps working).
const DOH_IPS: &str = "1.1.1.1,1.0.0.1,1.1.1.2,1.0.0.2,1.1.1.3,1.0.0.3,8.8.8.8,8.8.4.4,9.9.9.9,149.112.112.112,\
9.9.9.10,149.112.112.10,9.9.9.11,149.112.112.11,208.67.222.222,208.67.220.220,208.67.222.123,208.67.220.123,\
94.140.14.14,94.140.15.15,185.228.168.168,185.228.169.168,45.90.28.0/24,45.90.30.0/24,76.76.2.0/24,76.76.10.0/24,\
194.242.2.0/24,185.222.222.222,45.11.45.11,\
2606:4700:4700::1111,2606:4700:4700::1001,2606:4700:4700::1112,2606:4700:4700::1002,2001:4860:4860::8888,\
2001:4860:4860::8844,2620:fe::fe,2620:fe::9,2620:119:35::35,2620:119:53::53,2a10:50c0::ad1:ff,2a10:50c0::ad2:ff";

const RULE: &str = "LockInFocusRound";

/// Chromium browsers that read Windows policies, and where.
const CHROMIUM: &[(&str, &str)] = &[
    ("Chrome", r"SOFTWARE\Policies\Google\Chrome"),
    ("Edge", r"SOFTWARE\Policies\Microsoft\Edge"),
    ("Brave", r"SOFTWARE\Policies\BraveSoftware\Brave"),
    ("Chromium", r"SOFTWARE\Policies\Chromium"),
];
const FIREFOX: &str = r"SOFTWARE\Policies\Mozilla\Firefox";

/// Base site names, without the www. and m. copies the hosts file needs.
pub fn bases(names: &[String]) -> Vec<String> {
    names
        .iter()
        .filter(|n| !n.starts_with("www.") && !(n.starts_with("m.") && n.split('.').count() == 3))
        .cloned()
        .collect()
}

/// Servers Opera's built-in VPN starts from. Strong mode stops the whole domain by name; the hosts
/// file can only list the ones we know.
pub const VPN_NAMES: &[&str] = &[
    "api.sec-tunnel.com", "api2.sec-tunnel.com", "eu0.sec-tunnel.com", "am0.sec-tunnel.com", "as0.sec-tunnel.com",
    "opera-proxy.net",
];

/// Adds every layer. `certificate` is strong mode's, for Firefox. Returns what was added (to be removed later) and the names of the layers that took.
pub fn apply(certificate: bool) -> (Vec<String>, Vec<String>) {
    let mut touched = vec![];
    let mut layers = vec![];
    // Secure DNS off, so every browser asks Windows (and so the hosts file) where a site is.
    // No browser block lists: those show the browser's own page instead of Lock In's.
    for (name, key) in CHROMIUM {
        if reg::set_if_absent(key, "DnsOverHttpsMode", "off", &mut touched) {
            layers.push(name.to_string());
        }
    }
    // Firefox: secure DNS off, and in strong mode trust the round's certificate so the page shows.
    let dns = reg::set_dword_if_absent(&format!(r"{FIREFOX}\DNSOverHTTPS"), "Enabled", 0, &mut touched);
    let cert = !certificate || reg::set_dword_if_absent(&format!(r"{FIREFOX}\Certificates"), "ImportEnterpriseRoots", 1, &mut touched);
    if dns && cert {
        layers.push("Firefox".into());
    }
    if firewall_on() {
        layers.push("Firewall".into());
    }
    (touched, layers)
}

/// Cuts the browsers' open HTTPS connections, so a site that was already open has to ask for its
/// address again and finds it blocked. Other sites reconnect by themselves. IPv4 only: Windows has
/// no call for IPv6. Strong mode does this with the driver instead.
///
/// With `only`, just the connections to those addresses, so an upload or a test on another site
/// isn't broken off.
pub fn cut_open(only: Option<&[Ipv4Addr]>) {
    if only.is_some_and(|o| o.is_empty()) {
        return;
    }
    let pids: Vec<u32> = crate::processes()
        .processes()
        .iter()
        .filter(|(_, p)| crate::addon::browser_name(&p.name().to_string_lossy()).is_some())
        .map(|(pid, _)| pid.as_u32())
        .collect();
    let n = net::cut(&pids, only);
    if n > 0 {
        log(&format!("cut {n} open browser connections"));
    }
}

/// Where these names live right now. Asked just before they go in the hosts file, because a browser
/// remembers the same answers for a while. Gives up on slow ones after `wait`, so a round never
/// starts late; names that are already shut give nothing.
pub fn addresses(names: &[String], wait: Duration) -> Vec<Ipv4Addr> {
    let end = Instant::now() + wait;
    let left = Arc::new(Mutex::new(names.to_vec()));
    let (tx, rx) = mpsc::channel();
    for _ in 0..names.len().min(24) {
        let (left, tx) = (left.clone(), tx.clone());
        std::thread::spawn(move || loop {
            let Some(name) = left.lock().unwrap().pop() else { return };
            if Instant::now() > end {
                return;
            }
            for a in (name.as_str(), 443).to_socket_addrs().into_iter().flatten() {
                let _ = tx.send(a.ip());
            }
        });
    }
    drop(tx);
    let mut out = vec![];
    while let Ok(ip) = rx.recv_timeout(end.saturating_duration_since(Instant::now())) {
        if let IpAddr::V4(ip) = ip {
            if !ip.is_loopback() && !ip.is_unspecified() && !out.contains(&ip) {
                out.push(ip);
            }
        }
    }
    out
}

/// Creates the browsers' (empty) policy keys once, at install. Chrome and Edge only notice policy
/// changes straight away if the key already existed when they started; an empty key changes nothing.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn prepare() {
    for (_, key) in CHROMIUM {
        reg::ensure(key);
    }
    reg::ensure(FIREFOX);
}

/// Takes the empty keys out again when the Guard is removed. Ones with anything in them are left.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn unprepare() {
    for (_, key) in CHROMIUM {
        reg::remove_if_empty(key);
    }
    reg::remove_if_empty(FIREFOX);
}

/// Where browsers look for an add-on's helper. Opera, Vivaldi and others look in Chrome's place.
const HELPERS: &[&str] = &[
    r"SOFTWARE\Google\Chrome\NativeMessagingHosts",
    r"SOFTWARE\Microsoft\Edge\NativeMessagingHosts",
    r"SOFTWARE\Chromium\NativeMessagingHosts",
    r"SOFTWARE\BraveSoftware\Brave-Browser\NativeMessagingHosts",
];

/// Tells browsers where the add-on's helper is described.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn add_helper(name: &str, file: &std::path::Path) {
    for k in HELPERS {
        reg::set_default(&format!(r"{k}\{name}"), &file.to_string_lossy());
    }
}

#[cfg_attr(not(windows), allow(dead_code))]
pub fn remove_helper(name: &str) {
    for k in HELPERS {
        reg::delete(&format!(r"{k}\{name}"));
    }
}

/// Keys kept even when empty, so browsers keep watching them.
#[cfg_attr(not(windows), allow(dead_code))]
fn kept(key: &str) -> bool {
    CHROMIUM.iter().any(|(_, k)| *k == key) || key == FIREFOX
}

/// Removes everything `apply` added.
pub fn clear(touched: &[String]) {
    reg::remove(touched);
    firewall_off();
}

// ---------- firewall ----------

fn netsh(args: &[&str]) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let mut full = vec!["advfirewall", "firewall"];
        full.extend_from_slice(args);
        return std::process::Command::new("netsh")
            .args(&full)
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);
    }
    #[cfg(not(windows))]
    {
        let _ = args;
        false
    }
}

fn firewall_on() -> bool {
    firewall_off();
    let name = format!("name={RULE}");
    let ips = format!("remoteip={DOH_IPS}");
    let a = netsh(&["add", "rule", &name, "dir=out", "action=block", "protocol=TCP", "remoteport=443,853", &ips]);
    // QUIC: browsers fall straight back to normal HTTPS, which the other layers can see and stop.
    let b = netsh(&["add", "rule", &name, "dir=out", "action=block", "protocol=UDP", "remoteport=443,853"]);
    if !(a && b) {
        log("firewall rule could not be added");
    }
    a && b
}

fn firewall_off() {
    netsh(&["delete", "rule", &format!("name={RULE}")]);
}

// ---------- registry ----------

#[cfg(windows)]
mod reg {
    use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_ALL_ACCESS};
    use winreg::RegKey;

    fn hklm() -> RegKey {
        RegKey::predef(HKEY_LOCAL_MACHINE)
    }

    /// Sets a string policy only if nobody else has, so a person's own setting is never overwritten.
    pub fn set_if_absent(key: &str, name: &str, value: &str, touched: &mut Vec<String>) -> bool {
        let Ok((k, _)) = hklm().create_subkey(key) else { return false };
        if k.get_raw_value(name).is_ok() {
            return true;
        }
        let ok = k.set_value(name, &value).is_ok();
        if ok {
            touched.push(format!("{key}|{name}"));
        }
        ok
    }

    pub fn set_dword_if_absent(key: &str, name: &str, value: u32, touched: &mut Vec<String>) -> bool {
        let Ok((k, _)) = hklm().create_subkey(key) else { return false };
        if k.get_raw_value(name).is_ok() {
            return true;
        }
        let ok = k.set_value(name, &value).is_ok();
        if ok {
            touched.push(format!("{key}|{name}"));
        }
        ok
    }

    pub fn ensure(key: &str) {
        let _ = hklm().create_subkey(key);
    }

    pub fn set_default(key: &str, value: &str) {
        if let Ok((k, _)) = hklm().create_subkey(key) {
            let _ = k.set_value("", &value);
        }
    }

    pub fn delete(key: &str) {
        let _ = hklm().delete_subkey(key);
    }

    pub fn remove_if_empty(key: &str) {
        let empty = hklm()
            .open_subkey(key)
            .map(|k| k.enum_values().next().is_none() && k.enum_keys().next().is_none())
            .unwrap_or(false);
        if empty {
            let _ = hklm().delete_subkey(key);
        }
    }

    /// Deletes the values we added, then any key left completely empty, deepest first.
    pub fn remove(touched: &[String]) {
        let mut keys: Vec<&str> = vec![];
        for t in touched {
            let Some((key, name)) = t.split_once('|') else { continue };
            if let Ok(k) = hklm().open_subkey_with_flags(key, KEY_ALL_ACCESS) {
                let _ = k.delete_value(name);
            }
            if !keys.contains(&key) {
                keys.push(key);
            }
        }
        // Walk each key up towards SOFTWARE\Policies, removing the ones that are now empty.
        let mut all: Vec<String> = vec![];
        for key in keys {
            let mut k = key.to_string();
            while k.len() > r"SOFTWARE\Policies".len() && k.starts_with(r"SOFTWARE\Policies\") && !super::kept(&k) {
                if !all.contains(&k) {
                    all.push(k.clone());
                }
                match k.rfind('\\') {
                    Some(i) => k.truncate(i),
                    None => break,
                }
            }
        }
        all.sort_by_key(|k| std::cmp::Reverse(k.len()));
        for key in all {
            remove_if_empty(&key);
        }
    }
}

#[cfg(not(windows))]
#[allow(dead_code)]
mod reg {
    pub fn set_if_absent(_: &str, _: &str, _: &str, _: &mut Vec<String>) -> bool {
        false
    }
    pub fn set_dword_if_absent(_: &str, _: &str, _: u32, _: &mut Vec<String>) -> bool {
        false
    }
    pub fn remove(_: &[String]) {}
    pub fn ensure(_: &str) {}
    pub fn set_default(_: &str, _: &str) {}
    pub fn delete(_: &str) {}
    pub fn remove_if_empty(_: &str) {}
}

// ---------- open connections ----------

mod net {
    use std::net::Ipv4Addr;

    /// Resets these programs' open connections to port 443, to `only` these addresses or to anywhere
    /// but this PC. Returns how many.
    #[cfg(windows)]
    pub fn cut(pids: &[u32], only: Option<&[Ipv4Addr]>) -> usize {
        use windows_sys::Win32::NetworkManagement::IpHelper::{
            GetExtendedTcpTable, SetTcpEntry, MIB_TCPROW_LH, MIB_TCPTABLE_OWNER_PID, MIB_TCP_STATE_DELETE_TCB, MIB_TCP_STATE_ESTAB,
            TCP_TABLE_OWNER_PID_CONNECTIONS,
        };
        use windows_sys::Win32::Networking::WinSock::AF_INET;
        if pids.is_empty() {
            return 0;
        }
        let mut size = 0u32;
        // SAFETY: the table is read only within the size Windows filled in, from a u32-aligned buffer.
        unsafe {
            GetExtendedTcpTable(std::ptr::null_mut(), &mut size, 0, AF_INET as u32, TCP_TABLE_OWNER_PID_CONNECTIONS, 0);
            if size == 0 {
                return 0;
            }
            // Room to spare, in case more connections open in between.
            let mut buf = vec![0u32; (size as usize).div_ceil(4) + 1024];
            size = (buf.len() * 4) as u32;
            let table = buf.as_mut_ptr() as *mut MIB_TCPTABLE_OWNER_PID;
            if GetExtendedTcpTable(table.cast(), &mut size, 0, AF_INET as u32, TCP_TABLE_OWNER_PID_CONNECTIONS, 0) != 0 {
                return 0;
            }
            let rows = std::slice::from_raw_parts((*table).table.as_ptr(), (*table).dwNumEntries as usize);
            let mut n = 0;
            for r in rows {
                // Ports and addresses are in network byte order, in the low bytes.
                let port = u16::from_be(r.dwRemotePort as u16);
                let loopback = r.dwRemoteAddr & 0xff == 127;
                if r.dwState as i32 != MIB_TCP_STATE_ESTAB || port != 443 || loopback || !pids.contains(&r.dwOwningPid) {
                    continue;
                }
                if only.is_some_and(|o| !o.contains(&Ipv4Addr::from(r.dwRemoteAddr.to_ne_bytes()))) {
                    continue;
                }
                let mut row: MIB_TCPROW_LH = std::mem::zeroed();
                row.Anonymous.dwState = MIB_TCP_STATE_DELETE_TCB as u32;
                row.dwLocalAddr = r.dwLocalAddr;
                row.dwLocalPort = r.dwLocalPort;
                row.dwRemoteAddr = r.dwRemoteAddr;
                row.dwRemotePort = r.dwRemotePort;
                if SetTcpEntry(&row) == 0 {
                    n += 1;
                }
            }
            n
        }
    }

    #[cfg(not(windows))]
    pub fn cut(_: &[u32], _: Option<&[Ipv4Addr]>) -> usize {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shut_or_slow_names_give_no_addresses() {
        assert!(addresses(&["localhost".into()], Duration::from_secs(2)).is_empty());
        assert!(addresses(&[], Duration::from_secs(2)).is_empty());
        let t = Instant::now();
        addresses(&(0..300).map(|i| format!("nothing{i}.invalid")).collect::<Vec<_>>(), Duration::from_millis(300));
        assert!(t.elapsed() < Duration::from_secs(2));
    }

    #[test]
    fn bases_drop_copies() {
        let got = bases(&["reddit.com".into(), "www.reddit.com".into(), "m.reddit.com".into(), "music.youtube.com".into()]);
        assert_eq!(got, vec!["reddit.com", "music.youtube.com"]);
    }
}
