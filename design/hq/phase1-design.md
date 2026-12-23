# TIDEQUUS 가상 본사(/hq) — 1단계 기반 설계

작성일: 2026-12-23 · 상태: **확정 (2026-12-23 사용자 승인, 초안대로)**
함께 보는 파일: `design/hq/phase1-migration-draft.sql` (어떤 DB에도 적용하지 않은 초안)

이 문서는 코드가 아니라 설계다. 3단계 이후 구현은 이 문서를 기준으로 하고, 바뀌는 내용은 이 문서를 먼저 고친다.

---

## 1. 확정 사항과 결정 대기 사항

| 항목 | 상태 | 내용 |
|---|---|---|
| 프론트 경로 | **확정** | `/hq` |
| 기존 화면 | **확정** | 홈·관리자(`/admin`)·메일·페르소나·타이타닉·CCTV·리모컨·상단 바는 그대로 둔다. 4F에서 `/admin`으로 링크만 건다 |
| 렌더링 | **확정** | 2D (SVG/CSS). `three`는 새 본사에서 쓰지 않는다 |
| Supabase 접근 방식 | **확정** (D1) | 백엔드 전용 `SUPABASE_SERVICE_ROLE_KEY` + RLS 전면 차단 (7장) |
| 2F에 직원 출입 허용 여부 | **확정** (D2) | 교육 참여자·관리자·오너만 |
| 위임자 권한 회수 시 연쇄 회수 | **확정** (D3) | 연쇄 회수하지 않음, 감사 로그로 추적 |
| 오너 1명 고정 | **확정** (D4) | 활성 오너를 DB에서 1명으로 제한 |
| "구름서랍" 표기·마리 뿔·단순화 원화 제공자 | **확정** (D5, 초안대로) | 2단계 목업은 임시 SVG로 진행. 표기·뿔·확정 원화는 원화를 받을 때 다시 확인 |

---

## 2. 경로와 공간 모델

### 2.1 프론트엔드 경로 (Next.js App Router)

| 경로 | 화면 | 비고 |
|---|---|---|
| `/hq` | 본사 전체 단면도: 5개 층, 내 현재 위치, 층별 잠금 상태 | 층 이름과 잠금 여부만 표시 |
| `/hq/[floor]` | 층 화면: 사무실 목록·배치도, 잠긴 사무실 표시, 접근 요청 버튼 | `floor` ∈ `1`~`5`, 그 밖은 404 |
| `/hq/[floor]/[office_key]` | 사무실 화면: 구성원 캐릭터, 게시판·업무·자료 (3단계 이후) | 권한 없으면 잠금 화면 |

- 상단 `TopNav`와 하단 `RemoteControl`은 `app/layout.tsx`에서 그대로 감싼다 (CLAUDE.md 프론트 규칙 4).
- 페이지 파일은 Server Component로 두고, 층 이동·캐릭터 클릭 같은 상호작용만 Client Component로 분리한다.
- 현재 로그인 토큰은 Zustand 메모리에만 있으므로 권한 데이터는 클라이언트에서 백엔드 API로 가져온다.
  서버 렌더링 단계에서는 비공개 데이터를 그리지 않는다 (번들·HTML 노출 방지).
- 새 컴포넌트 위치: `frontend/components/hq/`. API 타입과 호출 함수는 기존 관례대로 `frontend/lib/api.ts`에 추가한다.

### 2.2 층 정의 (고정 5개)

| floor_number | floor_key | 이름 | 사무실 종류 (office_type) |
|---|---|---|---|
| 1 | `lounge` | 웰컴 라운지 | `lounge` |
| 2 | `education` | 교육 및 협업 | `lecture_room`, `project_room`, `collaboration_room`, `archive` |
| 3 | `department` | 부서 및 프로젝트 | `department`, `project` |
| 4 | `management` | 경영 및 관리자 | `management` |
| 5 | `owner` | 오너 프라이빗룸 | `owner_room` |

- 층은 고정이고, 사무실(`offices`)은 동적으로 추가·수정·비활성화한다. 삭제 대신 `is_active = false`로 비활성화해 기록을 보존한다.
- 라운지 정원은 1F `lounge` 사무실의 `capacity`(전체)와 `guest_capacity`(외부인)로 관리자가 설정한다.
- 3F 초기 부서 후보(연구, 개발, AI 연구, 영업, 운영, 데이터, 크리에이티브, 인프라, 고객지원)는 시드 예시로만 두고, 실제 생성은 관리자 화면에서 한다.

