---
name: dequus-git
description: "커밋 메시지를 자동 생성하고 GitHub에 업로드한다"
disable-model-invocation: true
---

```
git add .
git commit -F - <<'EOF'
$message
EOF
git push origin main
```



## 필수 규칙 (MUST)
커밋 전에 변경 내용을 먼저 확인: git status, git diff --staged, 직전 커밋 메시지를 읽은 뒤에 메시지를 씁니다.
같은 메시지 반복 금지:
고정 문구나 이전 메시지는 다시 쓰지 않습니다.
새로 쓴 제목이 직전 커밋 제목과 같으면 다시 작성합니다.
update, 수정처럼 단어 하나만 있는 메시지도 쓰지 않습니다.
형식: feat(backend): … 같은 Conventional Commits 형식을 씁니다. scope는 frontend, backend, ai, app, db, infra 중에서 고르고, 본문에는 클린 아키텍처의 어느 계층을 바꿨는지 적습니다.
안전장치:
스테이징된 변경이 없으면 커밋하지 않습니다.
.env 같은 비밀 파일이 들어 있으면 멈추고 알려 줍니다.
푸시가 거부돼도 force push는 하지 않습니다.
메시지는 heredoc(-F -)으로 넘겨서 따옴표가 있어도 깨지지 않게 했습니다.