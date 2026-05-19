@echo off
setlocal
set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"
cd /d "%ROOT%"

echo ============================================
echo   Defendra - Starting all services
echo ============================================

where python >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found. Install Python 3.12+ and try again.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found. Install Node.js LTS and try again.
    pause
    exit /b 1
)

if not exist "%ROOT%\backend\.env" (
    echo Creating backend\.env from .env.example ...
    copy /Y "%ROOT%\backend\.env.example" "%ROOT%\backend\.env"
)

if not exist "%ROOT%\backend\.venv\Scripts\python.exe" (
    echo Creating backend virtual environment...
    python -m venv "%ROOT%\backend\.venv"
    "%ROOT%\backend\.venv\Scripts\python.exe" -m pip install -r "%ROOT%\backend\requirements.txt"
)

if not exist "%ROOT%\frontend\node_modules" (
    echo Installing frontend dependencies...
    npm --prefix "%ROOT%\frontend" install
)

echo [1/3] Starting Firestore emulator...
start "Firestore Emulator" cmd /k "cd /d "%ROOT%" && npm run firestore:emulator"
timeout /t 8 /nobreak >nul

echo [2/3] Starting Backend API on http://127.0.0.1:8000 ...
start "Defendra Backend" cmd /k "cd /d "%ROOT%\backend" && set FIRESTORE_EMULATOR_HOST=127.0.0.1:9099 && .venv\Scripts\python.exe -m uvicorn main:app --reload --host 0.0.0.0 --port 8000"

echo     Waiting for backend...
:wait_backend
timeout /t 2 /nobreak >nul
curl -s --max-time 3 http://127.0.0.1:8000/health >nul 2>&1
if errorlevel 1 goto wait_backend
echo     Backend is ready.

echo [3/3] Starting Frontend on http://localhost:5173 ...
start "Defendra Frontend" cmd /k "cd /d "%ROOT%" && npm run frontend:dev"

echo.
echo Bootstrapping admin user (admin@defendra.com) if needed...
curl -s -X POST http://127.0.0.1:8000/api/auth/bootstrap-admin ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@defendra.com\",\"full_name\":\"Defendra Admin\",\"password\":\"Admin@1234\",\"role\":\"admin\"}" >nul 2>&1

echo.
echo ============================================
echo   Defendra is starting!
echo   Dashboard:  http://localhost:5173
echo   API:        http://127.0.0.1:8000
echo   API docs:   http://127.0.0.1:8000/docs
echo.
echo   Login:
echo     Email:    admin@defendra.com
echo     Password: Admin@1234
echo ============================================
echo.
pause
