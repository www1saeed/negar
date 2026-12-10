# Creates a desktop shortcut that opens the built app (dist/index.html)
# in its own Microsoft Edge / Chrome window - no server, works offline.
# Usage:  npm run shortcut   (builds first)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$html = Join-Path $root 'dist\index.html'
$png  = Join-Path $root 'docs\logo-512.png'
$icon = Join-Path $PSScriptRoot 'negar.ico'
if (-not (Test-Path $html)) { throw "dist\index.html is missing - run 'npm run build' first." }

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw 'Neither Edge nor Chrome was found.' }

# --- ICO with several PNG sizes from docs/logo-512.png ---------------------
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile($png)
$sizes = 256, 48, 32, 16
$pngs = foreach ($sz in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $sz, $sz
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($src, 0, 0, $sz, $sz)
  $g.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  , $ms.ToArray()
}
$src.Dispose()
$fs = [System.IO.File]::Create($icon)
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($k = 0; $k -lt $sizes.Count; $k++) {
  $dim = if ($sizes[$k] -ge 256) { 0 } else { $sizes[$k] }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$pngs[$k].Length); $bw.Write([UInt32]$offset)
  $offset += $pngs[$k].Length
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Close()

# --- Shortcut --------------------------------------------------------------
$url = 'file:///' + ($html -replace '\\', '/')
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Negar.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = $browser
$s.Arguments = "--app=`"$url`" --window-size=1280,820"
$s.WorkingDirectory = Split-Path $browser
$s.IconLocation = "$icon,0"
$s.Description = 'Negar - Pinglish to Persian'
$s.Save()
Write-Output "Shortcut created: $lnk"
