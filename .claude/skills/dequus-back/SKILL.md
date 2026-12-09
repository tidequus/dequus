---
name: dequus-git
description: "백엔드 서버 실행하는 명령어"
disable-model-invocation: true
---

```
conda env list
conda activate venv
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
```
## 필수 규칙 (MUST)
conda init powershell은 처음 한 번만 실행: 이 명령은 실행할 때마다 PowerShell 프로필 파일을 고칩니다. 그래서 초기화 블록이 이미 있으면 건너뛰게 했습니다.
pip install은 필요할 때만 실행: requirements.txt가 바뀌었거나 pip check에서 문제가 보일 때만 돌립니다.
환경 확인: conda env list와 python 경로로 실제 venv 환경에서 돌고 있는지 확인하고, 메시지에 Python 버전을 적습니다. 환경이 없으면 새로 만들지 않고 멈춥니다.
비밀값 가리기: 에러 출력에 PostgreSQL 접속 정보나 AWS 키가 섞여 나와도 메시지에는 가려서 씁니다.
8080 포트 충돌: 다른 프로세스를 종료하지 않고 먼저 알려 줍니다.