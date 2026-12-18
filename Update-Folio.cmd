@echo off
setlocal DisableDelayedExpansion
rem Read only the PowerShell part of this local file. No downloaded commands.
set "FOLIO_UPDATER=%~f0"
set "FOLIO_SKIP_CHECK=1"
echo Checking for Folio updates on GitHub...
rem Parse the entire block before installing a new copy of this file.
(
  "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -STA -Command "$src=[IO.File]::ReadAllText($env:FOLIO_UPDATER); $body=($src -split '(?m)^# Folio updater code\r?$',2)[1]; & ([ScriptBlock]::Create($body))"
  if not defined FOLIO_STARTUP (
    if errorlevel 11 goto failed
    if not errorlevel 10 (
      if errorlevel 1 goto failed
      exit /b 0
    )
  )
  "%~dp0Start-Folio.cmd"
  exit /b
)
:failed
echo Cannot start the updater. You can open Folio-Windows.html offline.
pause
exit /b 1

# Folio updater code
# Folio Windows portable updater. Built into Update-Folio.cmd; compatible with
# Windows PowerShell 5.1. The browser, PDF engine and scanner do not call it.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0
$AppFile = 'Folio-Windows.html'
$MaxPackageBytes = 32MB
$RequiredFiles = @('Folio-Windows.html','Start-Folio.cmd','Update-Folio.cmd',
    'Start-Phone-Scan.cmd','folio-scan-helper.py','READ-ME-FIRST.txt','CREDITS.txt',
    'CHECKS.txt','package.json','package-lock.json','source/NOTICES.txt')
$PrivacyNote = 'You are still using the offline version. Updates add features and fixes. Your PDFs, scans and signatures stay on your PC. The updater contacts GitHub for version information and app files only.'

function Read-Version([string]$Value) {
    if ($Value -cnotmatch '\A(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\z') {
        throw 'Invalid Folio version.'
    }
    return [version]$Value
}

function Get-Digest([byte[]]$Bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}

