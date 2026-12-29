@echo off
setlocal
title OrderFlow — Live PC Bridge (http://127.0.0.1:8787)
cd /d "%~dp0"

echo ============================================================
echo   OrderFlow Workday Trainer — Live PC Engine Launcher
echo ============================================================
echo.

rem Open browser 2 seconds after server starts (background helper)
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8787/"

py scripts\live_bridge.py --port 8787
if errorlevel 1 (
  echo.
  echo Could not launch via 'py'. Trying 'python'...
  python scripts\live_bridge.py --port 8787
)
pause
