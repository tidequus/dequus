# AGENTS.md

이 문서는 본 프로젝트에서 AI 코딩 에이전트가 따라야 하는 **카파시(Karpathy) 4대 규칙**과 **데이터 흐름 아키텍처 하네스(Harness)**를 정의합니다.

---

## 1. 카파시 4대 행동 규칙 (Karpathy Core Rules)

### 1) 코딩 전에 생각하기 (Think Before Coding)
- 가정을 숨기지 말고 명시한다. 요구사항이 모호하거나 여러 해석이 가능하면 임의로 결정해 구현하지 말고 먼저 질문하거나 선택지를 제시한다.
- 더 단순하고 안전한 구조가 있다면 구현 전에 제안한다.

### 2) 단순함 우선 (Simplicity First)
- 요청을 해결하는 데 필요한 최소한의 코드만 작성한다.
- 요청받지 않은 기능, 과도한 추상화, 불필요한 래퍼나 설정 옵션을 임의로 추가하지 않는다.

### 3) 최소 개입 / 외과 수술식 변경 (Surgical Changes)
- 요청받은 파일과 영역만 정밀하게 수정한다. 주변의 정상 동작 코드, 포맷, 기존 주석을 임의로 리팩토링하지 않는다.
- 작업 과정에서 사용하지 않게 된 import, 변수, 임시 코드는 반드시 제거한다.

### 4) 목표 지향적 실행 및 검증 (Goal-Driven Execution)
- 구현 전에 검증 가능한 성공 기준을 정하고, 수정 후 실제 빌드·타입 검사·실행 테스트로 통과를 확인한 뒤 완료를 보고한다.

---

## 2. 아키텍처 하네스: Frontend ↔ Backend ↔ Supabase 단일 경로 강제

### 필수 데이터 흐름
```text
[Frontend Input] ──▶ [Backend: backend/main.py] ──▶ [Supabase]
[Frontend Output] ◀── [Backend: backend/main.py] ◀── [Supabase]
```

### 절대 규칙 (Invariants)
1. **프론트엔드 → Supabase 직접 통신 금지**
   - `frontend/` 내 어떤 파일에서도 Supabase URL(`*.supabase.co`), `@supabase/supabase-js`, `/auth/v1/*`, `/rest/v1/*`를 직접 import하거나 호출하지 않는다.
   - `frontend/` 또는 `frontend/.env`에 `SUPABASE_URL`, `SUPABASE_KEY` 등 Supabase 접속 정보나 키를 저장·노출하지 않는다.
2. **모든 입출력의 백엔드 경유 의무**
   - 프론트엔드에서 입력된 모든 데이터(로그인 자격 증명, 챗 질문, 폼 데이터 등)는 반드시 백엔드(`backend/main.py`, 기본 `http://127.0.0.1:8080`) API로만 전송한다.
   - Supabase에서 조회·인증·저장된 모든 결과와 오류 응답은 반드시 백엔드를 거쳐 프론트엔드로 반환한다.
3. **백엔드 단일 책임 (`backend/`)**
   - `backend/.env`의 `SUPABASE_URL`, `SUPABASE_KEY` 로딩 및 Supabase 요청/응답 처리는 오직 백엔드에서만 수행한다.
   - 백엔드는 프론트엔드 입력을 검증하고, Supabase가 승인/성공 응답을 반환한 경우에만 성공을 내려보내며, 조건 불일치·오류 시 명확한 HTTP 오류 상태 코드(`4xx`/`5xx`)를 반환한다.

---

## 3. 변경 후 검증 게이트 (Verification Harness)

코드 수정 후 작업을 마치기 전에 아래 3가지를 반드시 검증한다.

1. **경계 위반 검사 (`frontend/` 내 Supabase 직접 참조 0건 확인)**
   ```powershell
   Get-ChildItem -Path frontend -Include *.ts,*.tsx,*.js,*.jsx,*.json,.env* -Recurse -Force | Where-Object { $_.FullName -notmatch '\\(node_modules|dist)\\' } | Select-String -Pattern "supabase" -CaseSensitive:$false
   ```
   - `frontend/` 소스, 설정, `.env` 파일에 Supabase 직접 호출/URL/키가 없어야 한다.
2. **프론트엔드 타입·빌드 검증**
   ```powershell
   Set-Location frontend; npm run build
   ```
3. **백엔드 API 경유 동작 검증**
   - 수정한 백엔드 엔드포인트(`backend/main.py`)에 대해 정상 요청(Supabase 경유 성공) 및 실패 요청(조건 불일치 시 거부)을 테스트해 예상 HTTP 상태 코드와 응답을 확인한다.
