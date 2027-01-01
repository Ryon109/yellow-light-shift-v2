@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 goto py
where python >nul 2>&1
if not errorlevel 1 goto python
echo Python is not installed. Open the game through GitHub Pages or install Python first.
pause
exit /b 1
:py
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8765/"
py -m http.server 8765 --bind 127.0.0.1
goto end
:python
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8765/"
python -m http.server 8765 --bind 127.0.0.1
:end
pause
