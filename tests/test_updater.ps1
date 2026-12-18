# Run with Windows PowerShell 5.1 or PowerShell 7, after packaging.
# Uses the real bundled updater and zip, simulated downloads and button clicks.
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
. (Join-Path $repo 'source/updater.ps1')
$manifest = [IO.File]::ReadAllBytes((Join-Path $repo 'dist/update.json'))
$archive = [IO.File]::ReadAllBytes((Join-Path $repo 'dist/Folio-Windows.zip'))
$releaseInfo = Read-Release $manifest
$temp = Join-Path ([IO.Path]::GetTempPath()) ('Folio test & copy ' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($temp)
$oldHtml = '<meta name="folio-version" content="1.2.9">'
$checks = 0
function Check($Condition, $Description) {
    if (!$Condition) { throw "FAIL $Description" }
    $script:checks++
    Write-Host "PASS $Description"
}
function Reject([scriptblock]$Action, $Message, $Description) {
    $observed = ''
    try { & $Action | Out-Null } catch { $observed = $_.Exception.Message }
    if ($observed -notmatch $Message) { throw "FAIL $Description (got: $observed)" }
    Check $true $Description
}
function New-Install($Name) {
    $dir = Join-Path $temp $Name
    [void][IO.Directory]::CreateDirectory($dir)
    [IO.File]::WriteAllText((Join-Path $dir 'Folio-Windows.html'), $oldHtml)
    [IO.File]::WriteAllText((Join-Path $dir 'Start-Folio.cmd'), 'original launcher')
    [IO.File]::WriteAllText((Join-Path $dir 'Update-Folio.cmd'), 'existing updater')
    [IO.File]::WriteAllText((Join-Path $dir 'Notes.pdf'), 'local private data')
    return $dir
}
$script:accept = $false
$script:online = $true
$script:requests = @()
$script:asks = 0
$script:messages = @()
function Get-UpdateBytes($File, $Seconds) {
    $script:requests += $File
    if (!$script:online) { throw 'Unavailable' }
    if ($File -ceq 'update.json') { return ,$manifest }
    if ($File -ceq 'Folio-Windows.zip') { return ,$archive }
    throw 'Unexpected URL'
}
function Show-FolioMessage($Text, $Failure) { $script:messages += $Text }
function Confirm-FolioUpdate($Current, $Release) {
    $script:asks++
    return $script:accept
}
try {
    Check ((Read-Version '1.10.0') -gt (Read-Version '1.9.9')) 'Numeric version comparison'
    Reject { Read-Version '1.9.8-beta' } 'Invalid Folio version' 'Ambiguous version rejected'
    Reject { Read-Release ([Text.Encoding]::UTF8.GetBytes('{"name":"unrelated"}')) } 'Invalid update info|property' 'Foreign manifest rejected'
    $dir = New-Install 'older'
    $flag = Join-Path $dir 'Folio-Offline.txt'
    [IO.File]::WriteAllText($flag,'')
    $code = Invoke-FolioUpdater $dir $true
    Check ($code -eq 0 -and $requests.Count -eq 0) 'Offline flag prevents startup traffic'
    [IO.File]::Delete($flag)
    $script:online = $false
    $code = Invoke-FolioUpdater $dir $true
    Check ($code -eq 0 -and !$messages.Count -and !$asks) 'Startup continues quietly when offline'
    $code = Invoke-FolioUpdater $dir $false
    Check ($code -eq 0 -and $messages[-1] -match 'offline') 'Manual offline check explains next steps'
    $script:online = $true
    $script:requests = @()
    $code = Invoke-FolioUpdater $dir $true
    Check ($code -eq 0 -and $asks -eq 1 -and ($requests -join ',') -eq 'update.json') 'Later skips the ZIP download'
    Check ((Get-LocalVersion $dir) -eq [version]'1.2.9') 'Later leaves the installation alone'
    $bad = $archive.Clone()
    $bad[111] = $bad[111] -bxor 1
    Reject { Install-FolioUpdate $dir '1.2.9' $releaseInfo $bad } 'verification failed' 'Corrupt package rejected'
    # Even with a matching checksum, an operator mix-up must not install
    # the Windows launcher, scanner or updater through a page update.
    $bundle = [IO.File]::ReadAllBytes((Join-Path $repo 'dist/Folio-Windows-Complete.zip'))
    $mixed = Read-Release $manifest
    $mixed.bytes = $bundle.Length
    $mixed.sha256 = Get-Digest $bundle
    Reject { Install-FolioUpdate $dir '1.2.9' $mixed $bundle } 'Unexpected number of files' 'Complete ZIP rejected as a page update'
    $mismatch = Read-Release $manifest
    $mismatch.version = [version]'9.9.9'
    Reject { Install-FolioUpdate $dir '1.2.9' $mismatch $archive } 'does not match' 'Mismatched embedded version rejected'
    foreach ($name in @('../Notes.pdf', 'source/../../Start-Folio.cmd', 'source/updater.ps1', 'other.exe', 'Start-Folio.cmd', 'CREDITS.txt', 'Update-Folio.cmd')) {
        $stream = [IO.MemoryStream]::new()
        $z = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create, $true)
        foreach ($member in @('CREDITS.txt', 'NOTICES.txt', 'READ-ME-FIRST.txt', $name)) {
            $entry = $z.CreateEntry($member).Open()
            $entry.WriteByte(1)
            $entry.Dispose()
        }
        $z.Dispose()
        $candidate = $stream.ToArray()
        $stream.Dispose()
        $fake = Read-Release $manifest
        $fake.sha256 = Get-Digest $candidate
        $fake.bytes = $candidate.Length
        Reject { Install-FolioUpdate $dir '1.2.9' $fake $candidate } 'Unexpected file|Missing required' "Unsafe or incomplete archive: $name"
    }
    Check ([IO.File]::ReadAllText((Join-Path $dir 'Notes.pdf')) -eq 'local private data') 'Rejected packages did not affect documents'
    [IO.File]::WriteAllText((Join-Path $dir 'package.json'), '{"name":"another-project"}')
    $restore = New-Install 'rollback'
    & {
        $writer = (Get-Item Function:Set-InstalledFile).ScriptBlock
        function Set-InstalledFile($New, $Destination, $Old) {
            & $writer $New $Destination $Old
            throw 'Simulated interruption after replacement'
        }
        Reject { Install-FolioUpdate $restore '1.2.9' $releaseInfo $archive } 'rolled back' 'Interrupted install reports rollback'
    }
    Check (([IO.File]::ReadAllText((Join-Path $restore 'Start-Folio.cmd')) -eq 'original launcher') -and
        ![IO.File]::Exists((Join-Path $restore 'folio-scan-helper.py')) -and
        (Get-LocalVersion $restore) -eq [version]'1.2.9') 'Rollback restores old files and removes additions'
    $script:accept = $true
    $script:requests = @()
    $script:messages = @()
    $code = Invoke-FolioUpdater $dir $false
    Check ($code -eq 10 -and !$messages.Count -and ($requests -join ',') -eq 'update.json,Folio-Windows.zip') 'One approval installs and requests relaunch without another click'
    Check ((Get-LocalVersion $dir) -eq $releaseInfo.version) 'Installed version matches the package'
    $backup = Get-ChildItem -LiteralPath $dir -Directory -Filter 'Folio-backup-*'
    Check ((Get-LocalVersion $backup.FullName) -eq [version]'1.2.9') 'Backup contains previous app'
    Check ([IO.File]::ReadAllText((Join-Path $dir 'Notes.pdf')) -eq 'local private data') 'Unrelated PDF preserved'
    Check (([IO.File]::ReadAllText((Join-Path $dir 'Update-Folio.cmd')) -eq 'existing updater') -and
        ([IO.File]::ReadAllText((Join-Path $dir 'Start-Folio.cmd')) -eq 'original launcher') -and
        ([IO.File]::ReadAllText((Join-Path $dir 'package.json')) -eq '{"name":"another-project"}') -and
        (Get-ChildItem -LiteralPath $dir -File).Count -eq 5) 'Only the browser page was updated'
    $script:requests = @()
    $code = Invoke-FolioUpdater $dir $true
    Check ($code -eq 0 -and $asks -eq 2 -and ($requests -join ',') -eq 'update.json') 'Current version never downloads or asks again'
    $code = Invoke-FolioUpdater $dir $false
    Check ($code -eq 0 -and $messages[-1] -match 'up to date') 'Manual up-to-date feedback'
    [IO.File]::WriteAllText((Join-Path $dir 'Folio-Windows.html'), '<meta name="folio-version" content="9.9.9">')
    $code = Invoke-FolioUpdater $dir $true
    Check ($code -eq 0 -and $asks -eq 2 -and (Get-LocalVersion $dir) -eq [version]'9.9.9') 'No downgrade from a newer local copy'
    $choice = New-Install 'startup'
    $code = Invoke-FolioUpdater $choice $true
    Check ($code -eq 10 -and $asks -eq 3 -and (Get-LocalVersion $choice) -eq $releaseInfo.version) 'Startup approval installs the offered version'
    Check (!(Get-ChildItem -LiteralPath $temp -Directory -Force -Recurse -Filter '.folio-stage-*')) 'Staging cleaned after success or failure'
    Write-Host "$checks updater checks passed."
} finally { [IO.Directory]::Delete($temp, $true) }