### 2.3 기존 AI 사무실(/admin)과의 관계

- `/admin`의 9개 부서(총괄실·리서치실 …)는 **AI 에이전트들의 작업 공간**이고, 3F 부서는 **사람의 부서**다. 둘을 같은 테이블로 합치지 않는다.
- `frontend/components/admin-office/agents.ts`의 `code`는 4단계에서 `agents.agent_code`로 그대로 옮긴다. 화면·위치·별명은 바꾸지 않는다.

---

## 3. 권한 주체·역할

### 3.1 주체(principal)

| principal_type | 무엇 | 인증 |
|---|---|---|
| `user` | 사람 (Supabase Auth 계정) | 기존 로그인 토큰 → 백엔드가 매 요청 Supabase로 확인 |
| `agent` | AI 에이전트 (사람과 별개) | 4단계에서 백엔드 발급 키 (DB에는 해시만 저장) |

AI 에이전트는 사람 계정의 권한을 상속하지 않는다. 에이전트를 만든 사람이 오너여도 에이전트는 자기 역할 배정만큼만 할 수 있다.

### 3.2 역할 (role_key)과 등급

| role_key | 표시 이름 | 등급 | 배정 범위(scope) |
|---|---|---|---|
| `owner` | 오너 | 100 | `global` 만 |
| `administrator` | 관리자 | 80 | `global` 또는 `floor`(1~4) |
| `department_manager` | 부서 책임자 | 60 | `office` (3F 부서) |
| `team_leader` | 팀장 | 40 | `office` |
| `team_member` | 팀원 | 20 | `office` |
| `education_member` | 교육 참여자 | 15 | `office` (2F 과정) 또는 `floor` 2 |
| `external_guest` | 외부 방문자 | 5 | `office` (1F 라운지) |
| `ai_agent` | AI 에이전트 | 등급 없음 | `floor` 또는 `office`, `allowed_actions` 필수 |

- 한 사람이 여러 배정을 가질 수 있다 (예: 개발실 팀원 + 데이터실 팀장).
- 배정에는 `starts_at`, `expires_at`, `revoked_at`이 있다. **현재 시각이 시작~만료 사이이고 회수되지 않은 배정만 유효**하다.
- 사무실 소속(OfficeMemberships)은 별도 테이블을 만들지 않고 `scope_type = 'office'` 배정으로 표현한다 (출처 하나로 통일).
- 캐릭터 외형·이름표·직책 표시는 권한 판정에 쓰지 않는다.

### 3.3 기존 관리자에서 옮겨 가기

- 지금 관리자는 `ADMIN_EMAIL` 환경변수 하나로 판정한다 (`MailService.verify_admin`).
- 마이그레이션 적용 후, 그 계정의 `user_id`로 `owner` 배정을 **수동으로 1건** 넣는다 (초안 SQL 끝의 주석 참고).
- 4단계에서 메일 관리 판정을 새 권한 검사로 바꾸기 전까지 `ADMIN_EMAIL` 방식은 그대로 둔다. 두 방식이 동시에 있는 기간에도 기존 동작은 바뀌지 않는다.

---

## 4. 권한 정책 (deny-by-default)

### 4.1 행동(action)

`enter`(공간 출입), `view`(열람), `create`, `update`, `delete`, `download`, `invite`, `delegate` — 각각 독립적으로 판정한다.

### 4.2 층 출입 (`enter` on floor)

층에 들어가면 그 층의 **사무실 이름과 잠금 여부**까지만 보인다. 사무실 안 데이터는 4.3의 사무실 권한이 따로 필요하다.

| 역할 \ 층 | 1F | 2F | 3F | 4F | 5F |
|---|---|---|---|---|---|
| owner | O | O | O | O | O |
| administrator (global) | O | O | O | O | **X** |
| administrator (floor N) | O | N=2면 O | N=3이면 O | N=4면 O | **X** |
| department_manager | O | X (D2) | O | O | X |
| team_leader | O | X (D2) | O | X | X |
| team_member | O | X (D2) | O | X | X |
| education_member | O | O | X | X | X |
| external_guest | O | X | X | X | X |
| ai_agent | 배정된 층·사무실이 있는 층만 | | | | **오너가 직접 배정한 경우만** |

