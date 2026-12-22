# Normal mode on a real Windows machine: a new install puts no driver and no certificate on the PC,
# the add-on opens YouTube and nothing else does, switching modes adds and removes exactly what it
# should, and removing blocking leaves nothing behind. Strong mode itself is tested by smoke.ps1.
$ErrorActionPreference = "Stop"
$guard = (Resolve-Path "target/release/lockin-guard.exe").Path
$dir = Join-Path $env:ProgramFiles "Lock In Guard"
$data = Join-Path $dir "data"
$failed = $false
function Check($ok, $what) { if ($ok) { Write-Host "PASS  $what" } else { Write-Host "FAIL  $what"; $script:failed = $true } }
function Guard($obj) {
  $obj.key = (Get-Content (Join-Path $data "control.key") -Raw).Trim()
  $c = [System.Net.Sockets.TcpClient]::new("127.0.0.1", 47822)
  $c.ReceiveTimeout = 45000
  $s = $c.GetStream(); $w = [IO.StreamWriter]::new($s); $w.AutoFlush = $true
  $w.WriteLine(($obj | ConvertTo-Json -Compress))
  $line = [IO.StreamReader]::new($s).ReadLine(); $c.Close()
  return $line | ConvertFrom-Json
}
function Install($mode) {
  $a = @("install"); if ($mode) { $a += $mode }
  & $guard @a | Out-Host
  if ($LASTEXITCODE -ne 0) { Get-Content (Join-Path $data "guard.log") -ErrorAction SilentlyContinue | Select-Object -Last 10; throw "install $mode failed" }
  for ($i = 0; $i -lt 40; $i++) { 
    # "not allowed" means the new Guard hasn't written its new key yet
    try { $st = Guard @{ cmd = "status" }; if ($st.ok) { return $st } } catch { }
    Start-Sleep -Milliseconds 500
  }
  throw "the Guard never answered"
}
function Certs { @(Get-ChildItem Cert:\LocalMachine\Root | Where-Object { $_.Subject -like "*Lock In focus round*" }).Count }
function DriverFiles { @(Get-ChildItem $dir -Filter "WinDivert*" -ErrorAction SilentlyContinue).Count }
function DriverLoaded { [bool](Get-CimInstance Win32_SystemDriver -Filter "Name='WinDivert'" | Where-Object { $_.State -eq "Running" }) }
$helperKey = "HKLM:\SOFTWARE\Google\Chrome\NativeMessagingHosts\app.studyshrub.guard"

$s = Install
Check ($s.mode -eq "normal") "someone new gets normal mode ($($s.mode))"
Check ((DriverFiles) -eq 0) "no driver files are installed, though they were next to the installer"
Check ((Test-Path $helperKey) -and (Test-Path (Get-ItemProperty $helperKey)."(default)")) "browsers can find the add-on's helper"

$r = Guard @{ cmd = "block"; hosts = @("youtube.com", "example.com", "reddit.com"); minutes = 5 }
$s = Guard @{ cmd = "status" }
Write-Host "      layers: $($s.layers -join ', ')"
Check ($r.ok -and $s.holding) "a normal block starts and holds"
Check ((Certs) -eq 0 -and -not (DriverLoaded)) "no certificate and no driver during a round"
Check (@($s.sinkhole).Count -eq 0) "nothing answers in place of blocked sites"
curl.exe -s --max-time 8 -o NUL https://www.reddit.com/
Check ($LASTEXITCODE -ne 0) "a blocked site doesn't open"
$old = [System.Net.Dns]::GetHostAddresses("old.reddit.com") | ForEach-Object { $_.ToString() }
Check (@($old | Where-Object { $_ -ne "127.0.0.1" -and $_ -ne "::1" }).Count -eq 0) "its other addresses are shut too (old.reddit.com)"
curl.exe -s --max-time 8 -o NUL https://www.iana.org/
Check ($LASTEXITCODE -eq 0) "other sites still open"

