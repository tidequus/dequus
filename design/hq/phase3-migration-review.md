# 가상 본사(/hq) 마이그레이션 사전 검증 결과

- 작성: 2026-12-23
- 상태: **미적용**. 운영 DB에는 접속하지 않았고, 오너 등록도 하지 않았다.
- 대상 파일: `supabase/migrations/20261223000000_create_hq_tables.sql`
- 이후 변경(2026-12-23): 시퀀스 권한 회수, `lock_timeout` 추가. 최신 검증 결과(86/86)와 적용 계획은 `phase4-apply-plan.md`를 따른다.

## 1. SQL 파일 목록

| 파일 | 용도 | 자동 실행 |
|---|---|---|
| `supabase/migrations/20261223000000_create_hq_tables.sql` | 최종 마이그레이션 (테이블 10개, 함수 12개, 트리거 3개, RLS·권한) | Supabase CLI·MCP로 적용할 때만 |
| `design/hq/hq-preflight.sql` | 적용 직전 읽기 전용 점검 (이름 충돌, 역할, auth 컬럼, 기존 행 수) | 아니오 (수동) |
| `design/hq/hq-owner-bootstrap.sql` | 최초 오너 수동 등록 (UUID와 이메일 대조) | 아니오 (수동, SQL 편집기 전용) |
| `design/hq/hq-rollback.sql` | 롤백 (새 객체만 삭제) | 아니오 (수동) |
| `design/hq/phase1-migration-draft.sql` | 1단계 초안. 위 최종 파일로 대체됨 (참고용으로 보관) | 아니오 |

- 저장소에 CI 설정(`.github/`)이나 Supabase CLI 연결 설정(`supabase/config.toml`)이 없다. 마이그레이션 폴더의 파일이 자동으로 운영 DB에 적용되는 경로는 확인되지 않았다.

## 2. 초안 대비 바뀐 점

1. `begin`/`commit` 삭제: CLI·MCP가 파일을 한 트랜잭션으로 실행한다. SQL 편집기에서 직접 실행할 때만 감싼다.
2. DB 방어선 추가 (백엔드 판정과 같은 규칙을 DB도 강제)
   - 역할 배정: 층 범위는 관리자(1~4F), 교육 참여자(2F), AI 에이전트만. 5F 층 범위는 AI 에이전트만.
   - 초대: 층 범위는 교육 참여자 2F만. `token_hash`는 64자리 16진수(sha256)만. 취소 상태와 취소자·시각을 함께 기록.
   - 감사 로그: `action` 길이, `detail`은 JSON 객체만.
3. 트리거 `hq_guard_role_assignment`: API 역할(anon·authenticated·service_role)은 오너 배정을 만들거나 바꿀 수 없다. 배정은 회수만 할 수 있고, 회수된 배정은 다시 바꿀 수 없다.
4. 트랜잭션 함수 9개 추가 (업무 변경과 감사 로그를 함께 저장하거나 함께 취소). 아래 5장 참고.
5. 권한 정리: Supabase가 public 스키마 새 객체에 자동으로 주는 기본 권한을 명시적으로 회수하고, service_role에는 조회·추가·수정만 준다 (삭제·비우기 없음). 함수 실행 권한도 service_role에만.
6. 오너 등록을 이메일 검색에서 **UUID + 이메일 대조 + 이메일 인증 확인** 방식으로 바꾸고 별도 파일로 분리.

## 3. SQL 문법 검사와 로컬 검증

- 도구: PGlite 0.6.4 (WebAssembly로 컴파일한 PostgreSQL 19.0). 세션 임시 폴더에만 설치했고 프로젝트 의존성은 바꾸지 않았다.
- Supabase 흉내 환경: `anon`·`authenticated`·`service_role`(BYPASSRLS) 역할, `auth.users`, `auth.jwt()`, Supabase식 기본 권한(public 새 객체에 세 역할 전체 권한).
- 순서: 기존 `20261218000000_create_mails.sql` 적용 → 샘플 메일 2건 → 새 마이그레이션 적용 → 동작 검사 → 롤백 → 재적용.
- 결과: **84개 검사 모두 통과** (문법·적용, 권한·RLS, 원자성, 캐릭터 트랜잭션, 초대 수락, 오너 방어, 감사 로그 불변, 기존 테이블 무변경, 롤백·재적용).
- 한계
  - Supabase 운영 DB의 PostgreSQL 버전(보통 15·17)과 다르다. 사용한 문법(`gen_random_uuid`, identity, 부분 인덱스, `jsonb_to_record`, `is distinct from` 행 비교)은 PostgreSQL 13 이상 공통 기능이다.
  - PGlite에서는 마이그레이션을 superuser로 실행했다. Supabase에서는 `postgres` 역할(superuser 아님)로 실행된다. 새 객체만 만들고 `auth.users`는 외래키로 참조만 하므로 권한 문제는 예상되지 않지만 실제 확인은 아니다.
  - PostgREST(`/rest/v1/rpc`)가 errcode `PT403`/`PT409`를 HTTP 403/409로 바꾸는 동작은 PGlite에서 확인할 수 없다 (errcode 값까지만 확인).
  - Supabase 테스트 브랜치는 운영 프로젝트에 연결되고 비용이 들어 사용하지 않았다.

