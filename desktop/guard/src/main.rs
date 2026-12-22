//! Lock In Guard
//!
//! A tiny background service that does the two jobs a normal app can't:
//!   1. Blocks sites in every browser by writing them into the Windows hosts file during a round.
//!      Blocked names point back at the Guard, so it can see each attempt and tell the app.
//!   2. Closes games, including ones a normal app isn't allowed to touch.
//!
//! The app talks to it with one JSON line per connection on 127.0.0.1:47822. Every request must
//! carry the control key, a fresh random secret the Guard writes into its data folder each time it
//! starts (see `control_key`), so other programs and web pages can't drive it.
//! Blocking always ends on time on its own, even if the app is closed or crashes.
//!
//! The Guard runs as SYSTEM, so everything it is asked to do is checked first: site names must be
//! plain domain names, program names must be plain .exe names, and Windows' own programs, services
//! and Lock In itself can never be closed (see `protected`). Its data folder lives under Program
//! Files, where only admins can write, so nobody can plant links there or edit a block.
//!
//! Usage:
//!   lockin-guard install     copy to Program Files, register and start the service (needs admin)
//!   lockin-guard uninstall   stop and remove the service, clean the hosts file (needs admin)
//!   lockin-guard run         run in the foreground, for testing
//!   lockin-guard service     what Windows runs; not for people

mod apps;
mod browsers;
mod divert;
mod hosts;
mod page;
mod sni;
mod web;
mod yt;
mod ytproxy;

use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Release builds stamp the app's version in, so the app can tell when the installed Guard is out of date.
pub const VERSION: &str = match option_env!("LOCKIN_VERSION") {
    Some(v) => v,
    None => env!("CARGO_PKG_VERSION"),
};
pub const CONTROL_ADDR: &str = "127.0.0.1:47822";
/// No single block can last longer than this, so a bad request can never lock you out for long.
const MAX_BLOCK_MIN: f64 = 240.0;
const MAX_ATTEMPTS: usize = 200;
/// The most sites and programs one request may name.
const MAX_SITES: usize = 300;
const MAX_APPS: usize = 64;

// ---------- state ----------

#[derive(Default, Serialize, Deserialize, Clone)]
struct Saved {
    hosts: Vec<String>,
    /// Unix seconds when blocking ends. 0 = not blocking.
    until: u64,
    /// Registry values the browser layer added, so they are always removed again.
    #[serde(default)]
    touched: Vec<String>,
    /// Which extra layers took (Chrome, Edge, Firewall...), for the app to show.
    #[serde(default)]
    layers: Vec<String>,
    /// Programs kept closed for the round, like "Discord.exe".
    #[serde(default)]
    apps: Vec<String>,
}

#[derive(Serialize, Clone)]
struct Attempt {
    host: String,
    at: u64,
}

#[derive(Default)]
struct State {
    saved: Saved,
    attempts: Vec<Attempt>,
    /// Apps closed during rounds, so the app can tell the person why their game vanished.
    closed: Vec<Closed>,
}

#[derive(Serialize, Clone)]
struct Closed {
    /// Program name, like "VALORANT.exe".
    name: String,
    at: u64,
}

fn state() -> &'static Mutex<State> {
    static S: OnceLock<Mutex<State>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(State::default()))
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// Where the Guard keeps its log, its saved block and the control key. On Windows that is
/// "Program Files\Lock In Guard\data": only admins and SYSTEM can write there, so a normal program
/// can't plant a link that tricks the Guard into overwriting or deleting some other file, or edit
/// guard.json to change a block. People can still read it, which is how the app gets the key.
pub fn data_dir() -> PathBuf {
    let base = std::env::var_os("LOCKIN_GUARD_DIR").map(PathBuf::from).unwrap_or_else(default_data_dir);
    let _ = std::fs::create_dir_all(&base);
    base
}

#[cfg(windows)]
fn default_data_dir() -> PathBuf {
    std::env::var_os("ProgramFiles")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("C:\\Program Files"))
        .join("Lock In Guard")
        .join("data")
}

