//! Lock In desktop app, phase 0 test build.
//!
//! This build exists to prove three things on a real Windows PC before the real app is built:
//!   1. The camera and MediaPipe work inside the app's WebView2 window, without a prompt every time.
//!   2. Lock In Guard can block sites in every browser.
//!   3. Lock In Guard can close games.
//!
//! Camera plan step 1 adds the camera speed test, run by the separate camera worker
//! (`lockin-camera.exe`, see ../camera), which has no network code. Step 2 adds the live camera
//! check (see ../live), read by this process so it keeps going while the window is minimised.

mod licence;

use serde_json::Value;
use std::io::{BufRead, BufReader, Write};
use std::net::{SocketAddr, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{Manager, WindowEvent};

/// Lets the app's own page see camera names without opening a camera first. Chromium only names
/// cameras once the page has camera permission, and asking for any camera to get it could open the
/// webcam under NVIDIA Broadcast and knock Broadcast off it. So the permission is saved for the
/// app's own origin up front (WebView2 profile setting), for the camera only.
#[cfg(windows)]
fn allow_camera_for_page(w: &tauri::WebviewWindow) {
    let origin = match w.url() {
        Ok(u) => u.origin().ascii_serialization(),
        Err(_) => return,
    };
    let _ = w.with_webview(move |pw| {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2Profile4, ICoreWebView2_13, COREWEBVIEW2_PERMISSION_KIND_CAMERA,
            COREWEBVIEW2_PERMISSION_STATE_ALLOW,
        };
        use webview2_com::SetPermissionStateCompletedHandler;
        use windows::core::{Interface, HSTRING};
        // SAFETY: WebView2 calls on the window's own thread, which with_webview runs us on.
        unsafe {
            let Ok(core) = pw.controller().CoreWebView2() else { return };
            let Ok(c13) = core.cast::<ICoreWebView2_13>() else { return };
            let Ok(profile) = c13.Profile() else { return };
            let Ok(p4) = profile.cast::<ICoreWebView2Profile4>() else { return };
            let done = SetPermissionStateCompletedHandler::create(Box::new(|_| Ok(())));
            let _ = p4.SetPermissionState(
                COREWEBVIEW2_PERMISSION_KIND_CAMERA,
                &HSTRING::from(origin.as_str()),
                COREWEBVIEW2_PERMISSION_STATE_ALLOW,
                &done,
            );
        }
    });
}

const GUARD_ADDR: &str = "127.0.0.1:47822";

/// What the page may ask the Guard to do. Anything else is refused here, before it leaves the app.
const GUARD_CMDS: &[&str] = &["status", "block", "unblock", "apps", "games"];

/// The Guard's control key: a random secret it writes into its admin-only data folder each time it
/// starts. Read fresh for every request, and added here so the page itself never sees it.
fn guard_key() -> Option<String> {
    let base = std::env::var_os("ProgramFiles")?;
    let p = std::path::PathBuf::from(base).join("Lock In Guard").join("data").join("control.key");
    let k = std::fs::read_to_string(p).ok()?.trim().to_string();
    (k.len() == 64 && k.bytes().all(|b| b.is_ascii_hexdigit())).then_some(k)
}

/// How long the Guard gets to answer. It has "how is it going" ready at once. Blocking looks sites up
/// and rewrites the hosts file, and unblocking can have to wait for that.
fn guard_patience(cmd: &str) -> Duration {
    Duration::from_secs(match cmd {
        "status" => 3,
        "block" | "unblock" => 30,
        _ => 10,
    })
}

const NO_LICENCE: &str = "New rounds need a licence. You can put your key in under Settings, About.";

/// Sends one request to the Guard and returns its reply. Off the main thread: that one draws and
/// moves the window, so waiting there would freeze the app.
#[tauri::command]
async fn guard(app: tauri::AppHandle, req: Value) -> Result<Value, String> {
    let addr: SocketAddr = GUARD_ADDR.parse().unwrap();
    tauri::async_runtime::spawn_blocking(move || {
        // Something else answering in the Guard's place could say sites are blocked when they aren't, and
        // would be handed the control key. If Windows can't tell, the Guard gets the benefit of the doubt.
        if lockin_peer::is_service("LockInGuard", addr.port()) == Some(false) {
            return Err("not running".to_string());
        }
        if req["cmd"] == "block" && !licence::allowed(&app) {
            return Err(NO_LICENCE.into());
        }
        ask_guard(addr, req)
    })
        .await
        .map_err(|e| e.to_string())?
}

fn ask_guard(addr: SocketAddr, mut req: Value) -> Result<Value, String> {
    let obj = req.as_object_mut().ok_or("bad request")?;
    let patience = match obj.get("cmd").and_then(|c| c.as_str()) {
        Some(c) if GUARD_CMDS.contains(&c) => guard_patience(c),
        _ => return Err("not allowed".into()),
    };
    obj.remove("key");
    if let Some(k) = guard_key() {
        obj.insert("key".into(), Value::String(k));
    }
    let mut s = TcpStream::connect_timeout(&addr, Duration::from_millis(800))
        .map_err(|_| "not running".to_string())?;
    s.set_read_timeout(Some(patience)).ok();
    s.set_write_timeout(Some(patience)).ok();
    writeln!(s, "{req}").map_err(|e| e.to_string())?;
    let mut line = String::new();
    BufReader::new(s)
        .read_line(&mut line)
        .map_err(|_| "The Guard took too long to answer.".to_string())?;
    serde_json::from_str(&line).map_err(|e| format!("bad reply: {e}"))
}

/// Runs the bundled Guard through the Windows admin prompt: "install" (keeps the mode it has, or
/// starts in normal), "normal", "strong" or "uninstall".
#[tauri::command]
async fn guard_setup(app: tauri::AppHandle, action: String) -> Result<String, String> {
    let args = match action.as_str() {
        "install" => "install",
        "normal" => "install normal",
        "strong" => "install strong",
        "uninstall" => "uninstall",
        _ => return Err("unknown action".into()),
    };
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let guard = exe.with_file_name(if cfg!(windows) {
        "lockin-guard.exe"
    } else {
        "lockin-guard"
    });
    if !guard.exists() {
        return Err(format!(
            "Guard not found next to the app ({})",
            guard.display()
        ));
    }
    let beside = guard.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    if action == "strong" {
        driver::fetch(&app.package_info().version.to_string(), &beside).await?;
    }
    let done = tauri::async_runtime::spawn_blocking(move || elevated::run(&guard, args))
        .await
        .map_err(|e| e.to_string())?;
    driver::tidy(&beside);
    done
}

/// Strong mode's network driver. The app doesn't come with it, so it is never on the PC of someone
/// who hasn't chosen strong mode: it is downloaded from this version's own release when they do.
/// Only the exact files we ship are kept, and the Guard checks them again before it installs them.
mod driver {
    use std::path::Path;
    use std::time::Duration;

