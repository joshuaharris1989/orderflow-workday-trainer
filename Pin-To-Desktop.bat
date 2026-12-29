@echo off
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\OrderFlow Live PC.lnk'); $s.TargetPath = '%~dp0Start-OrderFlow-Live.bat'; $s.WorkingDirectory = '%~dp0'; $s.Description = 'Launch OrderFlow Workday Trainer with Live PC Engine (Python, SQLite, Git, Docker)'; $s.Save()"
echo.
echo Created "OrderFlow Live PC" shortcut on your Desktop!
pause
