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