function Assert-PlainPath([string]$Path) {
    try { $attributes = [IO.File]::GetAttributes($Path) }
    catch [IO.FileNotFoundException] { return }
    catch [IO.DirectoryNotFoundException] { return }
    if ($attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Folio cannot update through links or junctions.' }
}

function Get-LocalVersion([string]$Root) {
    Assert-PlainPath $Root
    $html = Join-Path $Root $AppFile
    Assert-PlainPath $html
    if (![IO.File]::Exists($html)) { throw 'Put Update-Folio.cmd beside Folio-Windows.html and try again.' }
    if (Test-Path -LiteralPath (Join-Path $Root '.git')) { throw 'Update a source checkout with Git. Use the updater in an extracted Folio folder.' }
    $reader = [IO.File]::OpenText($html)
    try {
        $buf = New-Object char[] 8192
        $count = $reader.ReadBlock($buf, 0, $buf.Length)
        $head = [string]::new($buf, 0, $count)
    } finally { $reader.Dispose() }
    if ($head -cmatch '<meta name="folio-version" content="([^"]+)">') {
        return Read-Version $Matches[1]
    }
    # Early portable ZIPs had no installed version file. Only recognize known builds.
    $legacy = @{
        '986eb945d171b22394fc9f1eb6c9cb67bbf8cfb460a0745ea2d73cf8089156cc' = '1.0.0'
        '5a85a55fcb703a29dd9b199ad722e3ba6bf564c082f58a9eb785115a8a03dbc6' = '1.1.0'
        'b62991d5ff0caad404609b0d37613eecc1bbd3d3dc6b295971fafbaf57ae7623' = '1.2.0'
        'fcc6856b9be946e07c91247d37a78760003dac7df8b92573b5b75a610616282e' = '1.3.0'
        '94228aaa1e1b789192d73fcd7491be8cc7b35d4b7e4f67f7a6928bd23aab7bc6' = '1.3.1'
    }
    $hash = (Get-FileHash -LiteralPath $html -Algorithm SHA256).Hash
    if (!$legacy.ContainsKey($hash)) { throw 'This is not a recognized Folio Windows build. Extract the official ZIP into a new folder.' }
    return Read-Version $legacy[$hash]
}

function Get-UpdateBytes([ValidateSet('update.json','Folio-Windows.zip')][string]$File, [int]$Seconds) {
    Add-Type -AssemblyName System.Net.Http
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $handler = [Net.Http.HttpClientHandler]::new()
    $handler.AllowAutoRedirect = $false
    $handler.UseCookies = $false
    $handler.UseDefaultCredentials = $false
    $client = [Net.Http.HttpClient]::new($handler)
    try {
        $client.Timeout = [TimeSpan]::FromSeconds($Seconds)
        $client.MaxResponseContentBufferSize = if ($File -eq 'update.json') { 8192 } else { $MaxPackageBytes }
        $client.DefaultRequestHeaders.Add('User-Agent', 'Folio-Windows-Updater')
        $url = 'https://raw.githubusercontent.com/bl4ck0uc4st/Folio-Windows/main/dist/' + $File
        $task = $client.GetAsync($url)
        if (!$task.Wait($Seconds * 1000)) { throw 'Update request timed out.' }
        $response = $task.GetAwaiter().GetResult()
        try {
            if ([int]$response.StatusCode -ne 200) { throw 'Cannot reach the update files.' }
            return ,$response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
        } finally { $response.Dispose() }
    } finally { $client.Dispose() }
}

function Read-Release([byte[]]$Bytes) {
    if ($Bytes.Length -gt 8192) { throw 'Oversized update info.' }
    $data = [Text.Encoding]::UTF8.GetString($Bytes) | ConvertFrom-Json
    if ($data -is [array] -or $data.name -cne 'folio-windows' -or $data.schema -ne 1 -or
        $data.version -isnot [string] -or $data.sha256 -isnot [string] -or
        $data.sha256 -cnotmatch '\A[0-9a-f]{64}\z' -or
        [string]$data.bytes -cnotmatch '\A[1-9][0-9]{0,7}\z' -or [int]$data.bytes -gt $MaxPackageBytes -or
        $data.summary -isnot [string] -or $data.summary -cnotmatch '\A[ -~]{1,145}\z') {
        throw 'Invalid update info.'
    }
    $data.version = Read-Version $data.version
    return $data
}

function Expand-FolioPackage([byte[]]$Bytes, $Release, [string]$Stage) {
    if ($Bytes.Length -ne $Release.bytes -or $Bytes.Length -gt $MaxPackageBytes -or
        (Get-Digest $Bytes) -cne $Release.sha256) { throw 'Download verification failed. Try again in a few minutes.' }
    Add-Type -AssemblyName System.IO.Compression
    $memory = [IO.MemoryStream]::new($Bytes, $false)
    $zip = [IO.Compression.ZipArchive]::new($memory, [IO.Compression.ZipArchiveMode]::Read)
    $seen = @{}
    $total = 0L
    try {
        if ($zip.Entries.Count -gt 128) { throw 'Unexpected number of files.' }
        foreach ($entry in $zip.Entries) {
            $name = $entry.FullName
            # Only root application files and a flat source folder. Never let
            # an archive specify a drive, alternate stream, link or path.
            if (($name -cnotin $RequiredFiles -and $name -cnotmatch '\Asource/[a-z][a-z0-9_-]{0,62}\.(js|css|py|ps1|cmd)\z') -or
                $name -match '/(aux|con|prn|nul|com[0-9]|lpt[0-9])\.' -or $seen.ContainsKey($name) -or
                (($entry.ExternalAttributes -shr 16) -band 0xf000) -eq 0xa000) { throw 'Unexpected file in the update.' }
            $seen[$name] = $true
            $total += $entry.Length
            if ($entry.Length -le 0 -or $entry.Length -gt 32MB -or $total -gt 64MB) { throw 'Invalid update size.' }
            $path = Join-Path $Stage $name
            [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path))
            $inputStream = $entry.Open()
            try {
                $out = [IO.File]::Open($path, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
                try {
                    $buffer = New-Object byte[] 65536
                    while (($n = $inputStream.Read($buffer, 0, $buffer.Length)) -gt 0) {
                        if ($out.Position + $n -gt $entry.Length) { throw 'Expanded file is too large.' }
                        $out.Write($buffer, 0, $n)
                    }
                    if ($out.Position -ne $entry.Length) { throw 'Incomplete download.' }
                } finally { $out.Dispose() }
            } finally { $inputStream.Dispose() }
        }
    } finally { $zip.Dispose(); $memory.Dispose() }
    foreach ($name in $RequiredFiles) {
        if (!$seen.ContainsKey($name)) { throw "Missing required file: $name" }
    }
    $pkg = [IO.File]::ReadAllText((Join-Path $Stage 'package.json')) | ConvertFrom-Json
    if ($pkg.name -cne 'folio-windows' -or (Read-Version $pkg.version) -ne $Release.version -or
        (Get-LocalVersion $Stage) -ne $Release.version) { throw 'The app version does not match the update.' }
    return $seen.Keys
}

function Set-InstalledFile([string]$New, [string]$Destination, [string]$Old) {
    if ([IO.File]::Exists($Destination)) { [IO.File]::Replace($New, $Destination, $Old) }
    else { [IO.File]::Move($New, $Destination) }
}

function Install-FolioUpdate([string]$Root, [version]$Current, $Release, [byte[]]$Bytes) {
    if ($Release.version -le $Current -or (Get-LocalVersion $Root) -ne $Current) {
        throw 'The installation changed. Check for updates again.'
    }
    Assert-PlainPath (Join-Path $Root 'source')
    # An older HTML-only copy might be in another project's folder.
    foreach ($name in @('package.json', 'package-lock.json')) {
        $path = Join-Path $Root $name
        Assert-PlainPath $path
        if ([IO.File]::Exists($path)) {
            # The npm lockfile includes an empty property name, unsupported by
            # ConvertFrom-Json on Windows PowerShell. Both files start with name.
            if ([IO.FileInfo]::new($path).Length -gt 1MB -or
                [IO.File]::ReadAllText($path) -cnotmatch '\A\s*\{\s*"name"\s*:\s*"folio-windows"\s*[,}]') {
                throw "Move Folio to its own folder before updating. This folder contains a different $name."
            }
        }
    }
    $suffix = [guid]::NewGuid().ToString('N')
    $stage = Join-Path $Root ('.folio-stage-' + $suffix)
    $backup = Join-Path $Root ('Folio-backup-' + $Current + '-' + $suffix.Substring(0,8))
    [void][IO.Directory]::CreateDirectory($stage)
    try {
        $names = @(Expand-FolioPackage $Bytes $Release $stage)
        # Preflight before touching any installed files. Replace the app HTML
        # last, so its version changes only after all companion files are ready.
        $order = @($names | Where-Object { $_ -ne $AppFile } | Sort-Object) + $AppFile
        foreach ($name in $order) {
            $dest = Join-Path $Root $name
            Assert-PlainPath $dest
            if ([IO.Directory]::Exists($dest)) { throw "An existing folder blocks the update: $name" }
        }
        if ([IO.Directory]::Exists($backup)) { throw 'Backup path already exists.' }
        [void][IO.Directory]::CreateDirectory((Join-Path $backup 'source'))
        [void][IO.Directory]::CreateDirectory((Join-Path $Root 'source'))
        $changed = [Collections.Generic.Stack[string]]::new()
        try {
            foreach ($name in $order) {
                $dest = Join-Path $Root $name
                $new = Join-Path $stage $name
                Set-InstalledFile $new $dest (Join-Path $backup $name)
                $changed.Push($name)
            }
        } catch {
            $failed = $false
            while ($changed.Count) {
                $name = $changed.Pop()
                $dest = Join-Path $Root $name
                $old = Join-Path $backup $name
                try {
                    if ([IO.File]::Exists($old)) { [IO.File]::Copy($old, $dest, $true) }
                    else { [IO.File]::Delete($dest) }
                } catch { $failed = $true }
            }
            if ($failed) { throw "Could not restore every file. Restore the previous files from $backup" }
            throw 'The update was rolled back. Close any open Folio windows and try again.'
        }
        return [IO.Path]::GetFileName($backup)
    } finally {
        # Only remove this operation's newly created staging directory.
        try { [IO.Directory]::Delete($stage, $true) } catch { }
    }
}

function Show-FolioMessage([string]$Text, [bool]$Failure = $false) {
    Add-Type -AssemblyName System.Windows.Forms
    $icon = if ($Failure) { 'Warning' } else { 'Information' }
    [void][Windows.Forms.MessageBox]::Show($Text, 'Folio Windows', 'OK', $icon)
}

function Confirm-FolioUpdate([version]$Current, $Release) {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [Windows.Forms.Application]::EnableVisualStyles()
    $window = [Windows.Forms.Form]::new()
    try {
        $window.Text = 'Folio Windows'
        $window.StartPosition = 'CenterScreen'
        $window.FormBorderStyle = 'FixedDialog'
        $window.MaximizeBox = $false
        $window.MinimizeBox = $false
        $window.BackColor = [Drawing.Color]::White
        $window.SuspendLayout()
        $window.AutoScaleMode = 'Dpi'
        $window.AutoScaleDimensions = [Drawing.SizeF]::new(96,96)
        $window.Font = [Drawing.Font]::new('Segoe UI',10)
        $window.ClientSize = [Drawing.Size]::new(514,350)
        function Add-Line($Message, $Top, $Height, $Title = $false) {
            $label = [Windows.Forms.Label]::new()
            $label.UseMnemonic = $false
            $label.Text = $Message
            $label.SetBounds(24, $Top, 466, $Height)
            if ($Title) { $label.Font = [Drawing.Font]::new('Segoe UI',15,[Drawing.FontStyle]::Bold) }
            $window.Controls.Add($label)
        }
        $size = [math]::Round($Release.bytes / 1MB, 1)
        Add-Line "Folio $($Release.version) is available" 19 37 $true
        Add-Line "Installed: $Current     Download: $size MB" 58 28
        Add-Line $Release.summary 94 65
        Add-Line $PrivacyNote 164 90
        Add-Line 'Open tabs stay open. Save your work before switching versions.' 254 32
        $later = [Windows.Forms.Button]::new()
        $later.Text = 'Later'
        $later.SetBounds(238, 296, 105, 36)
        $later.DialogResult = 'Cancel'
        $update = [Windows.Forms.Button]::new()
        $update.Text = 'Update now'
        $update.SetBounds(355, 296, 135, 36)
        $update.BackColor = [Drawing.Color]::FromArgb(18,94,87)
        $update.ForeColor = [Drawing.Color]::White
        $update.FlatStyle = 'Flat'
        $update.DialogResult = 'OK'
        $window.Controls.AddRange(@($later,$update))
        $window.CancelButton = $later
        $window.ActiveControl = $later
        $window.ResumeLayout($true)
        return ($window.ShowDialog() -eq [Windows.Forms.DialogResult]::OK)
    } finally { $window.Dispose() }
}

function Invoke-FolioUpdater([string]$Root, [bool]$Startup) {
    if ($Startup -and [IO.File]::Exists((Join-Path $Root 'Folio-Offline.txt'))) { return 0 }
    try { $current = Get-LocalVersion $Root }
    catch {
        if (!$Startup) { Show-FolioMessage $_.Exception.Message $true }
        return 0
    }
    $mutexName = 'Local\FolioUpdate-' + (Get-Digest ([Text.Encoding]::UTF8.GetBytes($Root.ToUpperInvariant())))
    $mutex = [Threading.Mutex]::new($false, $mutexName)
    $locked = $false
    try {
        try { $locked = $mutex.WaitOne(0) }
        catch [Threading.AbandonedMutexException] { $locked = $true }
        if (!$locked) {
            if (!$Startup) { Show-FolioMessage 'Another Folio update is already in progress.' }
            return 0
        }
        $seconds = if ($Startup) { 3 } else { 12 }
        try { $release = Read-Release (Get-UpdateBytes 'update.json' $seconds) }
        catch {
            if (!$Startup) { Show-FolioMessage 'Cannot check GitHub right now. Folio still works offline. Try again when you are connected.' $true }
            return 0
        }
        if ($release.version -le $current) {
            if (!$Startup) { Show-FolioMessage "Folio $current is up to date. Your PDF tools work offline." }
            return 0
        }
        if (!(Confirm-FolioUpdate $current $release)) { return 0 }
        Write-Host "Downloading and verifying Folio $($release.version)..."
        try {
            $bytes = Get-UpdateBytes 'Folio-Windows.zip' 60
            $saved = Install-FolioUpdate $Root $current $release $bytes
        } catch {
            Show-FolioMessage ("The update did not finish. " + $_.Exception.Message) $true
            return 0
        }
        Write-Host "Folio $($release.version) is ready. The previous files are in $saved."
        return 10
    } finally {
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

# A manual check opens the app only after installing. The normal launcher
# continues to Folio regardless of network availability or user choice.
if ($MyInvocation.InvocationName -ne '.') {
    $folder = [IO.Path]::GetDirectoryName($env:FOLIO_UPDATER)
    exit (Invoke-FolioUpdater $folder ($env:FOLIO_STARTUP -eq '1'))
}
