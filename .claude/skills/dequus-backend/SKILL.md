---
name: dequus-backend
description: "백엔드(FastAPI) 개발 서버를 http://127.0.0.1:8080 에서 실행하는 명령어"
disable-model-invocation: true
---

백엔드 서버를 별도 터미널(백그라운드)에서 계속 실행한다.

### 실행 (http://127.0.0.1:8080)
```
conda env list
cd backend
conda run -n venv python -c "import sys; print(sys.executable, sys.version.split()[0])"
conda run -n venv python -m pip check
conda run -n venv python -m pip install -r requirements.txt   # 필요할 때만
conda run -n venv --no-capture-output python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
```

> `conda activate venv`는 사용하지 않는다. 에이전트 셸은 명령마다 새 셸이고 PowerShell 프로필에 conda 초기화가 없어, `activate`가 오류 없이 무시되고 base Python으로 실행된다. 항상 `conda run -n venv`를 쓴다.

## 필수 규칙 (MUST)

### 상태 확인
- 실행 전에 실제 상태부터 확인한다: conda 환경 목록, 활성 Python 경로·버전, 8080 포트 사용 여부.
- 서버가 떴는지는 uvicorn 출력의 `Application startup complete`와 `http://127.0.0.1:8080/docs` 200 응답으로 확인한 뒤에만 성공이라고 쓴다. (`/`는 라우트가 없어 404가 정상이다.)

### 환경
- 모든 Python 명령은 `conda run -n venv`로 실행한다. `conda activate`에 의존하지 않는다.
- `conda init powershell`은 실행하지 않는다. 사용자 PowerShell 프로필을 고치는 명령이므로 필요하면 먼저 확인을 받는다.
- `sys.executable`이 `...\envs\venv\python.exe`인지 확인하고, 메시지에 Python 버전을 적는다.
- `venv` 환경이 없으면 새로 만들지 않고 멈춘 뒤 알린다.

### 의존성
- `pip install -r requirements.txt`는 필요할 때만 실행한다: `requirements.txt`가 바뀌었거나 `pip check`에서 문제가 보일 때.
- `requirements.txt`에 없는 패키지를 임의로 설치하거나 버전을 바꾸지 않는다. 필요하면 먼저 확인을 받는다.

### 포트
- 8080 포트가 사용 중이면 그 프로세스를 임의로 종료하지 않고, PID와 프로세스 이름을 알려 준 뒤 지시를 기다린다.
- 포트를 임의로 바꾸지 않는다. 프론트엔드가 `http://127.0.0.1:8080`을 기준으로 백엔드를 호출한다.

### 보안
- `SUPABASE_URL`, `SUPABASE_KEY` 등 접속 정보는 `backend/.env`에서만 읽는다. 값을 출력하거나 다른 파일로 복사하지 않는다.
- 에러 출력에 PostgreSQL 접속 정보, Supabase 키, AWS 키 등 비밀값이 섞여 나오면 메시지에는 가려서(`****`) 쓴다.

### 보고
- 실제로 일어난 일만 적는다: 설치를 했는지 건너뛰었는지, Python 버전, 실제 접속 주소, 실패했다면 원인과 다음에 할 일.
- 실패를 성공이라고 쓰지 않는다.
