@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0folio-scan-helper.py" (
  echo Use Extract All on Folio-Windows-Complete.zip to include the phone scanner.
  pause
  exit /b 1
)
if not exist "%~dp0Folio-Windows.html" (
  echo Folio-Windows.html was not found beside this launcher.
  pause
  exit /b 1
)
rem Check for a usable Python 3 installation.
py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if not errorlevel 1 (
  py -3 "%~dp0folio-scan-helper.py"
  goto finished
)
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if not errorlevel 1 (
  python "%~dp0folio-scan-helper.py"
  goto finished
)
echo Phone scanning needs Python 3.8 or newer on this PC.
echo Install Python from python.org, then open this launcher again.
echo The other PDF tools work without Python: open Folio-Windows.html.
:finished
pause