#[cfg(not(windows))]
fn default_data_dir() -> PathBuf {
    std::env::temp_dir().join("LockIn")
}

// ---------- control key ----------

fn key_slot() -> &'static Mutex<String> {
    static K: OnceLock<Mutex<String>> = OnceLock::new();
    K.get_or_init(|| Mutex::new(String::new()))
}

/// Makes a new control key and writes it where the app can read it. A new one every start, so a
/// key copied out earlier stops working after a restart.
fn new_control_key() {
    use ring::rand::SecureRandom;
    let mut bytes = [0u8; 32];
    if ring::rand::SystemRandom::new().fill(&mut bytes).is_err() {
        log("could not make a control key; refusing all requests");
        return;
    }
    let key: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    let path = data_dir().join("control.key");
    let tmp = data_dir().join("control.key.tmp");
    if std::fs::write(&tmp, &key).and_then(|_| std::fs::rename(&tmp, &path)).is_err() {
        log("could not write the control key; refusing all requests");
        return;
    }
    *key_slot().lock().unwrap() = key;
}

/// Compares in constant time, so the reply time doesn't leak how much of a guess was right.
fn key_ok(given: &str) -> bool {
    let want = key_slot().lock().unwrap().clone();
    if want.is_empty() || given.len() != want.len() {
        return false;
    }
    given.bytes().zip(want.bytes()).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0
}

// ---------- checking what we are asked ----------

/// A plain program file name, like "VALORANT-Win64-Shipping.exe". No folders, no wildcards.
fn valid_exe(name: &str) -> bool {
    let n = name.trim();
    n.len() > 4
        && n.len() <= 100
        && n.to_ascii_lowercase().ends_with(".exe")
        && n.chars().all(|c| c.is_ascii_alphanumeric() || " ._-()+&'!,[]".contains(c))
        && !n.starts_with('.')
}

/// Windows' own programs and Lock In's, which are never closed whatever the request says.
const NEVER_CLOSE: &[&str] = &[
    "system", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe",
    "lsaiso.exe", "svchost.exe", "fontdrvhost.exe", "dwm.exe", "explorer.exe", "sihost.exe", "taskhostw.exe",
    "ctfmon.exe", "runtimebroker.exe", "searchhost.exe", "startmenuexperiencehost.exe", "shellexperiencehost.exe",
    "textinputhost.exe", "securityhealthservice.exe", "securityhealthsystray.exe", "msmpeng.exe", "nissrv.exe",
    "mpdefendercoreservice.exe", "smartscreen.exe", "audiodg.exe", "spoolsv.exe", "wudfhost.exe", "conhost.exe",
    "dllhost.exe", "taskmgr.exe", "logonui.exe", "userinit.exe", "lockapp.exe", "consent.exe", "msedgewebview2.exe",
    "lock-in.exe", "lockin-guard.exe", "lockin-camera.exe", "lockin-sandbox.exe",
];

fn never_close(name: &str) -> bool {
    NEVER_CLOSE.contains(&name.trim().to_ascii_lowercase().as_str())
}

/// The program names a request may close: plain .exe names that aren't on the never list.
fn closable_names(names: &[String]) -> Vec<String> {
    let mut out: Vec<String> = vec![];
    for n in names.iter().take(MAX_APPS) {
        let n = n.trim();
        if valid_exe(n) && !never_close(n) && !out.iter().any(|o| o.eq_ignore_ascii_case(n)) {
            out.push(n.to_string());
        }
    }
    out
}

/// True for processes the Guard must leave alone even when the name matches: anything it can't
/// see the file of, anything inside the Windows folder, and anything running as one of Windows'
/// service accounts (SYSTEM, LocalService, NetworkService).
#[cfg(windows)]
fn protected(pid: u32, exe: Option<&std::path::Path>) -> bool {
    let Some(exe) = exe else { return true };
    let low = exe.to_string_lossy().to_ascii_lowercase();
    let windir = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into()).to_ascii_lowercase();
    if low.starts_with(&format!("{}\\", windir.trim_end_matches('\\'))) {
        return true;
    }
    service_account(pid).unwrap_or(true)
}

