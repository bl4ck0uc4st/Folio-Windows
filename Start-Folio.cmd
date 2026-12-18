@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0Folio-Windows.html" (
  echo Use Extract All on Folio-Windows-Complete.zip. Keep all files together.
  pause
  exit /b 1
)
set "folder=%~dp0"
if "%folder:~0,2%"=="\\" goto offline
setlocal EnableDelayedExpansion
set "folder=!folder:\=/!"
set "folder=!folder:%%=%%25!"
set "folder=!folder:#=%%23!"
set "folder=!folder: =%%20!"
setlocal DisableDelayedExpansion
set "page=Folio-Windows.html?pc=%COMPUTERNAME%"
if exist "%~dp0Update-Folio.html" if not exist "%~dp0Folio-Offline.txt" set "page=Update-Folio.html#startup=1&pc=%COMPUTERNAME%"
for %%B in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe") do (
  if exist "%%~B" (
    start "" "%%~B" "file:///%folder%%page%"
    if not errorlevel 1 exit /b 0
  )
)
:offline
start "" "%~dp0Folio-Windows.html"
