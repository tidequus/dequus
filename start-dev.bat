@echo off
setlocal
rem dequus 개발 서버 런처: 백엔드(8080)와 프론트엔드(5173)를 각각 별도 창에서 실행한다.
set "ROOT=%~dp0"

set "CONDA=%USERPROFILE%\anaconda3\condabin\conda.bat"
if not exist "%CONDA%" set "CONDA=conda"

netstat -ano | findstr /r /c:":8080 .*LISTENING" >nul
if %errorlevel%==0 (
  echo [백엔드] 8080 포트가 이미 사용 중이라 새로 띄우지 않습니다.
) else (
  echo [백엔드] http://127.0.0.1:8080 실행 창을 엽니다.
  start "dequus backend :8080" cmd /k "cd /d "%ROOT%backend" && "%CONDA%" run -n venv --no-capture-output python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload"
)

netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul
if %errorlevel%==0 (
  echo [프론트] 5173 포트가 이미 사용 중이라 새로 띄우지 않습니다.
) else (
  if not exist "%ROOT%frontend\node_modules" (
    echo [프론트] node_modules가 없습니다. frontend 폴더에서 npm ci를 먼저 실행하세요.
    pause
    exit /b 1
  )
  echo [프론트] http://127.0.0.1:5173 실행 창을 엽니다.
  start "dequus frontend :5173" cmd /k "cd /d "%ROOT%frontend" && npm run dev"
)

echo 프론트엔드 응답을 기다리는 중...
for /l %%i in (1,1,60) do (
  "%SystemRoot%\System32\curl.exe" -s -o nul http://127.0.0.1:5173 && goto :open
  "%SystemRoot%\System32\timeout.exe" /t 1 /nobreak >nul
)
echo 60초 안에 프론트엔드가 응답하지 않았습니다. 프론트 창의 오류를 확인하세요.
pause
exit /b 1

:open
start "" http://127.0.0.1:5173/titanic
echo 브라우저를 열었습니다. 서버를 끄려면 각 서버 창을 닫으세요.
"%SystemRoot%\System32\timeout.exe" /t 3 >nul
