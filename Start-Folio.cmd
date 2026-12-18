@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0Folio-Windows.html" (
  echo Use Extract All on Folio-Windows-Complete.zip. Keep all files together.
  pause
  exit /b 1
)
if exist "%~dp0source\updater.ps1" (
  "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -STA -File "%~dp0source\updater.ps1" -Startup
  if not errorlevel 1 exit /b 0
)
rem A missing helper or a Windows script restriction must not prevent offline use.
start "" "%~dp0Folio-Windows.html"