## 4. 새 테이블 10개 구조

(PGlite 카탈로그에서 자동 생성한 내용)

#### 1. `profiles`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| user_id | uuid | 아니오 |  |
| display_name | text | 아니오 |  |
| job_title | text | 예 |  |
| public_bio | text | 예 |  |
| status | text | 아니오 | 'active'::text |
| created_at | timestamp with time zone | 아니오 | now() |
| updated_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(user_id) → auth.users(id) ON DELETE RESTRICT`
- PK·UNIQUE: `PRIMARY KEY (user_id)`
- 추가 인덱스: 없음
- CHECK 제약 4개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 2. `floors`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| floor_number | smallint | 아니오 |  |
| floor_key | text | 아니오 |  |
| name | text | 아니오 |  |

- 외래키: 없음
- PK·UNIQUE: `PRIMARY KEY (floor_number)`, `UNIQUE (floor_key)`
- 추가 인덱스: 없음
- CHECK 제약 1개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: SELECT

#### 3. `offices`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| floor_number | smallint | 아니오 |  |
| office_key | text | 아니오 |  |
| name | text | 아니오 |  |
| office_type | text | 아니오 |  |
| capacity | integer | 예 |  |
| guest_capacity | integer | 예 |  |
| is_active | boolean | 아니오 | true |
| sort_order | integer | 아니오 | 0 |
| created_by | uuid | 예 |  |
| created_at | timestamp with time zone | 아니오 | now() |
| updated_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(created_by) → auth.users(id)`, `(floor_number) → floors(floor_number)`
- PK·UNIQUE: `PRIMARY KEY (id)`, `UNIQUE (office_key)`
- 추가 인덱스: `INDEX offices_floor_idx (floor_number, sort_order) WHERE is_active`
- CHECK 제약 7개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 4. `agents`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| agent_code | text | 아니오 |  |
| display_name | text | 아니오 |  |
| description | text | 예 |  |
| status | text | 아니오 | 'active'::text |
| approval_policy | text | 아니오 | 'owner_approval_required'::text |
| credential_hash | text | 예 |  |
| created_by | uuid | 아니오 |  |
| created_at | timestamp with time zone | 아니오 | now() |
| updated_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(created_by) → auth.users(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`, `UNIQUE (agent_code)`, `UNIQUE (credential_hash)`
- 추가 인덱스: 없음
- CHECK 제약 5개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 5. `invitations`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| email | text | 예 |  |
| token_hash | text | 아니오 |  |
| role_key | text | 아니오 |  |
| scope_type | text | 아니오 |  |
| scope_floor | smallint | 예 |  |
| scope_office_id | uuid | 예 |  |
| access_starts_at | timestamp with time zone | 아니오 | now() |
| access_expires_at | timestamp with time zone | 예 |  |
| link_expires_at | timestamp with time zone | 아니오 |  |
| max_uses | integer | 아니오 | 1 |
| use_count | integer | 아니오 | 0 |
| status | text | 아니오 | 'pending'::text |
| invited_by | uuid | 아니오 |  |
| approved_by | uuid | 예 |  |
| revoked_by | uuid | 예 |  |
| revoked_at | timestamp with time zone | 예 |  |
| created_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(approved_by) → auth.users(id)`, `(invited_by) → auth.users(id)`, `(revoked_by) → auth.users(id)`, `(scope_floor) → floors(floor_number)`, `(scope_office_id) → offices(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`, `UNIQUE (token_hash)`
- 추가 인덱스: `INDEX invitations_created_idx (created_at DESC)`
- CHECK 제약 13개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 6. `role_assignments`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| principal_type | text | 아니오 |  |
| principal_id | uuid | 아니오 |  |
| role_key | text | 아니오 |  |
| scope_type | text | 아니오 |  |
| scope_floor | smallint | 예 |  |
| scope_office_id | uuid | 예 |  |
| allowed_actions | text[] | 예 |  |
| starts_at | timestamp with time zone | 아니오 | now() |
| expires_at | timestamp with time zone | 예 |  |
| revoked_at | timestamp with time zone | 예 |  |
| revoked_by | uuid | 예 |  |
| granted_by_type | text | 아니오 |  |
| granted_by | uuid | 예 |  |
| invitation_id | uuid | 예 |  |
| created_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(granted_by) → auth.users(id)`, `(invitation_id) → invitations(id)`, `(revoked_by) → auth.users(id)`, `(scope_floor) → floors(floor_number)`, `(scope_office_id) → offices(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`
- 추가 인덱스: `INDEX role_assignments_office_idx (scope_office_id) WHERE (revoked_at IS NULL)`, `INDEX role_assignments_principal_idx (principal_type, principal_id) WHERE (revoked_at IS NULL)`, `UNIQUE INDEX role_assignments_single_owner_idx (role_key) WHERE ((role_key = 'owner'::text) AND (revoked_at IS NULL))`
- CHECK 제약 16개, 트리거: `role_assignments_guard`
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 7. `characters`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| line | text | 아니오 |  |
| base_key | text | 아니오 |  |
| layers | jsonb | 아니오 | '{}'::jsonb |
| asset_version | text | 아니오 | 'v1'::text |
| created_by | uuid | 예 |  |
| created_at | timestamp with time zone | 아니오 | now() |

- 외래키: `(created_by) → auth.users(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`
- 추가 인덱스: 없음
- CHECK 제약 3개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 8. `character_assignments`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| character_id | uuid | 아니오 |  |
| principal_type | text | 아니오 |  |
| principal_id | uuid | 아니오 |  |
| assigned_by | uuid | 아니오 |  |
| assigned_at | timestamp with time zone | 아니오 | now() |
| unassigned_at | timestamp with time zone | 예 |  |

- 외래키: `(assigned_by) → auth.users(id)`, `(character_id) → characters(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`
- 추가 인덱스: `UNIQUE INDEX character_assignments_active_idx (principal_type, principal_id) WHERE (unassigned_at IS NULL)`
- CHECK 제약 1개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 9. `agent_runs`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | uuid | 아니오 | gen_random_uuid() |
| agent_id | uuid | 아니오 |  |
| action | text | 아니오 |  |
| resource_type | text | 예 |  |
| resource_id | text | 예 |  |
| status | text | 아니오 | 'requested'::text |
| requested_by | uuid | 예 |  |
| approved_by | uuid | 예 |  |
| summary | text | 예 |  |
| created_at | timestamp with time zone | 아니오 | now() |
| started_at | timestamp with time zone | 예 |  |
| finished_at | timestamp with time zone | 예 |  |

- 외래키: `(agent_id) → agents(id)`, `(approved_by) → auth.users(id)`, `(requested_by) → auth.users(id)`
- PK·UNIQUE: `PRIMARY KEY (id)`
- 추가 인덱스: `INDEX agent_runs_agent_idx (agent_id, created_at DESC)`
- CHECK 제약 2개
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT, UPDATE

#### 10. `audit_logs`

| 컬럼 | 타입 | NULL | 기본값 |
|---|---|---|---|
| id | bigint | 아니오 | identity |
| occurred_at | timestamp with time zone | 아니오 | now() |
| actor_type | text | 아니오 |  |
| actor_id | uuid | 예 |  |
| action | text | 아니오 |  |
| resource_type | text | 예 |  |
| resource_id | text | 예 |  |
| floor_number | smallint | 예 |  |
| result | text | 아니오 |  |
| detail | jsonb | 아니오 | '{}'::jsonb |

- 외래키: 없음
- PK·UNIQUE: `PRIMARY KEY (id)`
- 추가 인덱스: `INDEX audit_logs_actor_idx (actor_type, actor_id, occurred_at DESC)`, `INDEX audit_logs_occurred_idx (occurred_at DESC)`
- CHECK 제약 4개, 트리거: `audit_logs_no_truncate`, `audit_logs_no_update_delete`
- RLS 켜짐·정책 0개. anon·authenticated 권한 없음. service_role: INSERT, SELECT

## 5. 트랜잭션 함수 (업무 + 감사 로그)

| 함수 | 한 트랜잭션에 묶인 단계 | 동시성·충돌 |
|---|---|---|
| `hq_create_office` | 사무실 추가 → 감사 로그 | office_key 중복은 409 |
| `hq_update_office` | 사무실 수정 → 감사 로그 | 없는 사무실은 409 |
| `hq_create_invitation` | 초대 추가 → 감사 로그 (응답에서 `token_hash` 제거) | |
| `hq_approve_invitation` | `pending_approval`일 때만 승인 → 감사 로그 | 상태가 바뀌었으면 409 |
| `hq_revoke_invitation` | 사용 전일 때만 취소 → 감사 로그 | 상태가 바뀌었으면 409 |
| `hq_accept_invitation` | 사용 횟수 차감(기대값 일치·만료 전·pending일 때만) → 프로필 생성 → 초대 행 기준으로 역할 배정 → 감사 로그 | 동시 수락은 하나만 성공, 나머지 409 |
| `hq_grant_role` | 역할 배정 → 감사 로그 | 오너는 트리거가 403 |
| `hq_revoke_role` | 회수 → 감사 로그 | 이미 회수됐으면 409, 오너는 403 |
| `hq_replace_character` | 새 캐릭터 → 기존 활성 배정 해제 → 새 배정 → (감사 로그) | 실패하면 기존 캐릭터 그대로 |

- 모든 함수는 `security invoker`(호출자 권한)이고 `search_path = ''`로 고정했다. `security definer`를 쓰지 않으므로 권한 상승 경로가 없다.
- 거부(denied) 감사 로그는 업무 변경이 없으므로 단독으로 기록한다. 기록에 실패하면 503으로 끝나며, 거부 결과는 바뀌지 않는다.

## 6. RLS·권한 검토

| 역할 | 새 테이블 | hq 함수 | 비고 |
|---|---|---|---|
| `anon` (공개 키) | 권한 없음 + RLS 정책 없음 → 조회·쓰기 모두 거부 | 실행 불가 | 실제 조회·쓰기·함수 호출 거부 확인 |
| `authenticated` (로그인 사용자 토큰) | 위와 같음 | 실행 불가 | 프론트엔드가 Supabase를 직접 불러도 접근 불가 |
| `service_role` (백엔드 전용) | 조회·추가·수정. `floors`는 조회만, `audit_logs`는 조회·추가만. 삭제·비우기 없음 | 9개 실행 가능 | BYPASSRLS라 RLS 대신 테이블 권한·트리거·CHECK가 방어선 |
| `postgres` (대시보드 SQL 편집기) | 소유자 | 소유자 | 오너 부트스트랩은 이 역할에서만 동작 |

- 기존 `mails` 테이블의 정책·권한은 그대로다 (적용 전후 카탈로그 비교로 확인).

## 7. 기존 DB 영향 분석

- 마이그레이션의 최상위 문장 52개는 모두 새 객체 생성, 새 테이블 시드(`floors` 5행, `offices` 3행), 새 객체 권한뿐이다. `drop`·`truncate`·`delete`·`update`, 기존 객체 `alter`는 없다.
- 함수 본문의 데이터 변경 14개는 모두 새 테이블 대상이다 (`delete`·`truncate` 없음).
- `auth` 스키마는 외래키로 참조만 한다.
- 로컬 검증에서 `mails`의 행·컬럼·제약·정책·권한·인덱스·RLS가 적용 전후, 롤백 후 모두 같았다.
- **운영상 영향 1가지**: `profiles`, `invitations`, `role_assignments` 등이 `auth.users`를 참조하므로, 가상 본사 데이터가 있는 계정은 대시보드에서 바로 삭제할 수 없다 (외래키 오류). 감사 추적을 위한 의도된 동작이다. 가상 본사 데이터가 없는 계정 삭제는 지금처럼 된다 (확인함).
- **이름 충돌 가능성**: `profiles`, `agents`, `audit_logs` 같은 일반적인 이름의 테이블이 운영 DB에 이미 있으면 마이그레이션 전체가 실패하고 롤백된다 (데이터 영향 없음). 운영 DB를 조회하지 않았으므로 적용 직전에 `hq-preflight.sql`로 확인해야 한다.

## 8. 최초 오너 등록 절차 검토

- 오너를 만드는 경로는 `hq-owner-bootstrap.sql` 하나뿐이다.
  - 회원가입·로그인·초대 수락: 오너 역할을 만들 수 없다 (초대 가능 역할에 owner 없음, DB CHECK도 동일).
  - 백엔드 API: 요청 스키마에 owner 없음 → 권한 판정에서 거부 → DB 트리거가 service_role의 오너 배정 생성·변경을 거부 (3중).
  - `ADMIN_EMAIL` 환경변수: 기존 메일 관리 기능에서만 쓰고, 가상 본사 코드는 읽지 않는다.
- 부트스트랩 조건 (하나라도 어긋나면 아무것도 바뀌지 않음, 로컬에서 모두 확인)
  1. SQL 편집기(`postgres`)에서 실행. service_role로 실행하면 거부.
  2. 사용자 UUID가 존재하고, 그 계정의 이메일이 입력한 이메일과 같음 (이메일만으로 고르지 않음).
  3. 이메일 인증 완료 (`email_confirmed_at`), 삭제·익명·정지 계정 아님.
  4. 활성 오너가 없음 (부분 UNIQUE 인덱스로도 1명 제한).
  5. 오너 배정과 함께 `owner.bootstrap` 감사 로그를 남긴다.
- 파일에는 자리표시자만 있고 실제 UUID·이메일은 저장하지 않는다.

## 9. 운영 DB 적용 시 수행할 작업 (승인 후)

1. Supabase 대시보드에서 백업 시점 확인 (또는 `mails` 등 기존 테이블 덤프).
2. `hq-preflight.sql` 실행 → 이름 충돌 0행, 역할 3개 존재, auth 컬럼 6개 존재, `mails` 행 수 기록.
3. 마이그레이션 적용 (Supabase MCP `apply_migration` 또는 CLI). 한 트랜잭션이라 실패하면 아무것도 남지 않는다.
4. 적용 확인: 테이블 10개·RLS, `get_advisors`(보안) 경고, anon 키로 `/rest/v1/profiles` 조회가 거부되는지, `mails` 행 수가 같은지.
5. 소유자가 백엔드 `.env`와 백엔드 배포 환경변수에 `SUPABASE_SERVICE_ROLE_KEY` 추가.
6. (별도 승인) 소유자가 SQL 편집기에서 `hq-owner-bootstrap.sql` 실행.
7. 로컬 백엔드로 `/hq/me`, `/hq/floors` 확인 후 프론트엔드 연결 작업.

## 10. 롤백 계획

- 적용 중 실패: 트랜잭션이 자동 롤백되어 조치가 필요 없다.
- 적용 후 문제 (실사용 전): `/hq` 라우터를 끄거나 이전 배포로 되돌린 뒤 `hq-rollback.sql` 실행 → 새 함수·테이블만 삭제. CLI로 적용했다면 `supabase_migrations.schema_migrations` 기록도 삭제. 로컬에서 롤백 후 `mails` 동일, public 객체 수가 적용 전과 같음, 재적용 가능을 확인했다.
- 실사용 후: 파일 상단의 `pg_dump` 명령으로 10개 테이블을 백업한 뒤 롤백한다. 감사 로그도 함께 지워지므로 백업 보관이 필요하다.
- 기존 기능(메일, 로그인 등)은 새 테이블에 의존하지 않으므로 롤백해도 영향이 없다.

## 11. 남은 위험·미해결 항목

- 운영 DB의 기존 테이블 이름 충돌 여부 미확인 (적용 직전 preflight로 확인 필요).
- PostgreSQL 버전·실행 역할 차이와 PostgREST 오류 코드 변환은 로컬에서 확인하지 못했다.
- 서비스 키가 예전 JWT 형식이면 `Authorization` 헤더에도 넣고, 새 `sb_secret_` 형식이면 `apikey`만 쓴다. 실제 키로 호출해 본 적은 없다.
- 프로필 `updated_at`은 자동 갱신 트리거가 없다 (프로필 수정 API가 아직 없음).
- `agents`·`agent_runs`는 4단계 전까지 쓰지 않는다. 에이전트 등록 API도 아직 없다.
- 프론트엔드는 아직 미리보기용 가짜 데이터로 동작한다.