#[cfg(not(windows))]
fn protected(_pid: u32, exe: Option<&std::path::Path>) -> bool {
    exe.is_none()
}

/// Whether the process runs as SYSTEM, LocalService or NetworkService. None if we can't tell.
#[cfg(windows)]
fn service_account(pid: u32) -> Option<bool> {
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::Security::{
        GetTokenInformation, IsWellKnownSid, TokenUser, WinLocalServiceSid, WinLocalSystemSid, WinNetworkServiceSid,
        TOKEN_QUERY, TOKEN_USER,
    };
    use windows_sys::Win32::System::Threading::{OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION};
    unsafe {
        let proc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if proc.is_null() {
            return None;
        }
        let mut tok: HANDLE = std::ptr::null_mut();
        let opened = OpenProcessToken(proc, TOKEN_QUERY, &mut tok) != 0;
        CloseHandle(proc);
        if !opened {
            return None;
        }
        // TOKEN_USER plus the SID it points at; 256 bytes is far more than any SID needs.
        let mut buf = [0u64; 32];
        let mut len = 0u32;
        let got = GetTokenInformation(tok, TokenUser, buf.as_mut_ptr().cast(), std::mem::size_of_val(&buf) as u32, &mut len) != 0;
        CloseHandle(tok);
        if !got {
            return None;
        }
        let sid = (*(buf.as_ptr() as *const TOKEN_USER)).User.Sid;
        Some([WinLocalSystemSid, WinLocalServiceSid, WinNetworkServiceSid].iter().any(|&k| IsWellKnownSid(sid, k) != 0))
    }
}

pub fn log(msg: &str) {
    let path = data_dir().join("guard.log");
    // Keep the log small: start over past 256 KB.
    if std::fs::metadata(&path).map(|m| m.len() > 256 * 1024).unwrap_or(false) {
        let _ = std::fs::remove_file(&path);
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(f, "{} {}", now(), msg);
    }
    if std::env::var_os("LOCKIN_GUARD_VERBOSE").is_some() {
        eprintln!("{msg}");
    }
}

fn save(s: &Saved) {
    if let Ok(json) = serde_json::to_string(s) {
        let _ = std::fs::write(data_dir().join("guard.json"), json);
    }
}