- 로그인하지 않은 방문자는 `/hq` 어느 층에도 들어갈 수 없다 (공개 홈은 기존 `/` 그대로).
- 5F는 `owner`와, `owner`가 직접 만든 `ai_agent` floor 5 배정만 통과한다. 관리자는 global이어도 5F에 들어갈 수 없다.

### 4.3 사무실 안 행동 (자기 배정 범위 안에서)

| 역할 | enter·view | create | update·delete | download | invite | delegate |
|---|---|---|---|---|---|---|
| owner | 전부 | 전부 | 전부 | 전부 | 모든 역할 | 모든 역할 |
| administrator | 범위 안 1~4F | 범위 안 | 범위 안 | 범위 안 | `department_manager` 이하 | `department_manager` 이하 |
| department_manager | 자기 부서 + 4F 관리 화면(자기 부서 몫) | 자기 부서 | 자기 부서 | 자기 부서 | `team_leader` 이하, 자기 부서 | `team_leader`, 자기 부서 |
| team_leader | 자기 사무실 | 자기 사무실 | 게시판·업무 관리, 자기 사무실 | 제한 자료 포함 | **요청만** (`team_member`, 승인 필요) | X |
| team_member | 자기 사무실 | 자기 사무실 | 자기가 쓴 것만 | 일반 자료 | X | X |
| education_member | 자기 과정 사무실 | 자기 과정 | 자기가 쓴 것만 | 과정 자료 | X | X |
| external_guest | 라운지 공개 기능 | 라운지 채팅·자기소개·Q&A | 자기가 쓴 것만 | X | X | X |
| ai_agent | 배정 범위 | `allowed_actions`에 있을 때만 | 같음 | 같음 | X | X |

### 4.4 위임·초대 불변 규칙 (서버에서 강제)

1. 부여자는 대상 범위에 대해 `delegate`(배정) 또는 `invite`(초대) 권한이 있어야 한다.
2. 부여하는 역할의 등급은 **부여자 등급보다 낮아야** 한다 (오너 예외).
3. 부여하는 범위는 부여자 자신의 범위 안이어야 한다 (다른 부서에 줄 수 없음).
4. `owner`·`administrator`·`ai_agent` 역할, **5F 범위**는 오너만 부여할 수 있다. 위임으로 만들어질 수 없다.
5. 부여하는 배정의 만료일은 부여자 자신의 배정 만료일을 넘을 수 없다.
6. 자기 자신에게는 부여할 수 없다.
7. 팀장의 초대는 `pending_approval` 상태로 만들어지고, 같은 부서의 부서 책임자·관리자·오너가 승인해야 유효해진다.
8. 모든 부여·회수·거부는 감사 로그에 남긴다.

### 4.5 응답 규칙 (정보 노출 방지)

| 상황 | HTTP | 응답 내용 |
|---|---|---|
| 토큰 없음·만료·무효 | 401 | "로그인이 필요합니다" |
| 계정 상태 `suspended`·`left` | 403 | "접근이 중지된 계정입니다" |
| 들어갈 수 있는 층의 잠긴 사무실 | 403 | 사무실 이름과 잠금 여부만 (내용 없음) |
| 들어갈 수 없는 층의 사무실·자원 | **404** | 존재 여부도 알리지 않음 |
| 권한 판정 중 DB 오류 | 503 | 실패로 처리. **절대 허용으로 넘어가지 않는다** |

- 층 목록(`/hq`)에는 잠긴 층도 이름과 `is_locked`만 내려준다. 사무실 수·인원 같은 내부 정보는 넣지 않는다.
- 사용자 정보 카드(캐릭터 클릭)는 공개 필드만: `display_name`, `job_title`, `public_bio`, 소속 사무실 이름, 캐릭터. **이메일은 내려주지 않는다.**

---

## 5. 서버 측 권한 검사 구조

### 5.1 요청 흐름

