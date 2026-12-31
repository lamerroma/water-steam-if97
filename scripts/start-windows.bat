@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 "%~dp0serve.py" --open
  if not errorlevel 1 exit /b 0
)
where python >nul 2>nul
if %errorlevel%==0 (
  python "%~dp0serve.py" --open
  if not errorlevel 1 exit /b 0
)
echo.
echo [UK] Python 3 не знайдено. Установіть Python 3 (python.org) або відкрийте онлайн-версію PWA.
echo [EN] Python 3 was not found. Install Python 3 from python.org or open the online PWA.
echo.
pause
exit /b 1