    const FILES: [&str; 2] = ["WinDivert.dll", "WinDivert64.sys"];
    const SUMS: &str = include_str!("../../guard/windivert/SHA256SUMS");
    /// Both files are under 100 KB.
    const MAX: usize = 1024 * 1024;

    fn genuine(name: &str, bytes: &[u8]) -> bool {
        let sum: String = ring::digest::digest(&ring::digest::SHA256, bytes)
            .as_ref()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect();
        SUMS.lines()
            .filter_map(|l| l.split_once("  "))
            .any(|(want, n)| n.trim() == name && want == sum)
    }

    fn have(folder: &Path, name: &str) -> bool {
        std::fs::read(folder.join(name)).is_ok_and(|b| genuine(name, &b))
    }

    pub async fn fetch(version: &str, beside: &Path) -> Result<(), String> {
        let installed = std::env::var_os("ProgramFiles")
            .map(|p| Path::new(&p).join("Lock In Guard"))
            .unwrap_or_default();
        for name in FILES {
            if have(&installed, name) || have(beside, name) {
                continue;
            }
            let bytes = get(&format!(
                "https://github.com/Aztr1xX/lock-in/releases/download/desktop-v{version}/{name}"
            ))
            .await
            .map_err(|_| {
                "Strong mode's extra part couldn't be downloaded. Check your connection and try again. Nothing was changed.".to_string()
            })?;
            if !genuine(name, &bytes) {
                return Err("The download wasn't the file it should be, so it was thrown away. Nothing was changed.".into());
            }
            std::fs::write(beside.join(name), bytes).map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    async fn get(url: &str) -> Result<Vec<u8>, reqwest::Error> {
        let mut r = reqwest::Client::builder()
            .timeout(Duration::from_secs(60))
            .https_only(true)
            .build()?
            .get(url)
            .send()
            .await?
            .error_for_status()?;
        let mut out = vec![];
        while let Some(part) = r.chunk().await? {
            out.extend_from_slice(&part);
            if out.len() > MAX {
                break; // far too big to be ours; the check that follows refuses it
            }
        }
        Ok(out)
    }

    /// The Guard has its own copy by now, so none is left lying next to the app.
    pub fn tidy(beside: &Path) {
        for name in FILES {
            let _ = std::fs::remove_file(beside.join(name));
        }
    }
}

/// Your saved game (see ../savefile): sealed files in the app's own data folder with daily backups,
/// and backup files locked with a password. The page never sees a path or picks one: the Windows
/// file window opens here.
mod save {
    use lockin_savefile::{backup, Copy, Read, Saves};
    use std::sync::Mutex;
    use tauri::Manager;
    use tauri_plugin_dialog::DialogExt;

    /// One read or write at a time.
    static BUSY: Mutex<()> = Mutex::new(());

    /// Waits for a write that has begun, so quitting never cuts one off.
    pub fn finish_writing() {
        drop(BUSY.lock());
    }

    /// Reading and writing files can be slow (a busy disk, an antivirus), so it happens off the main
    /// thread, which keeps the window alive. The page sends its writes one at a time, in order (see
    /// src/game/disk.ts).
    async fn off_main<R: Send + 'static>(app: tauri::AppHandle, f: impl FnOnce(&Saves) -> Result<R, String> + Send + 'static) -> Result<R, String> {
        tauri::async_runtime::spawn_blocking(move || with(&app, f)).await.map_err(|e| e.to_string())?
    }

    fn with<R>(app: &tauri::AppHandle, f: impl FnOnce(&Saves) -> Result<R, String>) -> Result<R, String> {
        let _one = BUSY.lock().unwrap_or_else(|e| e.into_inner());
        let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("save");
        f(&Saves::new(dir)?)
    }

    #[tauri::command]
    pub async fn save_read(app: tauri::AppHandle) -> Result<Read, String> {
        off_main(app, move |s| Ok(s.read())).await
    }
    #[tauri::command]
    pub async fn save_write(app: tauri::AppHandle, data: String) -> Result<(), String> {
        off_main(app, move |s| s.write(&data)).await
    }
    #[tauri::command]
    pub async fn save_copies(app: tauri::AppHandle) -> Result<Vec<Copy>, String> {
        off_main(app, move |s| Ok(s.copies())).await
    }
    #[tauri::command]
    pub async fn save_copy(app: tauri::AppHandle, id: String) -> Result<String, String> {
        off_main(app, move |s| s.copy(&id)).await
    }
    #[tauri::command]
    pub async fn save_keep(app: tauri::AppHandle) -> Result<(), String> {
        off_main(app, move |s| s.keep()).await
    }
    #[tauri::command]
    pub async fn save_set_aside(app: tauri::AppHandle) -> Result<(), String> {
        off_main(app, move |s| s.set_aside()).await
    }

    const KIND: &str = "Study Shrub backup";
    const MAX_FILE: u64 = 40 * 1024 * 1024;

    /// Asks where to put a backup file and writes it. The file's name, or None if they cancelled.
    #[tauri::command]
    pub async fn backup_export(app: tauri::AppHandle, password: String) -> Result<Option<String>, String> {
        tauri::async_runtime::spawn_blocking(move || {
            let data = with(&app, |s| s.current())?;
            let locked = backup::lock(&data, &password)?;
            let picked = app.dialog().file().set_title("Save your backup").add_filter(KIND, &["shrub"]).set_file_name("Study Shrub backup.shrub").blocking_save_file();
            let Some(p) = picked else { return Ok(None) };
            let p = p.into_path().map_err(|e| e.to_string())?;
            std::fs::write(&p, &locked).map_err(|e| format!("The backup couldn't be saved there. {e}"))?;
            // read back, so "saved" means it opens
            let back = std::fs::read(&p).map_err(|e| e.to_string())?;
            if back != locked {
                return Err("The backup didn't save properly. Try another folder.".into());
            }
            Ok(Some(p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()))
        })
        .await
        .map_err(|e| e.to_string())?
    }

    /// Asks for a backup file and opens it. The save inside, or None if they cancelled.
    #[tauri::command]
    pub async fn backup_import(app: tauri::AppHandle, password: String) -> Result<Option<String>, String> {
        tauri::async_runtime::spawn_blocking(move || {
            let picked = app.dialog().file().set_title("Open a backup").add_filter(KIND, &["shrub"]).blocking_pick_file();
            let Some(p) = picked else { return Ok(None) };
            let p = p.into_path().map_err(|e| e.to_string())?;
            if std::fs::metadata(&p).map_err(|e| e.to_string())?.len() > MAX_FILE {
                return Err("That isn't a Study Shrub backup.".into());
            }
            let file = std::fs::read(&p).map_err(|e| format!("That file couldn't be read. {e}"))?;
            backup::unlock(&file, &password).map(Some)
        })
        .await
        .map_err(|e| e.to_string())?
    }
}

// ---------- the test tools: none of this is in the version for sale (see build.rs) ----------

/// Only one speed test at a time: it uses every core it can get.
#[cfg(not(sold))]
static BENCH_RUNNING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Runs the camera speed test in the camera worker. The frame (PNG bytes) arrives in memory and
/// is handed to the worker through a pipe, so it never touches the disk. Progress is sent to the
/// window as "camera-bench" events; the result comes back as the reply.
#[cfg(not(sold))]
#[tauri::command]
async fn camera_bench(
    app: tauri::AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<Value, String> {
    use std::sync::atomic::Ordering;
    let frame = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        _ => return Err("The speed test needs a camera picture.".into()),
    };
    drop(request);
    let (worker, models) = live::paths(&app)?;
    if BENCH_RUNNING.swap(true, Ordering::SeqCst) {
        return Err("A speed test is already running.".into());
    }
    let result = tauri::async_runtime::spawn_blocking(move || {
        camera_worker::bench(&app, &worker, &models, frame)
    })
    .await
    .map_err(|e| e.to_string());
    BENCH_RUNNING.store(false, Ordering::SeqCst);
    result?
}

#[cfg(not(sold))]
mod camera_worker {
    use lockin_live::worker::Process;
    use serde_json::{json, Value};
    use std::path::Path;
    use std::time::Duration;
    use tauri::Emitter;

