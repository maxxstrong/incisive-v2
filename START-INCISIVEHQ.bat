@echo off
setlocal
cd /d "%~dp0"
title IncisiveHQ launcher

echo ============================================
echo    IncisiveHQ - local prototype
echo ============================================
echo.
echo Needs Python only. No API keys, no MongoDB, no Node.
echo Answers are graded by the built-in offline grader
echo and saved to backend\data\sessions.json
echo.

where python >nul 2>&1
if errorlevel 1 (
  echo [X] Python was not found on PATH.
  echo     Install Python 3.10+ from https://python.org  ^(tick "Add to PATH"^)
  echo.
  pause
  exit /b 1
)

if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul

echo [1/3] Python virtual environment...
if not exist "backend\.venv\Scripts\python.exe" (
  python -m venv "backend\.venv"
  if errorlevel 1 (
    echo [X] Could not create the virtual environment.
    pause
    exit /b 1
  )
  echo       created.
) else (
  echo       already present.
)

echo [2/3] Dependencies ^(about a minute on first run^)...
"backend\.venv\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check --upgrade pip
"backend\.venv\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check -r "backend\requirements.txt"
if errorlevel 1 (
  echo [X] Dependency install failed - see the messages above.
  pause
  exit /b 1
)
echo       done.

echo [3/3] Starting the server...
start "IncisiveHQ server" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000"

echo       waiting for it to come up...
timeout /t 8 /nobreak >nul

start "" "http://localhost:8000"

echo.
echo ============================================
echo   App      http://localhost:8000
echo   API docs http://localhost:8000/docs
echo ============================================
echo.
echo Your browser should have opened at the dashboard.
echo To stop: close the "IncisiveHQ server" window.
echo.
echo This window can be closed.
pause
