param([string]$Version = "1.32.2")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$directory = Join-Path $root ".tools/istioctl-$Version"
New-Item -ItemType Directory -Force -Path $directory | Out-Null
$archive = Join-Path $directory "istioctl.zip"
$base = "https://github.com/istio/istio/releases/download/$Version/istioctl-$Version-win-amd64.zip"
if (-not (Test-Path -LiteralPath $archive)) {
    Invoke-WebRequest -UseBasicParsing -Uri $base -OutFile $archive
}
Invoke-WebRequest -UseBasicParsing -Uri "$base.sha256" -OutFile "$archive.sha256"
$checksum = ((Get-Content -LiteralPath "$archive.sha256" -Raw).Trim() -split "\s+")[0].ToLowerInvariant()
$sha = [System.Security.Cryptography.SHA256]::Create()
try {
    $stream = [System.IO.File]::OpenRead($archive)
    try { $actual = ([BitConverter]::ToString($sha.ComputeHash($stream))).Replace("-", "").ToLowerInvariant() }
    finally { $stream.Dispose() }
} finally { $sha.Dispose() }
if ($actual -ne $checksum) {
    throw "La somme SHA256 de l’archive Istio est incorrecte."
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (-not (Get-ChildItem -Path $directory -Filter "istioctl*.exe" -Recurse)) {
    [System.IO.Compression.ZipFile]::ExtractToDirectory($archive, $directory)
}
Get-ChildItem -Path $directory -Filter "istioctl*.exe" -Recurse | Select-Object -ExpandProperty FullName