    pub fn bench(
        app: &tauri::AppHandle,
        worker: &Path,
        models: &Path,
        frame: Vec<u8>,
    ) -> Result<Value, String> {
        let models_arg = models.to_string_lossy().to_string();
        let mut p = Process::start(worker, &["bench", "--models", &models_arg])?;
        let sandbox = json!(p.sandbox);
        p.write(&frame)?;
        p.close_input();
        let mut result: Option<Value> = None;
        let mut error: Option<String> = None;
        // The first answer can take a while (loading every model); later ones come quickly.
        match p.next(Duration::from_secs(300)) {
            Ok(v) => handle(app, v, &mut result, &mut error),
            Err(e) => error = Some(e),
        }
        for v in p.rest() {
            handle(app, v, &mut result, &mut error);
        }
        let status = p.wait();
        match (result, error) {
            (Some(mut r), _) => {
                r["sandbox"] = sandbox;
                Ok(r)
            }
            (None, Some(e)) => Err(e),
            (None, None) => {
                let tail = p.stderr_tail();
                Err(format!(
                    "The camera worker stopped ({status}){}",
                    if tail.is_empty() {
                        String::new()
                    } else {
                        format!(": {tail}")
                    }
                ))
            }
        }
    }

    fn handle(
        app: &tauri::AppHandle,
        v: Value,
        result: &mut Option<Value>,
        error: &mut Option<String>,
    ) {
        match v["type"].as_str() {
            Some("progress") => {
                let _ = app.emit("camera-bench", &v);
            }
            Some("result") => *result = Some(v),
            Some("error") => *error = v["message"].as_str().map(str::to_string),
            _ => {}
        }
    }
}

/// The live camera check (camera plan, step 2): the camera is read by this process, frames go to
/// the sandboxed worker, and the results go to the window as "camera-live" events. It keeps
/// running with the window minimised or hidden in the tray.
mod live {
    use lockin_capture::CameraInfo;
    use lockin_live::peek::{self, Peek};
    use lockin_live::rules::Settings;
    use lockin_live::session::{Options, RoundPlan, Session};
    use serde::Deserialize;
    use serde_json::{json, Value};
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Mutex;
    use tauri::{Emitter, Manager};

    static SESSION: Mutex<Option<Session>> = Mutex::new(None);
    static PEEK: Mutex<Option<Peek>> = Mutex::new(None);
    /// Whether the window is minimised or hidden in the tray. Kept up to date from window events
    /// on the main thread, so the camera thread never has to ask the window (and wait on it).
    pub static HIDDEN: AtomicBool = AtomicBool::new(false);

    pub fn paths(app: &tauri::AppHandle) -> Result<(PathBuf, PathBuf), String> {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let worker = exe.with_file_name(if cfg!(windows) {
            "lockin-camera.exe"
        } else {
            "lockin-camera"
        });
        let models = app
            .path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("models");
        if !worker.exists() || !models.join("manifest.json").exists() {
            return Err(
                "The camera models aren't installed. Reinstall Study Shrub from the latest release."
                    .into(),
            );
        }
        Ok((worker, models))
    }

    #[tauri::command]
    pub async fn camera_list() -> Result<Value, String> {
        // Windows can take a moment to look for cameras
        tauri::async_runtime::spawn_blocking(find_cameras).await.map_err(|e| e.to_string())?
    }

    fn find_cameras() -> Result<Value, String> {
        let all = lockin_capture::list().map_err(|e| e.to_string())?;
        let safe = peek::safe_to_open(&all);
        Ok(json!(all
            .iter()
            .map(|c| json!({ "name": c.name, "id": c.id, "broadcast": peek::is_broadcast(&c.name), "auto": safe.contains(c) }))
            .collect::<Vec<_>>()))
    }

