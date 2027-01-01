# Builds IslamGalaxyPro.exe (standalone Galaxy Pro renderer) into the project root.
# Requirements: Windows .NET Framework 4.x (csc.exe) - no SDK needed.
param([switch]$NoShortcut)

$ErrorActionPreference = 'Stop'
$appDir = $PSScriptRoot
$root = Split-Path -Parent (Split-Path -Parent $appDir)
$src = Join-Path $appDir 'src\PrinterApp.cs'
$vendor = Join-Path $appDir 'vendor'
$ico = Join-Path $appDir 'app.ico'
$png = Join-Path $appDir 'app128.png'
$out = Join-Path $root 'IslamGalaxyPro.exe'

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach ($f in @($csc, $src, $ico, $png, (Join-Path $vendor 'Microsoft.Web.WebView2.Core.dll'), (Join-Path $vendor 'WebView2Loader.dll'))) {
  if (-not (Test-Path $f)) { throw "Missing required file: $f" }
}

$cscArgs = @(
  '/nologo'
  '/target:winexe'
  '/platform:x64'
  '/optimize+'
  '/codepage:65001'
  "/out:$out"
  '/reference:System.dll'
  '/reference:System.Core.dll'
  '/reference:System.Drawing.dll'
  '/reference:System.Windows.Forms.dll'
  "/reference:$(Join-Path $vendor 'Microsoft.Web.WebView2.Core.dll')"
  "/win32icon:$ico"
  "/resource:$(Join-Path $vendor 'Microsoft.Web.WebView2.Core.dll'),IslamCountries.Resources.Microsoft.Web.WebView2.Core.dll"
  "/resource:$(Join-Path $vendor 'WebView2Loader.dll'),IslamCountries.Resources.WebView2Loader.dll"
  "/resource:$ico,IslamCountries.Resources.app.ico"
  "/resource:$png,IslamCountries.Resources.app128.png"
  $src
)

& $csc @cscArgs 2>&1 | ForEach-Object { Write-Host $_ }
if ($LASTEXITCODE -ne 0) { throw "csc failed with exit code $LASTEXITCODE" }
if (-not (Test-Path $out)) { throw "Build produced no output at $out" }
$info = Get-Item $out
Write-Host ("Built {0} ({1:N0} bytes)" -f $info.FullName, $info.Length)

if (-not $NoShortcut) {
  try {
    $desktop = [Environment]::GetFolderPath('Desktop')
    $lnk = Join-Path $desktop 'Islam Galaxy Pro.lnk'
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($lnk)
    $sc.TargetPath = $out
    $sc.WorkingDirectory = $root
    $sc.IconLocation = "$out,0"
    $sc.Description = 'Islam Galaxy Pro - galaxy of interactors (1080x1920 capture window)'
    $sc.Save()
    Write-Host "Shortcut: $lnk"
  } catch { Write-Host ("Shortcut skipped: " + $_.Exception.Message) }
}
