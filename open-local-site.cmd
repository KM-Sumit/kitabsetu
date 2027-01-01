@echo off
setlocal
cd /d "%~dp0"
set "WEB_PORT=8084"
start "KitabSetu local server" cmd /k "npm run web:local"
set "API_READY="
set "WEB_READY="
for /L %%i in (1,1,45) do (
  curl.exe --silent --fail http://127.0.0.1:4000/v1/health >nul 2>&1 && set "API_READY=1"
  curl.exe --silent --fail http://127.0.0.1:8084/healthz >nul 2>&1 && set "WEB_READY=1"
  if defined API_READY if defined WEB_READY goto :services_ready
  timeout /t 1 /nobreak >nul
)
:services_ready
if not defined API_READY if not defined WEB_READY (
  echo KitabSetu API and website did not become ready. Check the KitabSetu local server window for errors.
  pause
  exit /b 1
)
if not defined API_READY (
  echo KitabSetu API did not become ready. Check the KitabSetu local server window for errors.
  pause
  exit /b 1
)
if not defined WEB_READY (
  echo KitabSetu website did not become ready. Check the KitabSetu local server window for errors.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:%WEB_PORT%/"