    /// The full checks whose models are all installed, fastest-first as listed in the manifest.
    #[tauri::command]
    pub fn camera_checks(app: tauri::AppHandle) -> Result<Value, String> {
        let (_, models) = paths(&app)?;
        let m: Value = serde_json::from_slice(
            &std::fs::read(models.join("manifest.json")).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        let have = |id: &str| {
            m["models"]
                .as_array()
                .into_iter()
                .flatten()
                .find(|x| x["id"] == id)
                .and_then(|x| x["file"].as_str())
                .is_some_and(|f| models.join(f).exists())
        };
        let ok: Vec<&str> = m["checks"]
            .as_array()
            .into_iter()
            .flatten()
            .filter(|c| {
                ["frame", "hands", "pose"]
                    .iter()
                    .all(|k| c[k].as_str().is_some_and(|id| have(id)))
            })
            .filter_map(|c| c["name"].as_str())
            .collect();
        Ok(json!(ok))
    }

    #[derive(Deserialize)]
    pub struct Start {
        camera_id: String,
        camera_name: String,
        check: String,
        gpu: bool,
        phone: bool,
        #[serde(default = "yes")]
        posture: bool,
        /// A study round of this many minutes: the camera closes when it ends.
        #[serde(default)]
        round_minutes: Option<f64>,
        /// Take time-lapse pictures during the round.
        #[serde(default)]
        #[cfg_attr(sold, allow(dead_code))]
        timelapse: bool,
        /// Camera frames a second blended into the time-lapse (2, 10 or 30).
        #[serde(default)]
        smoothness: Option<f64>,
        /// Checks a second; None picks automatically.
        #[serde(default)]
        check_rate: Option<f64>,
    }

    fn yes() -> bool {
        true
    }

    #[tauri::command]
    pub async fn camera_live_start(app: tauri::AppHandle, opts: Start) -> Result<(), String> {
        let (worker, models) = paths(&app)?;
        if !crate::licence::allowed(&app) {
            return Err(crate::NO_LICENCE.into());
        }
        // One camera user at a time: the picker lets go first.
        PEEK.lock().unwrap().take();
        tauri::async_runtime::spawn_blocking(move || {
            let mut slot = SESSION.lock().unwrap();
            slot.take(); // stops a running session (and waits for its camera to close)
            let o = Options {
                camera_id: opts.camera_id,
                camera_name: opts.camera_name,
                worker,
                models,
                check: opts.check,
                gpu: opts.gpu,
                settings: Settings {
                    phone: opts.phone,
                    posture: opts.posture,
                    ..Settings::default()
                },
                posture_file: app.path().app_local_data_dir().ok().map(|d| d.join("posture.json")),
                round: opts.round_minutes.filter(|m| *m > 0.0).map(|m| RoundPlan {
                    planned_secs: m * 60.0,
                    // the version for sale never keeps a picture, whatever it's asked
                    #[cfg(sold)]
                    timelapse: None,
                    #[cfg(not(sold))]
                    timelapse: opts.timelapse.then(|| {
                        // A new round's pictures replace any that were never made into a video.
                        crate::timelapse::PENDING.lock().unwrap().take();
                        crate::timelapse::PENDING.clone()
                    }),
                    smoothness: opts.smoothness.unwrap_or(10.0).clamp(2.0, 30.0),
                }),
                check_rate: opts.check_rate,
            };
            let emitter = app.clone();
            let hidden = || HIDDEN.load(Ordering::Relaxed);
            *slot = Some(Session::start(
                o,
                move |u| {
                    let _ = emitter.emit("camera-live", &u);
                },
                hidden,
            ));
        })
        .await
        .map_err(|e| e.to_string())
    }

    #[tauri::command]
    pub async fn camera_live_stop() -> Result<(), String> {
        tauri::async_runtime::spawn_blocking(|| {
            SESSION.lock().unwrap().take();
        })
        .await
        .map_err(|e| e.to_string())
    }

    // These two are async so they run off the main thread: the lock can be held for a moment
    // while a session stops.
    #[tauri::command]
    pub async fn camera_live_preview(on: bool) -> Result<(), String> {
        if let Some(s) = SESSION.lock().unwrap().as_ref() {
            s.set_preview(on);
        }
        Ok(())
    }

    /// Pause or carry on with the round. The camera stays on, so carrying on is instant.
    #[tauri::command]
    pub async fn camera_live_pause(on: bool) -> Result<(), String> {
        if let Some(s) = SESSION.lock().unwrap().as_ref() {
            s.set_paused(on);
        }
        Ok(())
    }

    /// "This is how I sit".
    #[tauri::command]
    pub async fn camera_live_posture_here() -> Result<(), String> {
        if let Some(s) = SESSION.lock().unwrap().as_ref() {
            s.set_posture_here();
        }
        Ok(())
    }

    #[tauri::command]
    pub async fn camera_live_running() -> Result<bool, String> {
        Ok(SESSION
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(Session::is_running))
    }

    /// Starts the picker's live tiles for these cameras (ids from camera_list). Stops a running
    /// live check first, since both would want the camera.
    #[tauri::command]
    pub async fn camera_peek_start(
        app: tauri::AppHandle,
        ids: Vec<String>,
        check: Option<String>,
    ) -> Result<(), String> {
        let all = lockin_capture::list().map_err(|e| e.to_string())?;
        let mut cams: Vec<CameraInfo> = all.into_iter().filter(|c| ids.contains(&c.id)).collect();
        // one camera seen only by the web view (it can hand over one camera at a time)
        if let Some(id) = ids.iter().find(|i| lockin_capture::page::is_page(i)) {
            cams.push(CameraInfo { name: String::new(), id: id.clone() });
        }
        let worker = match (paths(&app), check) {
            (Ok((w, m)), Some(c)) => Some((w, m, c)),
            _ => None,
        };
        tauri::async_runtime::spawn_blocking(move || {
            SESSION.lock().unwrap().take();
            let mut slot = PEEK.lock().unwrap();
            slot.take();
            let emitter = app.clone();
            *slot = Some(Peek::start(cams, worker, move |t| {
                let _ = emitter.emit("camera-peek", &t);
            }));
        })
        .await
        .map_err(|e| e.to_string())
    }

    #[tauri::command]
    pub async fn camera_peek_stop() -> Result<(), String> {
        tauri::async_runtime::spawn_blocking(|| {
            PEEK.lock().unwrap().take();
        })
        .await
        .map_err(|e| e.to_string())
    }

    /// A frame from a camera only the web view can see (NVIDIA Broadcast and other DirectShow
    /// cameras). The body is the raw frame: width, height, then RGB rows (lockin_capture::page).
    #[tauri::command]
    pub fn camera_page_frame(request: tauri::ipc::Request<'_>) -> Result<(), String> {
        match request.body() {
            tauri::ipc::InvokeBody::Raw(b) => lockin_capture::page::push(b),
            _ => Err("expected a raw frame".into()),
        }
    }

    /// The web view couldn't open the camera it was asked for.
    #[tauri::command]
    pub fn camera_page_failed(message: String) {
        lockin_capture::page::fail(&message);
    }

    /// Flip every camera's pictures left to right and/or upside down (Settings > Camera).
    #[tauri::command]
    pub fn camera_set_flip(horizontal: bool, vertical: bool) {
        lockin_capture::set_flip(horizontal, vertical);
    }

    /// Tells the window which page camera to open (Some) or to stop (None).
    pub fn page_camera_requests(app: tauri::AppHandle) {
        lockin_capture::page::set_requester(move |id| {
            let _ = app.emit("page-camera", json!({ "id": id }));
        });
    }

    /// Stops the live check and the picker, so something else can open the camera.
    #[cfg_attr(sold, allow(dead_code))]
    pub fn release_camera() {
        PEEK.lock().unwrap().take();
        SESSION.lock().unwrap().take();
    }

    pub fn window_changed(w: &tauri::Window) {
        HIDDEN.store(
            w.is_minimized().unwrap_or(false) || !w.is_visible().unwrap_or(true),
            Ordering::Relaxed,
        );
    }
}

/// Round time-lapses (camera plan, "Time-lapse"). The pictures are held in memory during the
/// round (see ../live/src/timelapse.rs). When it ends, the window turns them into a short video
/// and hands it back here, and it's saved in the app's own folder on this PC, encrypted with
/// Windows (DPAPI) so only your Windows account can open it. Videos delete themselves after 30
/// days unless you press Keep, and only leave the PC if you press Save video.
#[cfg(not(sold))]
mod timelapse {
    use base64::Engine;
    use lockin_live::session::SharedTimeLapse;
    use serde::{Deserialize, Serialize};
    use serde_json::{json, Value};
    use std::path::PathBuf;
    use std::sync::{Arc, LazyLock, Mutex};
    use std::time::{SystemTime, UNIX_EPOCH};
    use tauri::Manager;

