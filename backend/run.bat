@echo off
REM Run the Data Transformation Platform Backend

cd /d "%~dp0"

REM Check if virtual environment exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Install dependencies
echo Installing dependencies...
pip install -r requirements.txt

REM Run the server
echo.
echo ==========================================
echo   Starting Backend Server
echo   API: http://localhost:8000
echo   Docs: http://localhost:8000/docs
echo ==========================================
echo.

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