```text
[Frontend /hq]  Authorization: Bearer <Supabase access_token>
   ▼
[Router]  Pydantic 입력 검증 → Service 호출만
   ▼
[shared/authz]  1) Supabase /auth/v1/user 로 토큰 확인 → user_id
                2) profiles.status = 'active' 확인
                3) 유효한 role_assignments 조회 (now 기준, 회수 제외)
                4) 정책표(4장)로 (주체, 행동, 자원) 판정 → 거부면 401/403/404
                5) 민감 행동은 audit_logs 기록
   ▼
[spokes/hq Service]  필드 선별·가공 후 응답
   ▼
[Frontend]  응답 그대로 표시, 실패는 실패로 표시
```

- **매 요청마다 DB에서 배정을 다시 읽는다.** 그래서 권한을 회수하거나 만료되면 다음 요청부터 바로 막힌다.
  세션·토큰 무효화 테이블(Sessions/TokenRevocations)은 만들지 않는다. 필요하면 4단계에서 Supabase 관리 API로 강제 로그아웃을 추가한다.
- 정책표는 처음에는 **코드 상수**(`shared/authz`)로 둔다. 역할·행동이 자주 바뀌는 요구가 생기면 그때 DB 테이블(Permissions)로 옮긴다.
- 판정 함수는 DB 없이 테스트할 수 있는 순수 함수로 만든다: `decide(principal, assignments, action, resource, now) -> allow | deny(reason)`.

### 5.2 백엔드 모듈 위치

| 위치 | 역할 | 만드는 방법 |
|---|---|---|
| `backend/shared/authz/` | 토큰 확인, 배정 조회, 정책 판정, 감사 기록 | 3단계에서 사용자가 `/dequus-clean`을 실행하거나 승인 후 진행 |
| `backend/spokes/hq/` | 층·사무실·초대·배정·캐릭터·에이전트 API | 같음 |
| `backend/main.py` | 라우터 등록 한 줄씩만 추가 | — |

### 5.3 API 초안 (3·4단계 구현 대상, 모두 `/hq` 접두사)

| 메서드·경로 | 용도 | 필요한 권한 |
|---|---|---|
| `GET /hq/me` | 내 프로필·배정·들어갈 수 있는 층 | 로그인 |
| `GET /hq/floors` | 5개 층 이름·`is_locked` | 로그인 |
| `GET /hq/floors/{floor_number}/offices` | 층의 사무실 이름·`is_locked` | 그 층 `enter` |
| `GET /hq/offices/{office_key}` | 사무실 상세·구성원 공개 정보 | 그 사무실 `view` |
| `POST /hq/offices`, `PATCH /hq/offices/{office_key}` | 사무실 생성·수정·비활성화 | 그 층 `create`·`update` |
| `POST /hq/invitations` | 초대 생성 (링크는 응답에 한 번만 표시) | `invite` + 4.4 규칙 |
| `POST /hq/invitations/accept` | 초대 수락 → 배정 생성 | 로그인 + 유효한 초대 토큰 |
| `POST /hq/invitations/{id}/approve`, `/revoke` | 팀장 초대 승인·초대 취소 | 4.4 규칙 7 |
| `GET /hq/role-assignments`, `POST /hq/role-assignments`, `POST /hq/role-assignments/{id}/revoke` | 배정 조회·부여·회수 | `delegate` + 4.4 규칙 |
| `GET /hq/me/character`, `PUT /hq/me/character` | 내 캐릭터 조회·변경 | 로그인 + 허용된 레이어 |
| `GET /hq/audit-logs` | 감사 로그 | 오너 전체, 관리자·부서 책임자는 자기 범위 |

---

## 6. 캐릭터 체계

| 라인 (`line`) | 기본형 (`base_key`) | 누가 배정 | 어디에 |
|---|---|---|---|
| `official` | `yongi`, `mari` | **오너만** | 브랜드 영역, 1F 안내 데스크, 5F 연출, 오너가 승인한 중요 AI 에이전트 |
| `simplified` | `dragon`, `horse` | 본인 선택 또는 관리자 | 라운지 방문자·교육생·팀원·관리자, 일반 AI 에이전트 |