    /// The last round's pictures, until the window has made the video (or thrown them away).
    pub static PENDING: LazyLock<SharedTimeLapse> = LazyLock::new(|| Arc::new(Mutex::new(None)));

    const KEEP_DAYS: u64 = 30;

    #[derive(Serialize, Deserialize, Clone)]
    pub struct Meta {
        id: String,
        /// Unix ms when it was saved.
        saved: u64,
        #[serde(default)]
        kept: bool,
        /// Whatever the window wants to remember (round length, focused time, subject...).
        #[serde(default)]
        info: Value,
        #[serde(default)]
        bytes: u64,
    }

    fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
        let d = app
            .path()
            .app_local_data_dir()
            .map_err(|e| e.to_string())?
            .join("timelapse");
        std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
        Ok(d)
    }

    fn now_ms() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_millis() as u64)
    }

    /// Ids are digits only, so they can never point outside the folder.
    fn check_id(id: &str) -> Result<(), String> {
        if id.is_empty() || id.len() > 20 || !id.bytes().all(|b| b.is_ascii_digit()) {
            return Err("Unknown time-lapse.".into());
        }
        Ok(())
    }

    /// What's waiting to be made into a video: size and where each picture sits in the round.
    #[tauri::command]
    pub async fn timelapse_meta() -> Result<Value, String> {
        let slot = PENDING.lock().unwrap();
        Ok(match slot.as_ref() {
            Some(tl) => json!({
                "width": tl.width,
                "height": tl.height,
                "pictures": tl.infos(),
                "skipped_people": tl.skipped_people,
            }),
            None => Value::Null,
        })
    }

    /// Pictures `start..start+count` as base64 JPEGs.
    #[tauri::command]
    pub async fn timelapse_pictures(start: usize, count: usize) -> Result<Vec<String>, String> {
        let slot = PENDING.lock().unwrap();
        let tl = slot.as_ref().ok_or("No time-lapse waiting.")?;
        let b64 = base64::engine::general_purpose::STANDARD;
        Ok(tl
            .pictures
            .iter()
            .skip(start)
            .take(count.min(120))
            .map(|p| b64.encode(&p.jpeg))
            .collect())
    }

    /// Forgets the pictures (after the video is saved, or if you didn't want one).
    #[tauri::command]
    pub async fn timelapse_discard() -> Result<(), String> {
        PENDING.lock().unwrap().take();
        Ok(())
    }

    /// Saves a finished video. The body is a 4-byte little-endian length, that many bytes of JSON
    /// (the `info` to remember), then the MP4.
    #[tauri::command]
    pub async fn timelapse_save(
        app: tauri::AppHandle,
        request: tauri::ipc::Request<'_>,
    ) -> Result<Meta, String> {
        let tauri::ipc::InvokeBody::Raw(body) = request.body() else {
            return Err("Expected the video bytes.".into());
        };
        if body.len() < 4 {
            return Err("Empty video.".into());
        }
        let n = u32::from_le_bytes([body[0], body[1], body[2], body[3]]) as usize;
        let info: Value = body
            .get(4..4 + n)
            .and_then(|j| serde_json::from_slice(j).ok())
            .unwrap_or(Value::Null);
        let video = body.get(4 + n..).ok_or("Empty video.")?;
        if video.is_empty() {
            return Err("Empty video.".into());
        }
        let dir = root(&app)?;
        let mut saved = now_ms();
        // Two saves in the same millisecond can't happen in practice, but don't overwrite.
        while dir.join(format!("{saved}.video")).exists() {
            saved += 1;
        }
        let id = saved.to_string();
        let sealed = seal(video)?;
        let meta = Meta {
            id: id.clone(),
            saved,
            kept: false,
            info,
            bytes: video.len() as u64,
        };
        std::fs::write(dir.join(format!("{id}.video")), sealed).map_err(|e| e.to_string())?;
        std::fs::write(
            dir.join(format!("{id}.json")),
            serde_json::to_vec(&meta).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        PENDING.lock().unwrap().take();
        Ok(meta)
    }

    /// Every saved time-lapse, newest first. Old ones you didn't keep are deleted first.
    #[tauri::command]
    pub async fn timelapse_list(app: tauri::AppHandle) -> Result<Vec<Meta>, String> {
        let dir = root(&app)?;
        let cutoff = now_ms().saturating_sub(KEEP_DAYS * 24 * 3600 * 1000);
        let mut out = Vec::new();
        for e in std::fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
            let p = e.path();
            if p.extension().is_none_or(|x| x != "json") {
                continue;
            }
            let Some(meta) = std::fs::read(&p)
                .ok()
                .and_then(|b| serde_json::from_slice::<Meta>(&b).ok())
            else {
                continue;
            };
            if check_id(&meta.id).is_err() {
                continue;
            }
            let video = dir.join(format!("{}.video", meta.id));
            if !video.exists() {
                let _ = std::fs::remove_file(&p);
                continue;
            }
            if !meta.kept && meta.saved < cutoff {
                let _ = std::fs::remove_file(&video);
                let _ = std::fs::remove_file(&p);
                continue;
            }
            out.push(meta);
        }
        out.sort_by(|a, b| b.saved.cmp(&a.saved));
        Ok(out)
    }

    /// The video's MP4 bytes, decrypted, for the player (or Save video).
    #[tauri::command]
    pub async fn timelapse_open(
        app: tauri::AppHandle,
        id: String,
    ) -> Result<tauri::ipc::Response, String> {
        check_id(&id)?;
        let sealed = std::fs::read(root(&app)?.join(format!("{id}.video")))
            .map_err(|_| "That time-lapse is gone.".to_string())?;
        Ok(tauri::ipc::Response::new(open(&sealed)?))
    }

    #[tauri::command]
    pub async fn timelapse_keep(app: tauri::AppHandle, id: String, keep: bool) -> Result<(), String> {
        check_id(&id)?;
        let p = root(&app)?.join(format!("{id}.json"));
        let mut meta: Meta = serde_json::from_slice(&std::fs::read(&p).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
        meta.kept = keep;
        std::fs::write(&p, serde_json::to_vec(&meta).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())
    }

    #[tauri::command]
    pub async fn timelapse_delete(app: tauri::AppHandle, id: String) -> Result<(), String> {
        check_id(&id)?;
        let dir = root(&app)?;
        let _ = std::fs::remove_file(dir.join(format!("{id}.video")));
        let _ = std::fs::remove_file(dir.join(format!("{id}.json")));
        Ok(())
    }

    /// Encrypts for this Windows account only (DPAPI).
    #[cfg(windows)]
    fn seal(data: &[u8]) -> Result<Vec<u8>, String> {
        dpapi::protect(data)
    }

    #[cfg(windows)]
    fn open(data: &[u8]) -> Result<Vec<u8>, String> {
        dpapi::unprotect(data)
    }

    // Development builds on other systems: no DPAPI, so the bytes are stored as they are.
    #[cfg(not(windows))]
    fn seal(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }

    #[cfg(not(windows))]
    fn open(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.to_vec())
    }

    #[cfg(windows)]
    mod dpapi {
        use windows::Win32::Foundation::{LocalFree, HLOCAL};
        use windows::Win32::Security::Cryptography::{
            CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
        };

        fn blob(data: &[u8]) -> CRYPT_INTEGER_BLOB {
            CRYPT_INTEGER_BLOB {
                cbData: data.len() as u32,
                pbData: data.as_ptr() as *mut u8,
            }
        }

        fn take(out: CRYPT_INTEGER_BLOB) -> Vec<u8> {
            // SAFETY: Windows filled `out` with a buffer it allocated, which we copy and free.
            unsafe {
                let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
                let _ = LocalFree(Some(HLOCAL(out.pbData as _)));
                v
            }
        }

        pub fn protect(data: &[u8]) -> Result<Vec<u8>, String> {
            let input = blob(data);
            let mut out = CRYPT_INTEGER_BLOB::default();
            // SAFETY: `input` points at `data`, which outlives the call.
            unsafe {
                CryptProtectData(
                    &input,
                    windows::core::w!("Study Shrub time-lapse"),
                    None,
                    None,
                    None,
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &mut out,
                )
            }
            .map_err(|e| format!("Couldn't encrypt the time-lapse: {e}"))?;
            Ok(take(out))
        }

        pub fn unprotect(data: &[u8]) -> Result<Vec<u8>, String> {
            let input = blob(data);
            let mut out = CRYPT_INTEGER_BLOB::default();
            // SAFETY: as above.
            unsafe {
                CryptUnprotectData(
                    &input,
                    None,
                    None,
                    None,
                    None,
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &mut out,
                )
            }
            .map_err(|_| {
                "This time-lapse can't be opened (it was saved by another Windows account)."
                    .to_string()
            })?;
            Ok(take(out))
        }
    }
}

