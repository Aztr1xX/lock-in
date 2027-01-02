# Plays out real updates on a clean Windows machine (GitHub's runner), the way the in-app updater
# does it: the app is open, and the new installer runs with "/S /UPDATE /R /ARGS /D=<this copy>".
#   1. One copy, from the latest release: it updates, opens again, shortcuts and pins point at it,
#      the old "Lock In" shortcuts are renamed, unused camera models are removed.
#   2. Two copies (the registry points at one, the shortcut at the other): the copy that's running
#      is the one that updates. Before 0.4.19 the other one did, so the old copy kept coming back.
param([Parameter(Mandatory)][string]$New, [string]$Old = "")
$ErrorActionPreference = "Stop"
$fails = 0
function Check($ok, $what) {
  if ($ok) { Write-Host "PASS  $what" } else { Write-Host "FAIL  $what"; $script:fails++ }
}
$exeName = ""   # read from the registry after the first install (the installer records it)
$newVersion = (Get-Item $New).VersionInfo.ProductVersion
Write-Host "New installer: $New ($newVersion, $([math]::Round((Get-Item $New).Length / 1MB)) MB)"

if (-not $Old) {
  New-Item -ItemType Directory -Force old-release | Out-Null
  gh release download --repo $env:GITHUB_REPOSITORY --pattern "*_x64-setup.exe" --dir old-release --clobber
  $Old = (Get-ChildItem old-release/*_x64-setup.exe | Select-Object -First 1).FullName
}
$oldVersion = (Get-Item $Old).VersionInfo.ProductVersion
Write-Host "Old installer: $Old ($oldVersion, $([math]::Round((Get-Item $Old).Length / 1MB)) MB)"

# Waits for the installer alone (Start-Process -Wait would also wait for the app it opens again).
function WaitFor($p) {
  if (-not $p.WaitForExit(300000)) { $p | Stop-Process -Force; throw "installer still running after 5 minutes" }
  $p.WaitForExit()   # fills in ExitCode
}
function Install($setup, [string]$dir = "") {
  $a = "/S"; if ($dir) { $a += " /D=$dir" }   # NSIS wants /D last and unquoted
  $p = Start-Process $setup -ArgumentList $a -PassThru
  WaitFor $p
  if ($p.ExitCode -ne 0) { throw "install failed ($($p.ExitCode))" }
}
function Ver($dir) { (Get-Item (Join-Path $dir $exeName)).VersionInfo.ProductVersion }
function Running($dir) {
  $want = (Join-Path $dir $exeName).ToLower()
  @(Get-CimInstance Win32_Process -Filter "Name = '$exeName'" | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLower() -eq $want }).Count -gt 0
}
function StopAll { Get-Process ([IO.Path]::GetFileNameWithoutExtension($exeName)) -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1 }
$shell = New-Object -ComObject WScript.Shell
function Target($lnk) { if (Test-Path $lnk) { $shell.CreateShortcut($lnk).TargetPath } else { "" } }
function Lnk($lnk, $target) { New-Item -ItemType Directory -Force (Split-Path $lnk) | Out-Null; $s = $shell.CreateShortcut($lnk); $s.TargetPath = $target; $s.Save() }

# What the in-app updater runs (tauri-plugin-updater, quiet mode, with our /D added last).
function Update($dir) {
  $t = Get-Date
  $p = Start-Process $New -ArgumentList "/S /UPDATE /R /ARGS /D=$dir" -PassThru
  WaitFor $p
  $secs = [math]::Round(((Get-Date) - $t).TotalSeconds)
  Write-Host "....  installer finished in $secs s (exit $($p.ExitCode))"
  return $p.ExitCode
}

$default = Join-Path $env:LOCALAPPDATA "Study Shrub"
$desk = [Environment]::GetFolderPath("Desktop")
$start = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$pins = Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"

# ---------- 1. one copy ----------
Write-Host "`n== One copy: $oldVersion -> $newVersion with the app open"
Install $Old
$exeName = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Study Shrub").MainBinaryName
Write-Host "....  the app is $exeName"
Check ((Ver $default) -eq $oldVersion) "old version installed in $default"
# what an older install can leave behind: an old-name pin and desktop shortcut, a model no longer shipped
Lnk "$pins\Study Shrub.lnk" "C:\Nowhere\Study Shrub.exe"
Lnk "$desk\Lock In.lnk" "C:\Nowhere\Lock In.exe"
New-Item -ItemType Directory -Force "$default\models" | Out-Null
Set-Content "$default\models\rfdetr-n-384.onnx" "old model"
Start-Process (Join-Path $default $exeName)
Start-Sleep 8
Check (Running $default) "old version is running"
$code = Update $default
Check ($code -eq 0) "installer succeeded"
Check ((Ver $default) -eq $newVersion) "updated to $newVersion"
Start-Sleep 6
Check (Running $default) "the app opened again by itself"
$exe = Join-Path $default $exeName
Check ((Target "$pins\Study Shrub.lnk") -eq $exe) "taskbar pin points at the updated copy"
Check ((Target "$start\Study Shrub.lnk") -eq $exe) "Start menu shortcut points at the updated copy"
Check ((Target "$desk\Study Shrub.lnk") -eq $exe) "desktop shortcut points at the updated copy"
Check (-not (Test-Path "$desk\Lock In.lnk")) "old Lock In desktop shortcut is gone"
Check (-not (Test-Path "$default\models\rfdetr-n-384.onnx")) "unused camera model removed"
Check (Test-Path "$default\models\lockin-det-320.onnx") "Lock In detector still there"
foreach ($f in "lockin-guard.exe", "lockin-camera.exe") {
  $vi = (Get-Item (Join-Path $default $f)).VersionInfo
  Check ($vi.FileDescription -like "Study Shrub*") "$f is named '$($vi.FileDescription)'"
}
Check ((Ver $default) -eq (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Study Shrub").DisplayVersion) "Installed apps shows $newVersion"
# Until desktop/edition.txt says "sale", every installed copy is the maker's own: free for good, with no trial.
# The sentence is one only a test build says (desktop.yml checks that the version for sale doesn't have it).
if ((Get-Content edition.txt -Raw).Trim() -eq "test") {
  $says = [Text.Encoding]::Latin1.GetString([IO.File]::ReadAllBytes($exe)).Contains("Wait for the recording or scoring to finish.")
  Check $says "the installed app is the free test version"
  $notes = @(Get-ChildItem "$env:ProgramData\Study Shrub", "$env:LOCALAPPDATA\app.lockin.desktop", "$env:APPDATA\app.lockin.desktop" -Filter trial.txt -Recurse -ErrorAction SilentlyContinue)
  $reg = (Get-ItemProperty "HKCU:\Software\Study Shrub" -ErrorAction SilentlyContinue).Trial
  Check ($notes.Count -eq 0 -and -not $reg) "it has run and begun no trial"
}
StopAll

# ---------- 2. two copies ----------
Write-Host "`n== Two copies: the one that's running is the one that updates"
$second = "C:\Study Shrub second copy"
Install $Old $second      # the copy the shortcut opens
Install $Old              # installed last, so the registry points here
StopAll
Check ((Ver $second) -eq $oldVersion) "second copy is $oldVersion"
Start-Process (Join-Path $second $exeName)
Start-Sleep 8
$code = Update $second
Check ($code -eq 0) "installer succeeded"
Check ((Ver $second) -eq $newVersion) "the running copy (second) updated to $newVersion"
Start-Sleep 6
Check (Running $second) "and opened again from the same folder"
StopAll

if ($fails) { throw "$fails check(s) failed" }
Write-Host "`nAll update checks passed."
