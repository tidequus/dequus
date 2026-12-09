---
name: dequus-dev
description: "백엔드(FastAPI)와 프론트(Next.js) 개발 서버를 함께 실행하는 명령어"
disable-model-invocation: true
---

백엔드를 먼저 띄우고, 이어서 프론트를 띄운다. 두 서버는 각각 별도 터미널(백그라운드)에서 계속 실행한다.

### 1. 백엔드 (http://127.0.0.1:8080)
```
conda env list
conda activate venv
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
```

### 2. 프론트 (http://127.0.0.1:5173)
```
cd frontend
npm ci
npm run dev
```

## 필수 규칙 (MUST)

### 공통
상태를 먼저 확인: 메시지를 쓰기 전에 실제 상태부터 봅니다.
실제로 일어난 일만 메시지에 담기: 서버별로 설치를 했는지 건너뛰었는지, 실제 접속 주소, 포트가 바뀌었는지, 실패했다면 원인과 다음에 할 일을 적습니다.
실패를 성공이라고 쓰지 않습니다. 한쪽 서버만 떴다면 그렇게 적습니다.
포트 충돌(8080, 5173): 포트를 쓰고 있는 다른 프로세스를 임의로 종료하지 않고 먼저 알려 줍니다.

### 백엔드
conda init powershell은 처음 한 번만 실행: 이 명령은 실행할 때마다 PowerShell 프로필 파일을 고칩니다. 그래서 초기화 블록이 이미 있으면 건너뜁니다.
pip install은 필요할 때만 실행: requirements.txt가 바뀌었거나 pip check에서 문제가 보일 때만 돌립니다.
환경 확인: conda env list와 python 경로로 실제 venv 환경에서 돌고 있는지 확인하고, 메시지에 Python 버전을 적습니다. 환경이 없으면 새로 만들지 않고 멈춥니다.
비밀값 가리기: 에러 출력에 PostgreSQL 접속 정보, Supabase 키, AWS 키가 섞여 나와도 메시지에는 가려서 씁니다.

### 프론트
확인 항목: node_modules가 있는지, lock 파일이 바뀌었는지, npm run dev 출력에 나온 포트·경고·에러를 봅니다.
npm ci는 필요할 때만: node_modules가 없거나 lock 파일이 바뀌었을 때만 돌립니다. 매번 돌리면 실행할 때마다 설치 시간이 들기 때문입니다.
lock 파일 삭제나 --force 같은 조치는 확인을 받고 합니다.