/// Your own test clips (camera plan, step 3). Recorded by this process into the app's own data
/// folder on this PC, and played back through the sandboxed worker to score each detector. The
/// worker is only ever handed frames, never files, and nothing is uploaded.
#[cfg(not(sold))]
mod clips {
    use lockin_capture::Stream;
    use lockin_live::clips::{self, SPECS};
    use lockin_live::rules::Settings;
    use serde_json::{json, Value};
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::Duration;
    use tauri::{Emitter, Manager};

    static STOP: AtomicBool = AtomicBool::new(false);
    static BUSY: AtomicBool = AtomicBool::new(false);

    fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
        Ok(app
            .path()
            .app_local_data_dir()
            .map_err(|e| e.to_string())?
            .join("test-clips"))
    }

    /// Clears BUSY however the job ends.
    struct Busy;
    impl Busy {
        fn take() -> Result<Busy, String> {
            if BUSY.swap(true, Ordering::SeqCst) {
                return Err("Already recording or scoring.".into());
            }
            STOP.store(false, Ordering::SeqCst);
            Ok(Busy)
        }
    }
    impl Drop for Busy {
        fn drop(&mut self) {
            BUSY.store(false, Ordering::SeqCst);
        }
    }

    /// Every clip with its instructions, and the recording if there is one.
    #[tauri::command]
    pub fn clips_list(app: tauri::AppHandle) -> Result<Value, String> {
        let dir = root(&app)?;
        let have = clips::list(&dir);
        Ok(json!({
            "folder": dir.to_string_lossy(),
            "clips": SPECS.iter().map(|s| json!({ "spec": s, "recorded": have.iter().find(|m| m.id == s.id) })).collect::<Vec<_>>(),
        }))
    }

    /// Records one clip from this camera. Stops the live check and the picker first, since they'd
    /// want the camera too. Sends "clip-progress" with a small preview after every frame.
    #[tauri::command]
    pub async fn clip_record(
        app: tauri::AppHandle,
        id: String,
        camera_id: String,
        camera_name: String,
    ) -> Result<Value, String> {
        let spec = clips::spec(&id).ok_or("no such clip")?;
        let dir = root(&app)?;
        let busy = Busy::take()?;
        tauri::async_runtime::spawn_blocking(move || {
            let _busy = busy;
            super::live::release_camera();
            let stream = Stream::open(&camera_id, 640, 480).map_err(|e| e.to_string())?;
            // A three-second countdown with the picture showing, so you can get in place. Not saved.
            let total = spec.secs as usize * 2;
            for i in 0..6 {
                if STOP.load(Ordering::SeqCst) {
                    return Err("Stopped".to_string());
                }
                let t = std::time::Instant::now();
                let f = stream.frame(Duration::from_secs(3)).map_err(|e| e.to_string())?;
                let _ = app.emit("clip-progress", json!({ "id": spec.id, "done": 0, "total": total, "count": 3 - i / 2, "preview": lockin_live::session::jpeg(&f) }));
                std::thread::sleep(Duration::from_millis(500).saturating_sub(t.elapsed()));
            }
            let last = std::cell::RefCell::new(None);
            let meta = clips::record(
                &dir,
                spec,
                &camera_name,
                || {
                    let f = stream.frame(Duration::from_secs(3)).map_err(|e| e.to_string())?;
                    *last.borrow_mut() = lockin_live::session::jpeg(&f);
                    Ok(f)
                },
                |done, total| {
                    let _ = app.emit("clip-progress", json!({ "id": spec.id, "done": done, "total": total, "count": 0, "preview": last.borrow_mut().take() }));
                },
                &|| STOP.load(Ordering::SeqCst),
            )?;
            Ok(json!(meta))
        })
        .await
        .map_err(|e| e.to_string())?
    }

    /// Stops a recording (nothing is kept) or a scoring run.
    #[tauri::command]
    pub fn clips_stop() {
        STOP.store(true, Ordering::SeqCst);
    }

    /// Deletes one clip, or all of them when `id` is missing.
    #[tauri::command]
    pub fn clips_delete(app: tauri::AppHandle, id: Option<String>) -> Result<(), String> {
        if BUSY.load(Ordering::SeqCst) {
            return Err("Wait for the recording or scoring to finish.".into());
        }
        clips::delete(&root(&app)?, id.as_deref())
    }

    /// Plays every recorded clip through each detector and returns how each did. Sends
    /// "clip-score-progress" after each clip.
    #[tauri::command]
    pub async fn clips_score(
        app: tauri::AppHandle,
        checks: Vec<String>,
        gpu: bool,
        phone: bool,
    ) -> Result<Value, String> {
        let (worker, models) = super::live::paths(&app)?;
        let dir = root(&app)?;
        let busy = Busy::take()?;
        tauri::async_runtime::spawn_blocking(move || {
            let _busy = busy;
            let settings = Settings {
                phone,
                ..Settings::default()
            };
            let out = clips::score(
                &dir,
                &worker,
                &models,
                &checks,
                gpu,
                settings,
                |check, clip, done, total| {
                    let _ = app.emit(
                        "clip-score-progress",
                        json!({ "check": check, "clip": clip, "done": done, "total": total }),
                    );
                    !STOP.load(Ordering::SeqCst)
                },
            )?;
            Ok(json!(out))
        })
        .await
        .map_err(|e| e.to_string())?
    }
}

