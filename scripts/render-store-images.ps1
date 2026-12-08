<#
  Renders the Edge Add-ons store images from store/src/*.html with headless Microsoft Edge:
    store/logo-300.png             300 x 300   extension logo
    store/screenshot-1280x800.png  1280 x 800  screenshot (real popup, filled with an example)
    store/promo-440x280.png        440 x 280   small promotional tile
  Run from the project folder:  .\scripts\render-store-images.ps1
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$src = Join-Path $root 'store\src'
$out = Join-Path $root 'store'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
          "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found.' }
$profileDir = Join-Path ([IO.Path]::GetTempPath()) 'linkcleaner-render-profile'

$jobs = @(
  @{ page = 'logo.html';       file = 'logo-300.png';            size = '300,300' },
  @{ page = 'screenshot.html'; file = 'screenshot-1280x800.png'; size = '1280,800' },
  @{ page = 'promo.html';      file = 'promo-440x280.png';       size = '440,280' }
)
foreach ($j in $jobs) {
  $url = 'file:///' + ((Join-Path $src $j.page) -replace '\\', '/')
  $png = Join-Path $out $j.file
  # --allow-file-access-from-files lets screenshot.html fill in the popup frame (local files only).
  $args = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
            '--allow-file-access-from-files', "--user-data-dir=$profileDir", '--default-background-color=00000000', '--blink-settings=preferredColorScheme=1',
            "--window-size=$($j.size)", '--virtual-time-budget=4000', "--screenshot=$png", $url)
  Start-Process -FilePath $edge -ArgumentList $args -Wait -NoNewWindow
  Write-Host "Rendered $($j.file)"
}
