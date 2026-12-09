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

---

## 4. 표준 기술 스택

| 영역 | 기술 |
| --- | --- |
| Framework | Next.js App Router |
| Language | TypeScript |
| UI | shadcn/ui |
| CSS | Tailwind CSS |
| Global State | Zustand |
| Icon | Lucide React |
| Backend | FastAPI |
| Database / Auth | Supabase |
| Package Manager | npm |
| Linter | ESLint |

---

## 5. 기존 코드 리팩터링

- 기존 React/Vite 기반 프론트엔드를 Next.js App Router 기반으로 전환한다.
- 표준 기술 스택과 일치하지 않는 기존 코드는 리팩터링한다.
- 기존 UI 컴포넌트는 shadcn/ui와 Tailwind CSS 기반으로 전환한다.
- 클라이언트 전역 상태는 Zustand로 통합한다.
- 역할이 중복되는 기존 라이브러리는 대체 후 제거한다.
- 기존 서비스의 기능과 비즈니스 로직은 유지한다.
- FastAPI를 통한 Supabase 단일 게이트웨이 구조는 반드시 유지한다.
- 본 리팩터링은 외과적 수정 원칙(1-3)의 승인된 예외로 적용하되, 전환에 필요한 범위만 변경한다.

---

## 6. 의존성 통제

- 표준 기술 스택을 임의로 변경하지 않는다.
- 기존 표준 라이브러리와 컴포넌트를 우선 재사용한다.
- 표준 기술 스택으로 전환하는 데 필요한 의존성 설치 및 제거는 허용한다.
- 그 외 신규 라이브러리 설치 및 버전 변경은 사용자 승인을 받는다.
- shadcn/ui 공식 필수 의존성은 허용한다.
- MUI, Ant Design, Chakra UI, Bootstrap, Redux, Jotai, Recoil, MobX, styled-components 등 표준 기술과 역할이 중복되는 라이브러리의 설치 및 사용을 금지한다.

---

## 7. 코드 품질 통제

- TypeScript strict 모드를 강제한다.
- 명시적 `any` 및 타입 검사 우회를 금지한다.
- ESLint Error 0, Warning 0을 강제한다.
- `eslint-disable`, `@ts-ignore`, `@ts-nocheck` 사용을 금지한다.
- 미사용 변수 및 import를 제거한다.
- React Hooks 규칙을 엄격하게 준수한다.
- ESLint 검사 대상에서 소스 파일을 임의로 제외하지 않는다.
- 오류 해결을 목적으로 검사 규칙을 완화하거나 비활성화하지 않는다.
- 하네스 및 품질 검증 설정을 사용자 승인 없이 변경하지 않는다.

---

## 8. Next.js 개발 규칙

- Server Component를 우선 사용한다.
- 필요한 경우에만 Client Component를 사용한다.
- 지역 상태는 React 기본 기능으로 관리한다.
- 클라이언트 전역 상태는 Zustand로 관리한다.
- 모든 업무 데이터 및 인증 요청은 FastAPI를 경유한다.
- Next.js 내부에 FastAPI의 비즈니스 로직을 중복 구현하지 않는다.

---

## 9. 작업 완료 검증

3장의 검증 게이트에 더해 아래 항목을 모두 통과해야 작업 완료로 판단한다.

1. 미승인 의존성 및 금지 라이브러리 검사
2. ESLint Error 0, Warning 0 검사
3. TypeScript 타입 검사
4. Production Build 검사
5. 기존 기능 및 API 연동 회귀 검사

- 검증하지 못한 항목은 사유와 함께 보고한다.
- 설정을 수정하여 코드를 통과시키지 않는다. 코드를 수정하여 설정을 통과시킨다.

