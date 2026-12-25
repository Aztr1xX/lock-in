# Study Shrub for Windows

A study timer with a garden that grows as you focus, system-wide blocking, a camera check and an exam
planner. It was called Lock In until December 2026; some folder, service and file names still say so,
because installed copies depend on them.

- `src/` the app's screens (Svelte 5 + TypeScript)
- `src-tauri/` the app's core (Tauri 2, Rust): tray, window, talks to the Guard
- `guard/` Lock In Guard, a small Windows service that blocks sites and closes games. `guard/BLOCKING.md` explains normal and strong mode
- `extension/` the browser add-on that filters YouTube in normal mode
- `camera/` the camera worker (`lockin-camera.exe`): runs the camera models with ONNX Runtime on frames it
  is handed and reports numbers only. No network code (CI checks its dependencies). `camera/models/export.py`
  makes the ONNX models in CI and publishes them, with ONNX Runtime's DirectML build, as the
  `camera-models-2` pre-release; `scripts/camera-assets.ps1` fetches them for builds into `src-tauri/camera/`
- `camera/train/` Lock In's own detector (person, phone, tablet, drink): `data.py` builds training and
  test pictures from Open Images and COCO (with webcam-style copies and phone look-alikes such as
  keyboards and books with no phone), `weights.py` starts from NanoDet-Plus's COCO weights (or
  `BUILD_ON` an earlier training), `train.py` trains on the CPU, `export.py` makes the ONNX files and
  `evaluate.py` tests them against the COCO model the way the app judges phones, each at the phone
  score where it raises no more false alarms. Runs in `.github/workflows/camera-train.yml` (up to
  five 6-hour jobs in a row) and publishes to the `camera-models-lockin-1` pre-release;
  `camera/models/export.py` takes it up, with that phone score, only if its test passed
- `capture/` reads the camera with Windows Media Foundation in the app's own process (not the window, which
  Windows slows down when minimised), keeping only the newest frame
- `sandbox/` starts the camera worker in a Windows AppContainer with no capabilities: no network, camera or
  personal files (CI proves both with `sandbox-check`)
- `live/` the live camera check: hands frames to the sandboxed worker and turns its answers into here/away,
  phone, interruption and camera-health states (the rules are in `live/src/rules.rs`, with tests).
  `live/src/clips.rs` records your own test clips (JPEG frames in the app's local data folder, never
  uploaded) and scores each detector on them with the same rules; `cargo run -p lockin-live --example
  score` runs it locally. `live/src/round.rs` is the round clock (counts focused time only: leaving
  takes it back to when you got up, someone else in the room marks time interrupted, a blind camera
  is reported but not held against you) and `live/src/timelapse.rs` the time-lapse buffer (one picture per
  video frame, each a blend of every camera frame in its stretch of focused time, at 2, 10 or 30
  frames a second by the smoothness setting; anything with someone else in it is dropped)
- `src/lib/timelapse.ts` turns a round's pictures into an MP4 in the window (WebCodecs and
  `mp4-muxer`, nothing uploaded); the core saves it encrypted with DPAPI in the app's local data
  folder and deletes unkept ones after 30 days. Save video is the only way one leaves the app
- `scripts/smoke-normal.ps1` does the same for normal mode, with the add-on and the real YouTube (runs in CI)
- `peer/` tells which program is on the other end of a connection inside this PC, for the Guard and the app
- `licence/` the free trial and licence keys, with no network code. Keys are signed, so the app checks them by itself.
  `src-tauri/src/licence.rs` decides what a copy may do; `../licences/ended.txt` is the public list of refunded ones
- `scripts/smoke-callers.ps1` checks that only the app can control the Guard (runs in CI)
- `scripts/smoke.ps1` installs the Guard, blocks a site, closes Notepad and removes it again (runs in CI)
- `scripts/browsers.mjs` tries strong mode in seven real browsers (runs in CI when the Guard changes)

GitHub Actions builds the installer on every push that touches this folder
(`.github/workflows/desktop.yml`); download it from the run's artifacts.

Local development on Windows: `npm install`, build the Guard with `cargo build -p lockin-guard --release`,
copy it to `src-tauri/binaries/lockin-guard-x86_64-pc-windows-msvc.exe`, then `npx tauri dev`.

## Selling it

- `LOCKIN_PUBLIC=1` builds the version for sale: no password, Dev panel or lab, and the trial and licence instead.
  Releases use it when `edition.txt` says `sale`. `npm run check:sale` lists what still has to be filled in.
- `shop.json`: the trial's length and the addresses of the shop, privacy, terms and help pages. No price: that's on
  the website, so it can change without an update.
- `node scripts/licence.mjs`: makes the key pair (once, on your own PC), licences to give away, and ends refunded ones.
  `scripts/licence-core.mjs` is the part a shop's webhook can use, whoever takes the payments.
- `npm run notices` after changing any package: renews the open-source notices in Settings, About.

## Tests

- `npm test`: the game rules, the planner and the plant art (Vitest)
- `npm run e2e`: click tests, the app in a browser (Playwright, in `e2e/`). First time: `npx playwright install chromium`
- `npm run build`: types, then the app
- `npm run check:public`: builds the version for sale and checks the test shortcuts aren't in it
- `node tools/sim/run.mjs`: pretend students playing for months, for checking balance

`.github/workflows/checks.yml` runs the first three on every pull request and before every release.
Start work from `main` and bring it back with a pull request.

## Updates

Installed copies check `latest.json` on this repo's latest release every
6 hours, download a newer signed version in the background and offer "Restart to update".
To ship one: rewrite `whats-new.txt`, raise the number in `release-version.txt` and merge that to `main`
(`.github/workflows/desktop-release.yml` does the rest). Releases only come from `main`.
The updater's public key is in `src-tauri/tauri.conf.json`; the private key lives only in the
`TAURI_SIGNING_PRIVATE_KEY` secret and Ryan's own backup. Actions in the workflows are pinned to exact
versions, and the camera files to the sums in `camera/models/SHA256SUMS`.
