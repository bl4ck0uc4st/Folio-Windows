@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0source\updater.ps1" (
  echo Extract the complete optional updater ZIP beside Folio-Windows.html.
  pause
  exit /b 1
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -STA -File "%~dp0source\updater.ps1"
if errorlevel 1 (
  echo Cannot run the optional updater. Keep Windows protection settings unchanged.
  echo Use the offline app download from the Folio Windows GitHub page.
  pause
  exit /b 1
)
