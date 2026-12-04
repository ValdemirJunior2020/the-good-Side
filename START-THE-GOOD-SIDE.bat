@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Start-TheGoodSide-Services.ps1"
if errorlevel 1 (
 echo Startup encountered an error. See the message above.
 pause
)
endlocal
