@echo off
set "STARTUP_KEY=HKCU\Software\Microsoft\Windows\CurrentVersion\Run"
set "STARTUP_NAME=DefendraAgent"

echo Removing Defendra Agent from Windows startup...
reg delete "%STARTUP_KEY%" /v "%STARTUP_NAME%" /f >nul 2>&1
echo Done. The agent will no longer start automatically.
echo.
echo To stop the currently running agent, open Task Manager and end "python.exe".
pause