- 공식 원본 파일은 수정하지 않고 버전 폴더에 보관한다:
  - 원본: `design/characters/official/{yongi,mari}/` (01·02 시트 그대로)
  - 사이트용 변환본: `frontend/public/characters/official/{yongi,mari}/v1/`
  - 단순화 레이어: `frontend/public/characters/simplified/{dragon,horse}/v1/{layer}/{option}.svg`
  - 출처 기록: `design/characters/PROVENANCE.md` (제작 도구·날짜·프롬프트·수정 이력·승인자)
- 단순화 캐릭터 레이어 (아래부터 위로 그리는 순서):
  `body`(기본형+색) → `wings_tail`(장식) → `outfit` → `mane`(갈기/머리) → `face`(표정) → `glasses` → `hat` → `badge` → `prop`(부서 소품) → `season_prop`
- 레이어 기준: 정사각 캔버스 512×512, 발 바닥 중앙을 기준점(256, 480)으로 통일. 색은 브랜드 팔레트 안의 정해진 값 목록에서만 고른다.
- DB의 `characters.layers`에는 **선택한 옵션 이름만** 저장한다 (예: `{"color_variant": "sky", "expression": "smile"}`).
  허용 옵션 목록은 서버가 검증한다. 이미지 주소나 임의 문자열은 받지 않는다.
- 주체 한 명당 활성 캐릭터는 1개다.

---

## 7. 데이터 모델 요약 (상세는 SQL 초안)

| 테이블 | 기획서 후보와의 대응 | 핵심 |
|---|---|---|
| `profiles` | Users | `auth.users` 1:1, 공개 필드, `status` |
| `floors` | Floors | 5개 고정 시드 |
| `offices` | Offices | 동적, 비활성화, 정원 |
| `role_assignments` | Roles, RoleAssignments, PermissionDelegations, OfficeMemberships, AgentPermissions | 주체·역할·범위·기간·회수·부여자 |
| `invitations` | Invitations | 토큰 해시만 저장, 만료·사용 횟수·취소·승인 |
| `characters`, `character_assignments` | Characters, CharacterAssignments, CharacterLayers | 라인·기본형·레이어 옵션 |
| `agents`, `agent_runs` | Agents, AgentRuns | 독립 ID, 승인 정책, 실행 기록 |
| `audit_logs` | AuditLogs | **수정·삭제 불가** (트리거로 차단) |

만들지 않는 것 (지금은 필요 없음): Permissions·ResourcePermissions(정책은 코드), Sessions·TokenRevocations(매 요청 재검증), Resources(3단계 게시판·자료 설계 때 다시 판단).

### 7.1 Supabase 접근 방식 (결정 D1)

| 방식 | 내용 | 장점 | 단점 |
|---|---|---|---|
| **A (권장, 초안 전제)** | 백엔드에만 `SUPABASE_SERVICE_ROLE_KEY`. 새 테이블은 RLS 켜고 정책 없음, `anon`·`authenticated` 권한 회수 | 권한 판정이 백엔드 한 곳. CLAUDE.md "백엔드 단일 게이트웨이"와 일치 | 서비스 키가 유출되면 전체 노출 → 백엔드 환경변수로만 관리, 로그 출력 금지 |
| B | 지금 `mails`처럼 사용자 토큰 + RLS 정책 | 키 추가 없음 | 4장 정책을 SQL 정책으로 똑같이 다시 써야 해서 두 곳이 어긋날 위험 |

---

## 8. 테스트 계획

| 구분 | 내용 | 단계 |
|---|---|---|
| 정책 단위 테스트 (DB 없음) | 역할 8종 × 층 5개 × 행동 8종 판정표가 4장과 일치 | 3 |
| 위임 규칙 | 4.4의 8개 규칙 각각 위반 시 거부 (상위 등급 부여, 다른 부서, 5F 위임, 만료일 초과, 자기 부여, 팀장 초대 미승인) | 3·4 |
| 기간 | 시작 전·만료 후·회수 후 배정은 무효 | 3 |
| 외부인 격리 | 외부인이 2~5F 모든 API에서 404/403, 응답에 다른 층 정보 없음 | 5 |
| 5F 우회 | 관리자(global)·에이전트(오너 미승인)가 5F 접근 시 404 | 5 |
| 회수 후 재사용 | 같은 토큰으로 회수 직후 요청 → 거부 | 5 |
| 장애 시 거부 | 배정 조회 실패 시 503, 허용으로 넘어가지 않음 | 4 |
| 회귀 | 기존 pytest, ESLint 0/0, `tsc`, `next build`, 기존 화면 동작 | 매 단계 |