# A download that starts just after the round does isn't broken off, while a blocked site a browser
# still remembers the address of is. curl under a browser's name stands in for the browser.
Guard @{ cmd = "unblock" } | Out-Null
$chrome = Join-Path $env:RUNNER_TEMP "chrome.exe"
Copy-Item "$env:SystemRoot\System32\curl.exe" $chrome
$wiki = [System.Net.Dns]::GetHostAddresses("en.wikipedia.org") | Where-Object { $_.AddressFamily -eq "InterNetwork" } | Select-Object -First 1
$t = Get-Date
Guard @{ cmd = "block"; hosts = @("en.wikipedia.org"); minutes = 5 } | Out-Null
Write-Host "      the round started in $([int]((Get-Date) - $t).TotalMilliseconds) ms"
$study = Start-Process $chrome -PassThru -NoNewWindow -ArgumentList "-s -4 --limit-rate 50k -o NUL https://nodejs.org/dist/v22.0.0/node-v22.0.0-x64.msi"
$fun = Start-Process $chrome -PassThru -NoNewWindow -ArgumentList "-s -4 --limit-rate 2k -o NUL --resolve en.wikipedia.org:443:$wiki https://en.wikipedia.org/wiki/List_of_Pok%C3%A9mon"
$null = $study.Handle; $null = $fun.Handle # or the exit codes are lost
Start-Sleep -Seconds 2
Check (-not $fun.HasExited -and -not $study.HasExited) "both downloads are running (blocked site at $wiki)"
Start-Sleep -Seconds 70
Check ($fun.HasExited -and $fun.ExitCode -ne 0) "a connection back to a blocked site's old address is cut (exit $(if ($fun.HasExited) { $fun.ExitCode } else { 'still running' }))"
Check (-not $study.HasExited) "a download from another site carries on through the round's first minute"
$study, $fun | Where-Object { -not $_.HasExited } | Stop-Process -Force

node scripts/addon-check.mjs
Check ($LASTEXITCODE -eq 0) "the add-on's checks"

$s = Install "strong"
Check ($s.mode -eq "strong" -and (DriverFiles) -eq 2) "strong mode, when asked for, installs the driver"
$s = Install
Check ($s.mode -eq "strong") "updating the Guard keeps strong mode"
Guard @{ cmd = "block"; hosts = @("example.com"); minutes = 5 } | Out-Null
Check ((Certs) -eq 1 -and (DriverLoaded)) "strong mode uses its driver and certificate in a round"
$s = Install "normal"
Check ($s.mode -eq "normal" -and (DriverFiles) -eq 0 -and (Certs) -eq 0 -and -not (DriverLoaded)) "switching to normal takes the driver and certificate off, even mid round (files $(DriverFiles), certificates $(Certs), driver running $(DriverLoaded))"

# an install from before there were modes has no mode file, and was always strong
Install "strong" | Out-Null
Remove-Item (Join-Path $data "mode")
$s = Install
Check ($s.mode -eq "strong") "someone who already had blocking stays on what they had"

# a driver that isn't ours is refused, and nothing changes
Install "normal" | Out-Null
$sys = "target/release/WinDivert64.sys"
Copy-Item $sys "$sys.real"; Set-Content $sys "not the driver"
& $guard install strong 2>&1 | Out-Host
Check ($LASTEXITCODE -ne 0 -and (Guard @{ cmd = "status" }).mode -eq "normal" -and (DriverFiles) -eq 0) "a swapped driver file is refused"
Move-Item "$sys.real" $sys -Force

& $guard uninstall | Out-Host
Check ($LASTEXITCODE -eq 0) "uninstall"
Start-Sleep -Seconds 1
Check (-not (Test-Path $dir)) "its folder is gone"
Check (-not (Get-Service LockInGuard -ErrorAction SilentlyContinue)) "the service is gone"
Check (-not (Test-Path $helperKey)) "the add-on's link is gone"
Check (-not ((Get-Content "$env:SystemRoot\System32\drivers\etc\hosts" -Raw) -match "Lock In")) "the hosts file is clean"
if ($failed) { exit 1 }