#[tauri::command]
fn about(app: tauri::AppHandle) -> Value {
    serde_json::json!({
        "app": app.package_info().version.to_string(),
        "dir": install_dir().map(|d| d.display().to_string()),
        "webview": tauri::webview_version().unwrap_or_else(|_| "unknown".into()),
        "os": std::env::consts::OS,
    })
}

/// The updater, told to install over THIS copy of the app. Without /D the installer picks the
/// folder from the registry (the last install), so a second copy (an old shortcut or pin pointing
/// somewhere else) would never be updated and would keep opening an old version with an old icon.
/// NSIS wants /D last and unquoted, even with spaces; the updater adds our arguments last.
fn updater_plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R, tauri_plugin_updater::Config> {
    let mut b = tauri_plugin_updater::Builder::new();
    if let Some(dir) = install_dir() {
        b = b.installer_arg(format!("/D={}", dir.display()));
    }
    b.build()
}

/// The folder this copy was installed into, if it looks like an installed copy (the installer
/// leaves uninstall.exe beside the app). None for development builds.
fn install_dir() -> Option<std::path::PathBuf> {
    let dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
    let s = dir.to_string_lossy();
    (dir.join("uninstall.exe").exists() && !s.contains('"')).then_some(dir)
}

#[cfg(windows)]
mod elevated {
    use std::os::windows::ffi::OsStrExt;
    use std::path::Path;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{CloseHandle, WAIT_OBJECT_0};
    use windows::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};
    use windows::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    use windows::Win32::UI::WindowsAndMessaging::SW_HIDE;

    fn wide(s: &std::ffi::OsStr) -> Vec<u16> {
        s.encode_wide().chain(std::iter::once(0)).collect()
    }

    pub fn run(exe: &Path, arg: &str) -> Result<String, String> {
        let verb = wide("runas".as_ref());
        let file = wide(exe.as_os_str());
        let params = wide(arg.as_ref());
        let mut info = SHELLEXECUTEINFOW {
            cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
            fMask: SEE_MASK_NOCLOSEPROCESS,
            lpVerb: PCWSTR(verb.as_ptr()),
            lpFile: PCWSTR(file.as_ptr()),
            lpParameters: PCWSTR(params.as_ptr()),
            nShow: SW_HIDE.0,
            ..Default::default()
        };
        unsafe {
            ShellExecuteExW(&mut info)
                .map_err(|_| "The admin prompt was cancelled.".to_string())?;
            if info.hProcess.is_invalid() {
                return Err("Could not start the Guard installer.".into());
            }
            let waited = WaitForSingleObject(info.hProcess, 60_000);
            let mut code = 1u32;
            let _ = GetExitCodeProcess(info.hProcess, &mut code);
            let _ = CloseHandle(info.hProcess);
            if waited != WAIT_OBJECT_0 {
                return Err("The Guard installer took too long.".into());
            }
            if code == 0 {
                Ok(format!("{arg} done"))
            } else {
                Err(format!(
                    "{arg} failed (code {code}). Details are in C:\\Program Files\\Lock In Guard\\data\\guard.log"
                ))
            }
        }
    }
}

#[cfg(not(windows))]
mod elevated {
    pub fn run(_exe: &std::path::Path, _arg: &str) -> Result<String, String> {
        Err("The Guard only installs on Windows.".into())
    }
}

/// The heartbeat of a round (see src/lib/beat.ts): once a second, whatever Windows does to a hidden
/// page's own timers. Each start or stop ends the beat before it.
static BEAT: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
fn round_beat(app: tauri::AppHandle, on: bool) {
    use tauri::Emitter;
    let mine = BEAT.fetch_add(1, Ordering::SeqCst) + 1;
    if !on {
        return;
    }
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(1));
        if BEAT.load(Ordering::SeqCst) != mine {
            return;
        }
        let _ = app.emit("round-beat", ());
    });
}

/// The X hides the window and the app stays by the clock. The first time, the page explains that
/// before the window goes (ui/CloseCard.svelte). It asks for that here once it's ready to; until
/// then, and ever after, closing hides the window straight away.
static EXPLAIN_CLOSE: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn explain_close(on: bool) {
    EXPLAIN_CLOSE.store(on, Ordering::SeqCst);
}

#[tauri::command]
fn hide_window(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.hide();
        live::HIDDEN.store(true, Ordering::Relaxed);
        remember_windows(&app);
    }
}

/// What is remembered about a window: where it was, how big, and whether it filled the screen. Never
/// whether it was hidden, or the app would open in the tray after being quit from there.
fn kept_about_windows() -> tauri_plugin_window_state::StateFlags {
    use tauri_plugin_window_state::StateFlags as F;
    F::SIZE | F::POSITION | F::MAXIMIZED
}
/// It's written when the app closes too. This is for an update or a crash that ends it another way.
fn remember_windows(app: &tauri::AppHandle) {
    use tauri_plugin_window_state::AppHandleExt;
    let _ = app.save_window_state(kept_about_windows());
}

/// The small timer that stays on top of other windows while a round or break runs (src/mini.ts). Its page
/// shows what the main window tells it, and may only listen, answer and be dragged (capabilities/mini.json).
/// Async, because making a window inside a plain command can freeze Windows' web view.
#[tauri::command]
async fn mini_timer(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    const SIZE: tauri::LogicalSize<f64> = tauri::LogicalSize { width: 268.0, height: 60.0 };
    if !on {
        if let Some(w) = app.get_webview_window("mini") {
            remember_windows(&app);
            let _ = w.destroy();
        }
        return Ok(());
    }
    if app.get_webview_window("mini").is_some() {
        return Ok(());
    }
    let w = tauri::WebviewWindowBuilder::new(&app, "mini", tauri::WebviewUrl::App("mini.html".into()))
        .title("Study Shrub timer")
        .inner_size(SIZE.width, SIZE.height)
        .position(24.0, 24.0)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .shadow(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .build()
        .map_err(|e| e.to_string())?;
    // it comes back where you left it, but always this big: a screen's scaling can have changed since
    let _ = w.set_size(SIZE);
    Ok(())
}

/// The small timer was pressed: back to the app.
#[tauri::command]
fn mini_open(app: tauri::AppHandle) {
    show_main(&app);
}

/// Quit from the tray: the page notes the round, saves and unblocks, then calls `quit`. If it can't (it is
/// stuck, or hasn't opened yet), the app closes anyway.
fn ask_to_quit(app: &tauri::AppHandle) {
    use tauri::Emitter;
    hide_window(app.clone());
    let _ = app.emit("lockin://quit", ());
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(3));
        app.exit(0);
    });
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    // Ends the camera worker too (its job object closes with the app).
    app.exit(0);
}