fn load() -> Saved {
    std::fs::read_to_string(data_dir().join("guard.json"))
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

// ---------- blocking ----------

fn start_block(names: &[String], minutes: f64, close: &[String]) -> Result<Saved, String> {
    if names.len() > MAX_SITES {
        return Err(format!("too many sites (at most {MAX_SITES})"));
    }
    if !minutes.is_finite() {
        return Err("bad length".into());
    }
    let list = hosts::expand(names);
    if list.is_empty() {
        return Err("no valid site names".into());
    }
    let minutes = minutes.clamp(0.1, MAX_BLOCK_MIN);
    // A new block replaces the old one completely.
    let old = std::mem::take(&mut state().lock().unwrap().saved.touched);
    browsers::clear(&old);
    hosts::write_block(&hosts_names(&list))?;
    hosts::flush_dns();
    let (touched, mut layers) = browsers::apply(&list);
    if divert::start(browsers::bases(&list)) {
        layers.push("Names".into());
    }
    if page::start(&browsers::bases(&list)) {
        layers.push("Page".into());
    }
    let mut st = state().lock().unwrap();
    let close = closable_names(close);
    st.saved = Saved { hosts: list, until: now() + (minutes * 60.0).round() as u64, touched, layers, apps: close };
    save(&st.saved);
    log(&format!("block {} names for {minutes} min, layers: hosts {}", st.saved.hosts.len(), st.saved.layers.join(" ")));
    Ok(st.saved.clone())
}

/// What goes in the hosts file: the blocked sites plus the secure DNS resolvers.
fn hosts_names(sites: &[String]) -> Vec<String> {
    let mut all = sites.to_vec();
    all.extend(browsers::DOH_HOSTS.iter().map(|s| s.to_string()));
    all
}

fn stop_block(why: &str) {
    divert::stop();
    if let Err(e) = hosts::clear_block() {
        log(&format!("could not clean hosts file: {e}"));
    }
    hosts::flush_dns();
    let touched = std::mem::take(&mut state().lock().unwrap().saved.touched);
    browsers::clear(&touched);
    {
        let mut st = state().lock().unwrap();
        if st.saved.until != 0 {
            log(&format!("unblock ({why})"));
        }
        st.saved = Saved::default();
        save(&st.saved);
    }
    // Last, because certutil takes a moment: sites are already back by now.
    page::end();
}

fn is_blocked(host: &str) -> bool {
    let st = state().lock().unwrap();
    st.saved.until > now() && st.saved.hosts.iter().any(|h| h == host)
}

fn record_attempt(host: String) {
    let mut st = state().lock().unwrap();
    // One entry per site every 10 s, so a page with many requests counts once.
    let t = now();
    if st.attempts.iter().rev().take(20).any(|a| a.host == host && t.saturating_sub(a.at) < 10) {
        return;
    }
    st.attempts.push(Attempt { host, at: t });
    let n = st.attempts.len();
    if n > MAX_ATTEMPTS {
        st.attempts.drain(0..n - MAX_ATTEMPTS);
    }
}

/// Ends blocking on time, whether or not the app is still running.
fn ticker(stop: Arc<AtomicBool>) {
    let mut tick: u64 = 0;
    while !stop.load(Ordering::Relaxed) {
        let due = {
            let st = state().lock().unwrap();
            st.saved.until != 0 && now() >= st.saved.until
        };
        if due {
            stop_block("time is up");
        }
        // Keep the round's apps closed: anything reopened is closed again within a few seconds.
        tick += 1;
        if tick % 2 == 0 {
            let close = {
                let st = state().lock().unwrap();
                if st.saved.until > now() { st.saved.apps.clone() } else { vec![] }
            };
            if !close.is_empty() {
                let killed = kill_by_name(&close);
                if !killed.is_empty() {
                    let mut st = state().lock().unwrap();
                    let t = now();
                    let mut names: Vec<String> = killed.into_iter().map(|p| p.name).collect();
                    names.sort_by_key(|n| n.to_lowercase());
                    names.dedup_by_key(|n| n.to_lowercase());
                    for name in names {
                        st.closed.push(Closed { name, at: t });
                    }
                    let n = st.closed.len();
                    if n > 50 {
                        st.closed.drain(0..n - 50);
                    }
                }
            }
        }
        thread::sleep(Duration::from_secs(1));
    }
}

// ---------- games ----------

#[derive(Serialize)]
struct Proc {
    pid: u32,
    name: String,
    path: String,
}

/// Launchers and helpers that live in those folders but aren't games.
const NOT_GAMES: &[&str] = &[
    "steam.exe", "steamwebhelper.exe", "epicgameslauncher.exe", "epicwebhelper.exe",
    "riotclientservices.exe", "riotclientux.exe", "riotclientuxrender.exe", "riotclientcrashhandler.exe",
    "battle.net.exe", "agent.exe", "eadesktop.exe", "upc.exe", "crashreporter.exe", "unitycrashhandler64.exe",
];

fn processes() -> sysinfo::System {
    let mut sys = sysinfo::System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    sys
}

fn running_games() -> Vec<Proc> {
    let sys = processes();
    let mut out = vec![];
    for (pid, p) in sys.processes() {
        let Some(exe) = p.exe() else { continue };
        let path = exe.to_string_lossy().to_string();
        let low = path.to_lowercase();
        let name = p.name().to_string_lossy().to_string();
        if apps::GAME_DIRS.iter().any(|d| low.contains(d)) && !NOT_GAMES.contains(&name.to_lowercase().as_str()) {
            out.push(Proc { pid: pid.as_u32(), name, path });
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

fn kill_by_name(names: &[String]) -> Vec<Proc> {
    let want: Vec<String> = closable_names(names).iter().map(|n| n.to_lowercase()).collect();
    if want.is_empty() {
        return vec![];
    }
    let sys = processes();
    let mut killed = vec![];
    for (pid, p) in sys.processes() {
        let name = p.name().to_string_lossy().to_string();
        if want.contains(&name.to_lowercase()) && !protected(pid.as_u32(), p.exe()) && p.kill() {
            killed.push(Proc {
                pid: pid.as_u32(),
                name,
                path: p.exe().map(|e| e.to_string_lossy().to_string()).unwrap_or_default(),
            });
        }
    }
    if !killed.is_empty() {
        log(&format!("closed {} process(es)", killed.len()));
    }
    killed
}

// ---------- control protocol ----------

#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "snake_case")]
enum Req {
    Status,
    Block {
        hosts: Vec<String>,
        minutes: f64,
        /// Programs to keep closed during the round.
        #[serde(default)]
        apps: Vec<String>,
    },
    Apps,
    Unblock,
    Kill { names: Vec<String> },
    Games,
}

fn handle(req: Req) -> serde_json::Value {
    use serde_json::json;
    match req {
        Req::Status => {
            let st = state().lock().unwrap();
            let blocking = st.saved.until > now();
            json!({
                "ok": true,
                "version": VERSION,
                "blocking": blocking,
                "hosts": if blocking { st.saved.hosts.clone() } else { vec![] },
                "secondsLeft": st.saved.until.saturating_sub(now()),
                "attempts": st.attempts,
                "closed": st.closed,
                "sinkhole": sinkhole_ports(),
                "layers": if blocking { st.saved.layers.clone() } else { vec![] },
                // False if something (usually antivirus) took the block back out of the hosts file.
                "hostsOk": !blocking || hosts::has_block(),
            })
        }
        Req::Apps => json!({ "ok": true, "apps": apps::installed() }),
        Req::Block { hosts, minutes, apps } => match start_block(&hosts, minutes, &apps) {
            Ok(s) => json!({ "ok": true, "hosts": s.hosts, "secondsLeft": s.until.saturating_sub(now()) }),
            Err(e) => json!({ "ok": false, "error": e }),
        },
        Req::Unblock => {
            stop_block("asked by app");
            json!({ "ok": true })
        }
        Req::Kill { names } => json!({ "ok": true, "killed": kill_by_name(&names) }),
        Req::Games => json!({ "ok": true, "games": running_games() }),
    }
}

fn serve_control(stream: TcpStream) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let mut reader = BufReader::new(stream.try_clone().expect("clone"));
    let mut line = String::new();
    // One line, at most 64 KB. Anything that isn't a JSON object (a browser poking the port) is dropped.
    if reader.by_ref().take(64 * 1024).read_line(&mut line).is_err() || !line.trim_start().starts_with('{') {
        return;
    }
    let reply = reply_to(line.trim());
    let mut out = stream;
    let _ = writeln!(out, "{reply}");
}

/// Checks the key, then does what was asked. Without the right key the only answer is the
/// version, so the app can still tell an out-of-date Guard apart from one it can't talk to.
fn reply_to(line: &str) -> serde_json::Value {
    use serde_json::json;
    let Ok(mut v) = serde_json::from_str::<serde_json::Value>(line) else {
        return json!({ "ok": false, "error": "bad request" });
    };
    let key = v.as_object_mut().and_then(|o| o.remove("key"));
    if !key.as_ref().and_then(|k| k.as_str()).is_some_and(key_ok) {
        return json!({ "ok": false, "error": "not allowed", "version": VERSION });
    }
    match serde_json::from_value::<Req>(v) {
        Ok(req) => handle(req),
        Err(e) => json!({ "ok": false, "error": format!("bad request: {e}") }),
    }
}

fn control_server() {
    match TcpListener::bind(CONTROL_ADDR) {
        Ok(l) => {
            for s in l.incoming().flatten() {
                thread::spawn(move || serve_control(s));
            }
        }
        Err(e) => log(&format!("control port busy: {e}")),
    }
}

// ---------- sinkhole: where blocked sites land ----------

static SINK_PORTS: Mutex<Vec<String>> = Mutex::new(Vec::new());

fn sinkhole_ports() -> Vec<String> {
    SINK_PORTS.lock().unwrap().clone()
}

fn serve_sink(mut stream: TcpStream, tls: bool) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let mut buf = [0u8; 4096];
    // Peek, so the TLS layer can still read the ClientHello itself.
    let n = if tls { stream.peek(&mut buf).unwrap_or(0) } else { stream.read(&mut buf).unwrap_or(0) };
    let data = &buf[..n];
    let host = if tls { sni::server_name(data) } else { sni::http_host(data) };
    let Some(h) = host.filter(|h| is_blocked(h)) else { return };
    // YouTube stays usable for studying: the Guard passes it through with the distractions taken out.
    if tls && ytproxy::is_youtube(&h) {
        ytproxy::serve(stream, &h, || state().lock().unwrap().saved.until.saturating_sub(now()));
        return;
    }
    // Only someone opening the site counts as an attempt, not trackers or embeds on other pages.
    let left = state().lock().unwrap().saved.until.saturating_sub(now());
    if tls {
        if page::serve_tls(stream, &h, left) {
            record_attempt(h.clone());
        }
    } else {
        if page::is_page_visit(data) {
            record_attempt(h.clone());
        }
        let _ = stream.write_all(&page::response(&h, left));
    }
}

fn sinkhole(addr: &'static str, tls: bool) {
    match TcpListener::bind(addr) {
        Ok(l) => {
            SINK_PORTS.lock().unwrap().push(addr.to_string());
            for s in l.incoming().flatten() {
                thread::spawn(move || serve_sink(s, tls));
            }
        }
        Err(e) => log(&format!("sinkhole {addr} not available: {e}")),
    }
}

// ---------- running ----------

/// Starts every worker thread. Returns a flag that stops the ticker.
pub fn start_workers() -> Arc<AtomicBool> {
    // Pick up where we left off after a restart or crash.
    let saved = load();
    if saved.until > now() {
        state().lock().unwrap().saved = saved.clone();
        let _ = hosts::write_block(&hosts_names(&saved.hosts));
        hosts::flush_dns();
        divert::start(browsers::bases(&saved.hosts));
        page::start(&browsers::bases(&saved.hosts));
        log("resumed a block after restart");
    } else {
        state().lock().unwrap().saved = saved;
        stop_block("startup clean");
    }
    new_control_key();
    let stop = Arc::new(AtomicBool::new(false));
    let s2 = stop.clone();
    thread::spawn(move || ticker(s2));
    thread::spawn(control_server);
    for (addr, tls) in [("127.0.0.1:80", false), ("127.0.0.1:443", true), ("[::1]:80", false), ("[::1]:443", true)] {
        thread::spawn(move || sinkhole(addr, tls));
    }
    log(&format!("guard {VERSION} started"));
    stop
}

pub fn shutdown(stop: &AtomicBool) {
    stop.store(true, Ordering::Relaxed);
    stop_block("guard stopping");
    log("guard stopped");
}

fn main() {
    let arg = std::env::args().nth(1).unwrap_or_default();
    let result: Result<(), String> = match arg.as_str() {
        "run" => {
            let stop = start_workers();
            println!("Study Shrub Guard {VERSION} running on {CONTROL_ADDR}. Press Ctrl+C to stop.");
            loop {
                thread::sleep(Duration::from_secs(3600));
                if stop.load(Ordering::Relaxed) {
                    break;
                }
            }
            Ok(())
        }
        #[cfg(windows)]
        "service" => service::run(),
        #[cfg(windows)]
        "install" => service::install(),
        #[cfg(windows)]
        "uninstall" => service::uninstall(),
        _ => {
            println!("Study Shrub Guard {VERSION}\nusage: lockin-guard install | uninstall | run");
            Ok(())
        }
    };
    if let Err(e) = result {
        log(&format!("error: {e}"));
        eprintln!("{e}");
        std::process::exit(1);
    }
}

#[cfg(windows)]
mod service {
    use super::*;
    use std::ffi::OsString;
    use std::sync::mpsc;
    use windows_service::service::{
        ServiceAccess, ServiceControl, ServiceControlAccept, ServiceErrorControl, ServiceExitCode, ServiceInfo,
        ServiceStartType, ServiceState, ServiceStatus, ServiceType,
    };
    use windows_service::service_control_handler::{self, ServiceControlHandlerResult};
    use windows_service::service_manager::{ServiceManager, ServiceManagerAccess};
    use windows_service::{define_windows_service, service_dispatcher};

    pub const NAME: &str = "LockInGuard";

    define_windows_service!(ffi_service_main, service_main);

    pub fn run() -> Result<(), String> {
        service_dispatcher::start(NAME, ffi_service_main).map_err(|e| e.to_string())
    }

    fn service_main(_args: Vec<OsString>) {
        if let Err(e) = run_service() {
            log(&format!("service failed: {e}"));
        }
    }

    fn status(state: ServiceState) -> ServiceStatus {
        ServiceStatus {
            service_type: ServiceType::OWN_PROCESS,
            current_state: state,
            controls_accepted: if state == ServiceState::Running {
                ServiceControlAccept::STOP | ServiceControlAccept::SHUTDOWN
            } else {
                ServiceControlAccept::empty()
            },
            exit_code: ServiceExitCode::Win32(0),
            checkpoint: 0,
            wait_hint: Duration::from_secs(5),
            process_id: None,
        }
    }

    fn run_service() -> windows_service::Result<()> {
        let (tx, rx) = mpsc::channel();
        let handler = move |ev| match ev {
            ServiceControl::Stop | ServiceControl::Shutdown => {
                let _ = tx.send(());
                ServiceControlHandlerResult::NoError
            }
            ServiceControl::Interrogate => ServiceControlHandlerResult::NoError,
            _ => ServiceControlHandlerResult::NotImplemented,
        };
        let handle = service_control_handler::register(NAME, handler)?;
        handle.set_service_status(status(ServiceState::Running))?;
        let stop = start_workers();
        let _ = rx.recv();
        handle.set_service_status(status(ServiceState::StopPending))?;
        shutdown(&stop);
        handle.set_service_status(status(ServiceState::Stopped))?;
        Ok(())
    }

    fn install_dir() -> PathBuf {
        let pf = std::env::var_os("ProgramFiles").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("C:\\Program Files"));
        pf.join("Lock In Guard")
    }

    fn wait_for(svc: &windows_service::service::Service, want: ServiceState) {
        for _ in 0..50 {
            if svc.query_status().map(|s| s.current_state == want).unwrap_or(true) {
                return;
            }
            thread::sleep(Duration::from_millis(200));
        }
    }

    /// Copies the Guard to Program Files (so only admins can change the file Windows runs as SYSTEM),
    /// then registers and starts it. Running it again updates an existing install.
    pub fn install() -> Result<(), String> {
        let e = |x: windows_service::Error| x.to_string();
        let manager = ServiceManager::local_computer(None::<&str>, ServiceManagerAccess::CONNECT | ServiceManagerAccess::CREATE_SERVICE)
            .map_err(|x| format!("needs admin: {x}"))?;
        let access = ServiceAccess::QUERY_STATUS | ServiceAccess::START | ServiceAccess::STOP | ServiceAccess::CHANGE_CONFIG;
        let existing = manager.open_service(NAME, access).ok();
        if let Some(svc) = &existing {
            let _ = svc.stop();
            wait_for(svc, ServiceState::Stopped);
        }
        let dir = install_dir();
        std::fs::create_dir_all(&dir).map_err(|x| x.to_string())?;
        let dest = dir.join("lockin-guard.exe");
        let me = std::env::current_exe().map_err(|x| x.to_string())?;
        if me != dest {
            std::fs::copy(&me, &dest).map_err(|x| format!("copy failed: {x}"))?;
        }
        // The packet filter driver for the name layer travels with the Guard. If it's in use
        // (an identical copy is already loaded), keeping the old file is fine.
        for f in ["WinDivert.dll", "WinDivert64.sys"] {
            let src = me.with_file_name(f);
            if src.exists() && src != dir.join(f) {
                if let Err(x) = std::fs::copy(&src, dir.join(f)) {
                    log(&format!("could not copy {f}: {x}"));
                }
            }
        }
        let info = ServiceInfo {
            name: NAME.into(),
            display_name: "Study Shrub Guard".into(),
            service_type: ServiceType::OWN_PROCESS,
            start_type: ServiceStartType::AutoStart,
            error_control: ServiceErrorControl::Normal,
            executable_path: dest,
            launch_arguments: vec!["service".into()],
            dependencies: vec![],
            account_name: None, // LocalSystem
            account_password: None,
        };
        let svc = match existing {
            Some(svc) => {
                svc.change_config(&info).map_err(e)?;
                svc
            }
            None => manager.create_service(&info, access).map_err(e)?,
        };
        browsers::prepare();
        let _ = svc.set_description("Blocks distracting sites and closes games during Study Shrub focus rounds.");
        svc.start::<&str>(&[]).map_err(e)?;
        wait_for(&svc, ServiceState::Running);
        println!("Study Shrub Guard installed and running.");
        Ok(())
    }

    pub fn uninstall() -> Result<(), String> {
        let manager = ServiceManager::local_computer(None::<&str>, ServiceManagerAccess::CONNECT)
            .map_err(|x| format!("needs admin: {x}"))?;
        let svc = manager
            .open_service(NAME, ServiceAccess::QUERY_STATUS | ServiceAccess::STOP | ServiceAccess::DELETE)
            .map_err(|x| x.to_string())?;
        let _ = svc.stop();
        wait_for(&svc, ServiceState::Stopped);
        svc.delete().map_err(|x| x.to_string())?;
        // Belt and braces: the hosts file is clean even if the service never got to stop itself.
        browsers::clear(&load().touched);
        page::end();
        save(&Saved::default());
        let _ = hosts::clear_block();
        hosts::flush_dns();
        println!("Study Shrub Guard removed.");
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn program_names_are_checked() {
        assert!(valid_exe("VALORANT-Win64-Shipping.exe"));
        assert!(valid_exe("Discord.exe"));
        assert!(!valid_exe("..\\evil.exe"));
        assert!(!valid_exe("C:/Windows/notepad.exe"));
        assert!(!valid_exe("*.exe"));
        assert!(!valid_exe("notepad"));
        let ok = closable_names(&["Discord.exe".into(), "lsass.exe".into(), "SVCHOST.EXE".into(), "discord.exe".into(), "explorer.exe".into(), "lock-in.exe".into()]);
        assert_eq!(ok, vec!["Discord.exe".to_string()]);
    }

    #[test]
    fn requests_need_the_key() {
        *key_slot().lock().unwrap() = "ab".repeat(32);
        let r = reply_to(r#"{"cmd":"games"}"#);
        assert_eq!(r["ok"], false);
        assert_eq!(r["error"], "not allowed");
        let r = reply_to(r#"{"cmd":"games","key":"nope"}"#);
        assert_eq!(r["error"], "not allowed");
        let r = reply_to(&format!(r#"{{"cmd":"games","key":"{}"}}"#, "ab".repeat(32)));
        assert_eq!(r["ok"], true);
        // no key at all (it could not be made) refuses everything, even an empty guess
        *key_slot().lock().unwrap() = String::new();
        assert_eq!(reply_to(r#"{"cmd":"games","key":""}"#)["error"], "not allowed");
    }

    #[test]
    fn huge_or_odd_blocks_are_refused() {
        let many: Vec<String> = (0..MAX_SITES + 1).map(|i| format!("site{i}.com")).collect();
        assert!(start_block(&many, 25.0, &[]).is_err());
        assert!(start_block(&["example.com".into()], f64::NAN, &[]).is_err());
    }
}
