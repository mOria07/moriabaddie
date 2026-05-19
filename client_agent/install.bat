@echo off
setlocal

set "AGENT_DIR=%~dp0"
set "AGENT_DIR=%AGENT_DIR:~0,-1%"
set "STARTUP_KEY=HKCU\Software\Microsoft\Windows\CurrentVersion\Run"
set "STARTUP_NAME=DefendraAgent"

echo ============================================
echo   Defendra Client Agent - Installer
echo ============================================
echo.

:: Install Python dependencies
echo [1/3] Installing dependencies...
pip install requests python-dotenv psutil watchdog pywin32 pyclamd huggingface_hub >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies. Make sure Python and pip are installed.
    pause
    exit /b 1
)
echo       Done.

:: Register in Windows startup (runs on login)
echo [2/3] Registering agent to run on Windows startup...
reg add "%STARTUP_KEY%" /v "%STARTUP_NAME%" /t REG_SZ /d "python \"%AGENT_DIR%\main.py\"" /f >nul
if %errorlevel% neq 0 (
    echo WARNING: Could not register startup. You may need to run as Administrator.
) else (
    echo       Registered in Windows startup.
)

:: Start the agent now
echo [3/3] Starting Defendra Agent...
echo.
echo ============================================
echo   Installation complete!
echo ============================================
echo.
echo   The agent will now:
echo   - Run automatically every time Windows starts
echo   - Scan your system for threats on startup
echo   - Monitor USB drives, processes, and email
echo   - Send all detections to the Defendra dashboard
echo   - Re-scan every 6 hours automatically
echo.
echo   To uninstall, run: uninstall.bat
echo.
start "Defendra Agent" /min python "%AGENT_DIR%\main.py"
echo   Agent started in background.
echo.
pause