fn show_main(app: &tauri::AppHandle) {
    use tauri::Emitter;
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        live::HIDDEN.store(false, std::sync::atomic::Ordering::Relaxed);
        // the page looks for updates again when it comes back from the tray
        let _ = w.emit("lockin://shown", ());
    }
}

/// Brings the window to the front when a round closes an app, so the person sees why.
/// Windows often refuses plain focus requests from background apps, so the window is kept on
/// top for a moment as well.
#[tauri::command]
fn bring_forward(app: tauri::AppHandle) {
    show_main(&app);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_always_on_top(true);
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(1500));
            let _ = w.set_always_on_top(false);
        });
    }
}

pub fn run() {
    // Release builds ignore the WebView2 variables that switch on remote debugging or swap the
    // browser, so nobody can attach dev tools to the page and change the game from inside it.
    #[cfg(not(debug_assertions))]
    for v in [
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
        "WEBVIEW2_BROWSER_EXECUTABLE_FOLDER",
        "WEBVIEW2_USER_DATA_FOLDER",
        "WEBVIEW2_RELEASE_CHANNEL_PREFERENCE",
        "WEBVIEW2_PIPE_FOR_SCRIPT_DEBUGGER",
        "WEBVIEW2_WAIT_FOR_SCRIPT_DEBUGGER",
    ] {
        std::env::remove_var(v);
    }
    tauri::Builder::default()
        // One copy of Lock In at a time: opening it again (Start menu, desktop icon) brings the
        // running one back from the tray instead of starting a second, and that looks for updates.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        // Updates: the app checks GitHub for a newer signed version and installs it itself.
        .plugin(updater_plugin())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        // The window opens where you left it, at the size you left it. Only used from Rust.
        .plugin(tauri_plugin_window_state::Builder::new().with_state_flags(kept_about_windows()).build())
        // Only used from Rust, for backup files: the page has no permission to open file windows.
        .plugin(tauri_plugin_dialog::init())
        // The camera is allowed for the app's own window without asking every time.
        // The microphone and everything else keep the normal behaviour.
        .on_permission_request(|_, kind| match kind {
            PermissionKind::Camera => PermissionResponse::Allow,
            PermissionKind::Microphone => PermissionResponse::Deny,
            _ => PermissionResponse::Default,
        })
        .invoke_handler(tauri::generate_handler![
            licence::licence_status,
            licence::licence_use,
            licence::open_page,
            guard,
            guard_setup,
            save::save_read,
            save::save_write,
            save::save_copies,
            save::save_copy,
            save::save_keep,
            save::save_set_aside,
            save::backup_export,
            save::backup_import,
            about,
            round_beat,
            explain_close,
            hide_window,
            mini_timer,
            mini_open,
            quit,
            bring_forward,
            #[cfg(not(sold))]
            camera_bench,
            live::camera_list,
            live::camera_checks,
            live::camera_live_start,
            live::camera_live_stop,
            live::camera_live_preview,
            live::camera_live_running,
            live::camera_live_posture_here,
            live::camera_live_pause,
            #[cfg(not(sold))]
            timelapse::timelapse_meta,
            #[cfg(not(sold))]
            timelapse::timelapse_pictures,
            #[cfg(not(sold))]
            timelapse::timelapse_discard,
            #[cfg(not(sold))]
            timelapse::timelapse_save,
            #[cfg(not(sold))]
            timelapse::timelapse_list,
            #[cfg(not(sold))]
            timelapse::timelapse_open,
            #[cfg(not(sold))]
            timelapse::timelapse_keep,
            #[cfg(not(sold))]
            timelapse::timelapse_delete,
            live::camera_peek_start,
            live::camera_peek_stop,
            live::camera_page_frame,
            live::camera_page_failed,
            live::camera_set_flip,
            #[cfg(not(sold))]
            clips::clips_list,
            #[cfg(not(sold))]
            clips::clip_record,
            #[cfg(not(sold))]
            clips::clips_stop,
            #[cfg(not(sold))]
            clips::clips_delete,
            #[cfg(not(sold))]
            clips::clips_score
        ])
        .setup(|app| {
            live::page_camera_requests(app.handle().clone());
            #[cfg(windows)]
            if let Some(w) = app.get_webview_window("main") {
                allow_camera_for_page(&w);
            }
            let show = MenuItem::with_id(app, "show", "Open Study Shrub", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Study Shrub", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            let mut tray = TrayIconBuilder::with_id("main")
                .tooltip("Study Shrub")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id().as_ref() {
                    "show" => show_main(app),
                    "quit" => ask_to_quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = ev
                    {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        // Closing the window (the X, Alt+F4, the taskbar) hides it to the tray. The small timer just closes.
        .on_window_event(|window, ev| match ev {
            _ if window.label() != "main" => {}
            WindowEvent::CloseRequested { api, .. } => {
                use tauri::Emitter;
                api.prevent_close();
                if EXPLAIN_CLOSE.swap(false, Ordering::SeqCst) {
                    show_main(window.app_handle());
                    let _ = window.emit("lockin://closing", ());
                } else {
                    hide_window(window.app_handle().clone());
                }
            }
            WindowEvent::Resized(_) | WindowEvent::Focused(_) | WindowEvent::Moved(_) => {
                live::window_changed(window)
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("error while running Study Shrub")
        .run(|_, ev| {
            if let tauri::RunEvent::Exit = ev {
                save::finish_writing();
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::net::TcpListener;

    /// A pretend Guard that takes one question and answers after `wait`.
    fn pretend(wait: Duration, answer: &'static str) -> SocketAddr {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = l.local_addr().unwrap();
        std::thread::spawn(move || {
            let (mut s, _) = l.accept().unwrap();
            let mut line = String::new();
            BufReader::new(s.try_clone().unwrap()).read_line(&mut line).unwrap();
            std::thread::sleep(wait);
            let _ = writeln!(s, "{answer}");
        });
        addr
    }

    #[test]
    fn a_stuck_guard_is_given_up_on_soon_for_status_but_not_for_block() {
        let slow = Duration::from_secs(4);
        let ask = |cmd: &'static str| {
            let addr = pretend(slow, r#"{"ok":true}"#);
            std::thread::spawn(move || ask_guard(addr, json!({ "cmd": cmd })))
        };
        let (status, block) = (ask("status"), ask("block"));
        assert_eq!(status.join().unwrap(), Err("The Guard took too long to answer.".into()));
        assert_eq!(block.join().unwrap(), Ok(json!({ "ok": true })));
    }

    #[test]
    fn only_known_questions_reach_the_guard() {
        let addr = pretend(Duration::ZERO, "{}");
        assert_eq!(ask_guard(addr, json!({ "cmd": "kill" })), Err("not allowed".into()));
        assert_eq!(ask_guard(addr, json!([])), Err("bad request".into()));
    }
}
