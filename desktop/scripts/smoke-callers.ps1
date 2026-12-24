# Who the Guard listens to, on a real Windows machine: the app, an admin and nobody else, even with the
# right control key. Everything is asked as an ordinary person with no admin rights, like in real life.
# node.exe stands in for the app: a copy called "Study Shrub.exe", next to the Guard's installer.
$ErrorActionPreference = "Stop"
$failed = $false
function Check($ok, $what) { if ($ok) { Write-Host "PASS  $what" } else { Write-Host "FAIL  $what"; $script:failed = $true } }

$root = Join-Path $env:PUBLIC "shrub-callers"
$app = Join-Path $root "app"; $other = Join-Path $root "other"
New-Item -ItemType Directory -Force $app, $other | Out-Null
icacls $root /grant "*S-1-5-32-545:(OI)(CI)M" | Out-Null
$node = (Get-Command node).Source
Copy-Item target/release/lockin-guard.exe $app
Copy-Item $node (Join-Path $app "Study Shrub.exe")
Copy-Item $node (Join-Path $other "Study Shrub.exe")   # the right name in the wrong place
Copy-Item $node (Join-Path $other "other.exe")
Copy-Item scripts/ask-guard.mjs, target/debug/examples/service.exe $root

$pw = "Sh-" + [guid]::NewGuid().ToString("N").Substring(0, 20) + "!A9"
$secret = ConvertTo-SecureString $pw -AsPlainText -Force
New-LocalUser -Name "shrubtest" -Password $secret -AccountNeverExpires | Out-Null
Add-LocalGroupMember -SID "S-1-5-32-545" -Member "shrubtest" -ErrorAction SilentlyContinue
$person = [pscredential]::new("$env:COMPUTERNAME\shrubtest", $secret)
function AsPerson($exe, $arguments, $name) {
  $p = Start-Process $exe -ArgumentList $arguments -Credential $person -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root "$name.txt")
  $null = $p.Handle
  if (-not $p.WaitForExit(40000)) { $p | Stop-Process -Force; throw "$name took too long" }
}
$n = 0
function Ask($exe, $cmd) {
  $script:n++
  $out = Join-Path $root "answer-$script:n.json"
  AsPerson $exe "`"$root\ask-guard.mjs`" `"$out`" $cmd" "ask-$script:n" | Out-Null
  $r = Get-Content $out -Raw | ConvertFrom-Json
  Write-Host "      $(Split-Path (Split-Path $exe) -Leaf)\$(Split-Path $exe -Leaf) asks $cmd -> ok=$($r.ok) $($r.error)"
  return $r
}

try {
  & (Join-Path $app "lockin-guard.exe") install normal | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "install failed" }
  Start-Sleep -Seconds 3

  Check ((Ask (Join-Path $app "Study Shrub.exe") "status").ok) "the app is listened to, without admin rights"
  Check ((Ask (Join-Path $app "Study Shrub.exe") "block").ok) "the app can start a block"
  foreach ($exe in "other.exe", "Study Shrub.exe") {
    foreach ($cmd in "status", "unblock", "addon") {
      $r = Ask (Join-Path $other $exe) $cmd
      Check (-not $r.ok -and $r.error -eq "not allowed" -and $r.version) "another program ($exe) with the right key can't ask for $cmd"
    }
  }
  $st = Ask (Join-Path $app "Study Shrub.exe") "status"
  Check ($st.blocking) "the block is still on after all that"

  AsPerson (Join-Path $root "service.exe") "LockInGuard 47822" "service"
  $said = (Get-Content (Join-Path $root "service.txt") -Raw).Trim()
  Check ($said -eq "Some(true)") "the app can tell that the real Guard is answering ($said)"

  $first = (Get-CimInstance Win32_Service -Filter "Name='LockInGuard'").ProcessId
  Stop-Process -Id $first -Force
  Start-Sleep -Seconds 6
  $again = Get-CimInstance Win32_Service -Filter "Name='LockInGuard'"
  Check ($again.State -eq "Running" -and $again.ProcessId -ne $first) "Windows starts the Guard again if it stops by itself"
  Check ((Ask (Join-Path $app "Study Shrub.exe") "status").blocking) "and the block carries on"

  # updating the Guard from its own folder keeps the app it knows
  & (Join-Path $env:ProgramFiles "Lock In Guard\lockin-guard.exe") install | Out-Host
  Start-Sleep -Seconds 3
  Check ((Ask (Join-Path $app "Study Shrub.exe") "status").ok) "the app is still known after the Guard is set up again without it"
} finally {
  & (Join-Path $app "lockin-guard.exe") uninstall | Out-Host
  Remove-LocalUser -Name "shrubtest" -ErrorAction SilentlyContinue
  Remove-Item $root -Recurse -Force -ErrorAction SilentlyContinue
}
if ($failed) { exit 1 }
