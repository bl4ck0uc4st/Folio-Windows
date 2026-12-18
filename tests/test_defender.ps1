# Maintainer check only. Never open the app or run programs from the ZIP.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (-not (Get-Command Get-MpComputerStatus -ErrorAction SilentlyContinue)) {
    throw 'Microsoft Defender on Windows is required. No scan performed.'
}
$status = Get-MpComputerStatus
if (-not ($status.AMServiceEnabled -and $status.AntivirusEnabled -and $status.RealTimeProtectionEnabled) -or
    $null -eq $status.AntivirusSignatureAge -or $status.AntivirusSignatureAge -gt 1) {
    throw 'Active Microsoft Defender with current security intelligence is required.'
}
$started = Get-Date
function Scan-Item([string]$Path) {
    Write-Host "Scanning $Path"
    Start-MpScan -ScanType CustomScan -ScanPath $Path -ErrorAction Stop
    $alerts = @(Get-MpThreatDetection -ErrorAction Stop | Where-Object { $_.InitialDetectionTime -ge $started })
    if ($alerts.Count -or -not (Test-Path -LiteralPath $Path)) {
        throw 'New detection or missing item. Stop release and review Windows Security > Protection history.'
    }
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dist = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'
$page = @('Folio-Windows.html','READ-ME-FIRST.txt','CREDITS.txt','NOTICES.txt')
$all = $page + @('Start-Folio.cmd','Update-Folio.cmd','Start-Phone-Scan.cmd','folio-scan-helper.py','source/updater.ps1')
$archives = [ordered]@{ 'Folio-Windows-Complete.zip' = $all; 'Folio-Windows.zip' = $page }
$work = Join-Path ([IO.Path]::GetTempPath()) ('Folio-scan-' + [guid]::NewGuid())
[void][IO.Directory]::CreateDirectory($work)
try {
    foreach ($name in $archives.Keys) {
        $file = Join-Path $dist $name
        $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
        Scan-Item $file
        $folder = Join-Path $work ($name + '-contents')
        [void][IO.Directory]::CreateDirectory($folder)
        $zip = [IO.Compression.ZipFile]::OpenRead($file)
        $expected = @{}
        try {
            if ($zip.Entries.Count -ne $archives[$name].Count) { throw "Unexpected file count in $name" }
            foreach ($relative in $archives[$name]) {
                $entry = $zip.GetEntry($relative)
                if (-not $entry -or $entry.Length -le 0 -or $entry.Length -gt 16MB) { throw "Invalid entry: $relative" }
                $target = Join-Path $folder $relative
                [void][IO.Directory]::CreateDirectory((Split-Path -Parent $target))
                [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target, $false)
                $expected[$target] = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
            }
        } finally { $zip.Dispose() }
        Scan-Item $folder
        Scan-Item (Join-Path $folder 'Folio-Windows.html')
        $expected[$file] = $hash
        foreach ($item in $expected.Keys) {
            if ((Get-FileHash -LiteralPath $item -Algorithm SHA256).Hash -ne $expected[$item]) {
                throw "File changed while scanning: $item"
            }
        }
        Write-Host "$name SHA256: $hash"
    }
    Write-Host "No new detections reported during these scans. Definitions: $($status.AntivirusSignatureVersion)"
} finally { [IO.Directory]::Delete($work, $true) }
