---
name: dequus-git
description: "프론트 서버 실행하는 명령어"
disable-model-invocation: true
---

```
cd frontend
npm ci
npm run dev
```
## 필수 규칙 (MUST)
상태를 먼저 확인: 메시지를 쓰기 전에 실제 상태부터 봅니다. 확인하는 것은 node_modules가 있는지, lock 파일이 바뀌었는지, npm run dev 출력에 나온 포트·경고·에러입니다.
실제로 일어난 일만 메시지에 담기:
설치를 했는지 건너뛰었는지
실제 접속 주소
포트가 바뀌었는지
실패했다면 원인과 다음에 할 일
npm ci는 필요할 때만: node_modules가 없거나 lock 파일이 바뀌었을 때만 돌립니다. 원래처럼 매번 돌리면 실행할 때마다 설치 시간이 들기 때문입니다.
안전장치:
실패를 성공이라고 쓰지 않습니다.
lock 파일 삭제나 --force 같은 조치는 확인을 받고 합니다.
포트를 쓰고 있는 다른 프로세스를 임의로 종료하지 않습니다.