---

## 9. 다음 단계 (2단계: 정적 목업) 예정 변경

- 새 파일: `frontend/app/hq/page.tsx`, `frontend/app/hq/[floor]/page.tsx`, `frontend/components/hq/*` (목업 데이터 포함)
- 기존 파일 수정: `frontend/components/top-nav.tsx`에 `/hq` 진입 링크 1개 (승인 시)
- DB·백엔드 변경 없음. 목업 데이터는 3단계에서 실제 API로 바꾸면서 지운다.

## 10. 변경 기록 (2026-12-23, 외관·라운지 통합)

- **로그인 유지**: 로그인 직후 프런트가 `POST /hq/session`으로 토큰을 넘기면, 백엔드가 Supabase로 확인한 뒤
  `hq_session` 쿠키(httpOnly, SameSite=Lax, https에서 Secure, Path=/hq, 토큰 만료까지·최대 1일)를 만든다.
  `/hq` API는 Authorization 헤더 또는 이 쿠키로 인증한다. 쿠키로 인증하는 변경 요청(POST·PATCH·PUT·DELETE)과
  세션 생성·삭제는 신뢰 출처(Origin) 목록(main.py CORS와 같은 값)에서 온 요청만 받는다. 로그아웃은 `DELETE /hq/session`.
  37행의 "토큰은 Zustand 메모리에만" 방식은 /hq 화면에서는 이 쿠키로 바뀌었다 (기존 관리자·메일 화면은 그대로).
- **정책 변경 (4장 보완)**: 배정이 없는 로그인 사용자(프로필 없음, status `none`)도 1F 웰컴 라운지에는 들어가
  **보기만** 할 수 있다 (`enter`, `view`). 라운지 글쓰기·다른 층·관리 기능은 여전히 거부된다. 정지·탈퇴 계정은 라운지도 거부.
  사람 계정의 5F 차단, AI 에이전트 분리 원칙은 바뀌지 않는다.
- **비로그인 방문자**: 본사 외관, 층 이름, 회사 소개만 보인다 (프런트 고정 문구). 층 내부 데이터는 401.
- **공식 캐릭터**: 승인된 시트에서 정면 그림만 무손실로 잘라 `frontend/public/characters/official/v1/`에 둔다.
  출처·자르기 좌표는 `design/characters/official/README.md`.

## 11. 변경 기록 (2026-12-23, 통합 로그인)

- **공통 세션**: `hq_session` 쿠키 경로를 `/hq` → `/`로 넓혀 가상 본사·관리자·메일 관리 API가 함께 쓴다.
  쿠키 처리(`request_token`, 신뢰 출처 검사, 쿠키 발급·삭제)는 `backend/shared/authz/adapter/inbound/api/v1/router/authz_router.py`에 모았다.
  로그아웃(`DELETE /hq/session`)은 `/`와 예전 `/hq` 경로 쿠키를 모두 지운다.
- **메일 API**(`GET /mails`, `GET /mails/users`, `POST /send-email`): Authorization 헤더 또는 공통 세션 쿠키로 토큰을 받는다.
  관리자 판정(ADMIN_EMAIL 일치)과 DB RLS는 `MailService` 그대로다. 쿠키로 보내는 발송 요청은 신뢰 출처만 허용한다.
- **관리자 화면 권한**: `/hq/me`에 서버 판정 `can_access_admin`(오너 또는 유효한 관리자 배정, 정지·탈퇴·에이전트 제외)을 추가했다.
  `/admin`, `/admin/mail`(주소록 포함)은 이 값이 참일 때만 열린다. `/admin/hq`는 로그인만 확인하고 층·사무실 권한은 서버가 판정한다.
  로그인했다는 사실만으로는 관리자 화면이 열리지 않는다.
- **로컬 개발 주의**: Google 로그인은 `FRONTEND_URL`(기본 `http://localhost:5173`)로 돌아온다. 페이지와 API가 각각 localhost / 127.0.0.1이면
  브라우저가 다른 사이트로 보아 쿠키를 싣지 않으므로, 프런트는 루프백 주소끼리만 API 호스트 이름을 페이지와 맞춘다(`sessionApiBase`).
