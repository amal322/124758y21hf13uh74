@echo off
setlocal
cd /d "%~dp0"
set "PY=py -3"
where py >nul 2>&1 || set "PY=python"
%PY% -c "import sqlite3,sys;sys.exit(sys.version_info<(3,10))" >nul 2>&1
if errorlevel 1 (
  echo EGOX requires Python 3.10 or newer with SQLite. See README.txt.
  pause
  exit /b 1
)
%PY% -B -X utf8 service\server.py --open %*
if errorlevel 1 (
  pause
  exit /b 1
)
endlocal
