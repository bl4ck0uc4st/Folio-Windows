@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0Update-Folio.html" (
  echo Use Extract All on Folio-Windows-Complete.zip. Keep all files together.
  pause
  exit /b 1
)
start "" "%~dp0Update-Folio.html"
