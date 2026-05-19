@echo off
echo Starting Defendra...

echo Cleaning up any leftover processes...
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":8000 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":5173 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
timeout /t 3 /nobreak >nul

echo [1/4] Starting Backend...
start "Backend" cmd /k "cd /d "%~dp0backend" && set FIRESTORE_EMULATOR_HOST=127.0.0.1:9099 && .venv\Scripts\python.exe -m uvicorn main:app --reload --host 0.0.0.0 --port 8000"

echo     Waiting for backend to be ready...
:wait_backend
timeout /t 2 /nobreak >nul
curl -s --max-time 3 http://127.0.0.1:8000/health >nul 2>&1
if %errorlevel% neq 0 goto wait_backend
echo     Backend is ready!

echo [2/4] Starting Frontend...
start "Frontend" cmd /k "cd /d "%~dp0" && npm run frontend:dev"
timeout /t 5 /nobreak >nul

echo [3/4] Starting Electron...
start "Electron" cmd /k "cd /d "%~dp0" && npm run electron:dev"
timeout /t 3 /nobreak >nul

echo [4/4] Starting Client Agent...
start "Client Agent" cmd /k "cd /d "%~dp0client_agent" && python -u main.py"

echo.
echo ============================================
echo   All services started successfully!
echo   Backend:      http://localhost:8000
echo   Frontend:     http://localhost:5173
echo   Electron:     Desktop app opening...
echo   Client Agent: Monitoring in background...
echo ============================================
echo.
pause
