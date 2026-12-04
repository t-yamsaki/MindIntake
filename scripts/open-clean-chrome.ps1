param(
  [string]$ChromePath
)

$ErrorActionPreference = "Stop"

if (-not $ChromePath) {
  $candidates = @(
    (Join-Path $env:ProgramFiles "Google\Chrome\Application\chrome.exe"),
    (Join-Path ${env:ProgramFiles(x86)} "Google\Chrome\Application\chrome.exe"),
    (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
  )
  $ChromePath = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}

if (-not $ChromePath -or -not (Test-Path $ChromePath)) {
  throw "Chrome Stable was not found. Pass -ChromePath with the full path to chrome.exe."
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$profilePath = Join-Path $env:TEMP "mind-intake-release-smoke-$timestamp"
New-Item -ItemType Directory -Path $profilePath | Out-Null

$arguments = @(
  "--user-data-dir=`"$profilePath`"",
  "--no-first-run",
  "--no-default-browser-check",
  "chrome://extensions/"
)

Start-Process -FilePath $ChromePath -ArgumentList $arguments

Write-Host "Chrome Stable: $ChromePath"
Write-Host "Clean profile: $profilePath"
Write-Host "Load unpacked extension from: $(Resolve-Path (Join-Path $PSScriptRoot '..\dist'))"
Write-Host "Keep the profile until all screenshots and the result record are complete."
