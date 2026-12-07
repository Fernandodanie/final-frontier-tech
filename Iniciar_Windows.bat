@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js 20 o superior, o usa: python -m http.server 5500 --bind 127.0.0.1
 pause
 exit /b 1
)
echo Abre http://localhost:5500/ cuando aparezca el mensaje del servidor.
node server.mjs
pause
