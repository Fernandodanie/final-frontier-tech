@echo off
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js 20 o superior para iniciar el servidor FFT.
 pause
 exit /b 1
)
echo Abre http://localhost:5500/ cuando aparezca el mensaje del servidor.
node server.mjs
pause
