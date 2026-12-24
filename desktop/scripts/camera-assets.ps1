# Fetches the camera models and ONNX Runtime from the camera-models-2 pre-release (made by
# .github/workflows/camera-models.yml) and lays them out for the build:
#   camera-assets/        everything, for the CI speed test
#   src-tauri/camera/     what the installer ships (no timing-only models such as YOLO26n)
# Run from desktop/ with GH_TOKEN set.
param([string]$Tag = "camera-models-2")
$ErrorActionPreference = "Stop"

gh release download $Tag --repo $env:GITHUB_REPOSITORY --dir camera-assets --clobber
if ($LASTEXITCODE -ne 0) { throw "Could not download the $Tag release. Run the Camera models workflow first." }

$manifest = Get-Content camera-assets/manifest.json -Raw | ConvertFrom-Json
# What ships must be exactly the files we chose. A release's files can be swapped without a trace in the
# code, and two of these are programs that run on people's PCs.
$sums = @{}
Get-Content camera/models/SHA256SUMS | Where-Object { $_ } | ForEach-Object { $sum, $name = $_ -split "\s+", 2; $sums[$name] = $sum }
function Genuine($file) {
  $got = (Get-FileHash "camera-assets/$file" -Algorithm SHA256).Hash.ToLower()
  if ($sums[$file] -ne $got) { throw "$file isn't the file in camera/models/SHA256SUMS (it is $got). If the models were changed on purpose, put the new sum there." }
}
Genuine "manifest.json"
New-Item -ItemType Directory -Force src-tauri/camera/models | Out-Null
foreach ($f in "onnxruntime.dll", "DirectML.dll", "ORT-LICENSE.txt", "ORT-ThirdPartyNotices.txt") {
  Genuine $f
  Copy-Item "camera-assets/$f" src-tauri/camera/
}
Copy-Item camera-assets/manifest.json src-tauri/camera/models/
# Only what rounds use ships: Lock In's own detector, 8-bit RF-DETR as its second opinion on phones,
# NanoDet-Plus as its fallback, and RTMPose for posture. The other models were for choosing a detector; leaving them out takes every update from
# about 180 MB to well under half that, so updates arrive much sooner.
$ship = "lockin-det-320", "lockin-det-416", "nanodet-m-320", "nanodet-m-416", "rfdetr-n-384-int8", "rtmpose-s"
foreach ($m in $manifest.models) {
  if ($m.timing_only) { Write-Host "not shipped (timing only): $($m.file)"; continue }
  if ($ship -notcontains $m.id) { Write-Host "not shipped (not used in rounds): $($m.file)"; continue }
  Genuine $m.file
  Copy-Item "camera-assets/$($m.file)" src-tauri/camera/models/
  Write-Host ("shipped: {0} ({1:N0} MB)" -f $m.file, ($m.bytes / 1MB))
}
