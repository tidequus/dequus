# 가상 본사(/hq) 운영 마이그레이션 적용 계획

- 작성: 2026-12-23 (리허설 반영판)
- 상태: **운영 미적용.** 운영에서는 읽기 전용 점검만 했다. 오너 등록·서비스 키 설정은 하지 않았다.
- 검토 대상 버전 (이 해시와 다른 파일이면 다시 검토한다)
  - 파일: `supabase/migrations/20261223000000_create_hq_tables.sql`
  - 612줄, sha256 `91af0d43c843f4d2153c5658a6399a339dc696d4b29b4bf1edf0aadb8149be49`
- 관련 파일
  - 적용 후 검증: `design/hq/hq-postcheck.sql`
  - 기존 객체 상태 기록: `design/hq/hq-snapshot.sql`, 적용 전 결과 `design/hq/prod-snapshot-before-20261223.json`
  - 롤백: `design/hq/hq-rollback.sql`
  - 리허설 기록: `design/hq/phase4-rehearsal-log.txt`

## 1. 운영 읽기 전용 점검 결과 (2026-12-23 10:40 KST)

| 항목 | 결과 |
|---|---|
| 이름 충돌 (테이블 10, 함수 12) | 없음 |
| PostgreSQL | 17.12 |
| 역할 | anon·authenticated는 RLS 우회 불가, service_role은 우회(BYPASSRLS) |
| `auth.users` 필요한 열 6개 | 모두 있음 |
| `mails` | 6행, RLS 켜짐, 정책 3개, 권한·인덱스·제약 기록 |
| 실행 역할 `postgres` | 슈퍼유저 아님, CREATEROLE·BYPASSRLS, DB 소유자, `auth.users`에 REFERENCES 권한 있음 |
| 기본 시간 제한 | `lock_timeout` 0(무제한), `statement_timeout` 120초 |
| 마이그레이션 기록 | `create_mails`(20261218090402), `grant_mails_privileges`(20261218091152) |
| 저장소에 없는 기존 객체 | `public.users` 테이블(+시퀀스·기본키). 주소록 기능(`/rest/v1/users`)이 사용. 이번 마이그레이션은 참조하지 않는다 (사용자 참조 14곳 모두 `auth.users`로 스키마를 명시) |

## 2. 마이그레이션 파일 구성 (줄 번호)

| 줄 | 내용 |
|---|---|
| 1–16 | 머리말: 원칙, 트랜잭션 실행 방법, 잠금 대기 제한 이유 |
| 18 | `set lock_timeout = '10s'` |
| 21–279 | 테이블 8개(`profiles`~`agent_runs`), 인덱스, 시드, 오너 보호 함수·트리거 |
| 281–315 | `audit_logs`, 인덱스 2개, 수정·삭제·비우기 금지 함수·트리거 2개 |
| 317–550 | 트랜잭션 함수 10개 (감사 헬퍼 1 + 업무 9) |
| 552–610 | RLS 켜기, 권한 회수·부여, 시퀀스 권한 회수, 함수 실행 권한 |
| 612 | `reset lock_timeout` |

### 보완 전후 변경점 (사전 검증판 대비)

| # | 변경 | 이유 |
|---|---|---|
| 1 | `revoke all on sequence public.audit_logs_id_seq from public, anon, authenticated;` 추가 | 기본 권한 설정이 예전 방식인 환경에서 anon·authenticated가 감사 로그 시퀀스를 쓸 수 있게 되는 것을 막는다 (3장) |
| 2 | 맨 앞 `set lock_timeout = '10s'`, 맨 끝 `reset lock_timeout` 추가 | 잠금 대기 중 로그인이 막히는 시간을 최대 120초에서 10초로 줄인다 (3장) |
| 3 | 1번의 주석 수정 (리허설 후) | "service_role은 유지"는 사실과 달랐다. 운영 기본 권한에서는 service_role도 시퀀스 권한이 없으며, identity 열 삽입은 시퀀스 권한을 검사하지 않으므로 필요도 없다 (리허설에서 service_role 삽입 성공 확인) |

## 3. 보완 SQL 2건이 해결한 위험 (리허설 측정값)

### 보완 1: 감사 로그 시퀀스 권한 회수
- 위험: 테이블은 막혀 있어도 시퀀스에 anon·authenticated 권한이 남으면 공개 키로 `nextval`을 호출해 감사 로그 ID를 소모할 수 있다. 데이터 유출은 없지만 ID 공백으로 감사 로그 연속성 판단이 어려워진다. 낮은 위험이다.
- 리허설 결과 (`audit_logs_id_seq` 권한)

| 기본 권한 설정 | 보완 전 | 보완 후 |
|---|---|---|
| 운영과 같은 설정 | 소유자만 (anon 권한 없음) | 소유자만 |
| 예전 Supabase 기본값 (로컬 CLI·새 프로젝트 복원 등) | anon·authenticated·service_role 모두 사용 가능 | anon·authenticated 회수됨 |

- 결론: **현재 운영에서는 실제로 회수할 권한이 없다** (방어용 문장). 다른 기본 권한 환경에 적용하거나 프로젝트를 복원해 다시 적용할 때 의미가 있다.
- 참고: 운영의 실제 위험은 테이블 쪽이었다. 운영 기본 권한은 postgres가 만드는 새 테이블마다 anon·authenticated·service_role에 TRUNCATE·REFERENCES·TRIGGER·MAINTAIN을 준다. 이 마이그레이션의 `revoke all on 테이블` 문장이 이를 회수한다 (리허설: authenticated의 비우기 거부 확인). 기존 `mails`에는 이 권한이 그대로 있다 (이번 범위 밖, 변경하지 않음).

### 보완 2: 잠금 대기 제한 10초
- 위험: 외래키(`→ auth.users`)를 만들 때 `auth.users`에 SHARE ROW EXCLUSIVE 잠금이 필요하다. 다른 긴 트랜잭션이 `auth.users`를 쓰고 있으면 마이그레이션이 기다리고, 그 뒤에 오는 로그인·가입(`auth.users` 갱신)도 줄을 서서 막힌다.
- 리허설 결과 (긴 트랜잭션이 `auth.users` 한 행을 갱신 중일 때)

| | 마이그레이션 결과 | 뒤따른 로그인 갱신 대기 |
|---|---|---|
| 보완 전 (운영 기본 120초를 30초로 줄여 재현) | 30.1초 후 statement timeout, 전체 롤백 | 29.1초 |
| 보완 후 (`lock_timeout` 10초) | 10.2초 후 lock timeout, 전체 롤백 | 9.2초 |

- 결론: 보완 전 운영에서는 최악의 경우 **로그인·가입이 최대 약 120초** 막힌다. 보완 후 최대 약 10초로 줄고, 실패해도 아무것도 남지 않는다 (리허설에서 실패 후 public 객체 수 그대로 확인). 성공한 경우 `reset`으로 세션 설정이 원래대로 돌아간다.

## 4. 객체별 목적과 권한

### 테이블 10개 (모두 RLS 켜짐, 정책 0개, anon·authenticated 권한 없음)

| 테이블 | 목적 | service_role 권한 |
|---|---|---|
| `profiles` | 사람 프로필 (auth.users 1:1, 이메일은 저장하지 않음) | 조회·추가·수정 |
| `floors` | 1~5층 고정 목록 | 조회만 |
| `offices` | 층별 사무실 (삭제 대신 비활성화) | 조회·추가·수정 |
| `agents` | AI 에이전트 주체 (4단계부터 사용) | 조회·추가·수정 |
| `invitations` | 초대 (토큰은 sha256 해시만) | 조회·추가·수정 |
| `role_assignments` | 역할·범위 배정 (회수만 가능) | 조회·추가·수정 (오너는 트리거가 차단) |
| `characters` | 캐릭터 정의 (공식/단순화) | 조회·추가·수정 |
| `character_assignments` | 주체별 활성 캐릭터 1개 | 조회·추가·수정 |
| `agent_runs` | 에이전트 실행 기록 (4단계) | 조회·추가·수정 |
| `audit_logs` | 감사 로그 (추가만) | 조회·추가 |

- 어떤 역할에도 삭제(DELETE)·비우기(TRUNCATE) 권한을 주지 않는다.

### 함수 12개 (모두 `security invoker`, `search_path = ''`)

| 함수 | 목적 | 실행 가능 역할 |
|---|---|---|
| `hq_guard_role_assignment`, `prevent_audit_log_change` | 트리거 함수 | 없음 (트리거로만 동작) |
| `hq_write_audit` | 업무 함수 안에서 감사 로그 기록 | service_role |
| `hq_create_office`, `hq_update_office` | 사무실 생성·수정 + 감사 | service_role |
| `hq_create_invitation`, `hq_approve_invitation`, `hq_revoke_invitation` | 초대 생성·승인·취소 + 감사 | service_role |
| `hq_accept_invitation` | 초대 수락 (사용 횟수·프로필·배정·감사를 한 번에) | service_role |
| `hq_grant_role`, `hq_revoke_role` | 역할 부여·회수 + 감사 | service_role |
| `hq_replace_character` | 캐릭터 교체 + 감사 | service_role |

### 트리거 3개
- `role_assignments_guard`: API 역할의 오너 배정 차단, 회수 외 변경 금지
- `audit_logs_no_update_delete`: 감사 로그 수정·삭제 금지 (postgres 포함)
- `audit_logs_no_truncate`: 감사 로그 비우기 금지 (postgres 포함)

## 5. 백업과 복구 방법 (실제 복구는 하지 않는다)

- 조직 플랜은 **Free**다. Supabase 문서에 따르면 자동 일일 백업은 Pro 이상에서만 제공되고, Free 플랜은 `supabase db dump`로 직접 내보내기를 권한다.
- 소유자가 확인할 것
  1. 대시보드 > Database > Backups에 백업이 있는지 (Free면 없을 것으로 예상).
  2. 적용 직전 수동 백업 (소유자 PC에서 실행. DB 비밀번호는 Claude에게 보내지 않는다)
     ```bash
     # Database > Connect에서 연결 문자열(세션 풀러)을 복사해 DB_URL로 쓴다
     npx supabase db dump --db-url "$DB_URL" -f backup_schema_20261223.sql
     npx supabase db dump --db-url "$DB_URL" --data-only -f backup_data_20261223.sql
     npx supabase db dump --db-url "$DB_URL" --role-only -f backup_roles_20261223.sql
     ```
     - 백업에는 `mails`, `public.users`(주소록), `auth` 데이터가 들어 있다. 저장소 폴더 밖에 보관하고 Git에 넣지 않는다.
  3. 백업 확인 (복구가 아님): 파일 3개가 비어 있지 않은지, `backup_data`에 `mails` 6행과 `public.users` 데이터가 있는지 확인한다. 필요하면 별도 테스트 DB에 복원해 본다.
- 이 마이그레이션은 기존 데이터를 바꾸지 않는다. 그래서 실제 복구 수단은 대부분 롤백 스크립트(8장)이고, 백업은 예상하지 못한 사고에 대비하는 용도다.

## 6. 단일 트랜잭션 실행 방법과 실패 시 동작

### 권장: Supabase MCP `apply_migration`
- 이름은 `create_hq_tables`, 내용은 파일 전체(612줄, 위 해시와 일치)를 그대로 넘긴다. 기존 `create_mails`도 같은 방식으로 적용했다.
- 파일에 트랜잭션 제어문이 없으므로 한 요청이 한 트랜잭션으로 실행된다. 중간 오류가 나면 전체가 취소된다 (리허설: 잠금 시간 초과 2회, 재적용 충돌 1회 모두 아무것도 남지 않음).
- 기록 버전은 도구가 적용 시각으로 정한다 (예: `create_mails` 파일 20261218000000 → 기록 20261218090402). 파일명의 20261223000000과 다르다.
- 도구 내부의 트랜잭션 처리는 문서에 명시되어 있지 않다. 그래서 적용 직후 [1] 결과가 10행(성공) 또는 0행(실패)인지로 원자성을 확인한다. 1~9행이면 부분 적용이므로 즉시 롤백한다.

### 대안: 대시보드 SQL 편집기
- `begin;` → 파일 전체 → `commit;` 순서로 실행한다. 오류가 나면 `rollback;`을 실행한다. 이 경로는 `schema_migrations`에 기록이 남지 않는다.

### 실패 원인별 결과
| 원인 | 결과 |
|---|---|
| 이름 충돌 | `already exists` 오류, 전체 롤백 (리허설 확인) |
| `auth.users` 잠금 10초 초과 | `lock timeout` 오류, 전체 롤백 (리허설 확인). 한산한 시간에 다시 시도 |
| 권한 부족 | 예상하지 않는다 (리허설에서 운영과 같은 비슈퍼유저 postgres로 성공) |

## 7. 적용 후 검증 SQL과 예상 결과

먼저 `hq-snapshot.sql`을 적용 직전에 한 번 더 실행해 적용 전 결과와 같은지 본다. 적용 후에는 `hq-postcheck.sql`을 실행하고 `hq-snapshot.sql`을 다시 실행해 비교한다. 아래 예상값은 리허설(PostgreSQL 17.12, 운영과 같은 역할·기본 권한)에서 실제로 나온 결과다.

| 블록 | 예상 결과 |
|---|---|
| [1] 테이블·RLS | 10행. 모두 `rls_enabled = t`, `policy_count = 0` |
| [2] API 역할 권한 | 10행, 모두 `service_role`. `floors = SELECT`, `audit_logs = INSERT,SELECT`, 나머지 8개 `INSERT,SELECT,UPDATE`. anon·authenticated·PUBLIC 행 없음 |
| [3] 함수 | 12행. 모두 `security_definer = f`, `search_path=""`. anon·authenticated 실행 모두 f. service_role은 트리거 함수 2개만 f, 나머지 10개 t |
| [4] 트리거 | 3행, 모두 `tgenabled = O` |
| [5] 행 수 | floors 5, offices 3 (`welcome_lounge` 1층, `management_hall` 4층, `owner_room` 5층, 모두 활성), 나머지 8개 0 |
| [6] 시퀀스 | anon f, authenticated f, **service_role f** (운영 기본 권한 기준. 삽입에는 영향 없음) |
| [7] mails | 6행. 정책 3개, anon=`INSERT,REFERENCES,TRIGGER,TRUNCATE`, authenticated=`INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE` (적용 전과 같음) |
| [8] 기록 | 최신 행 이름 `create_hq_tables` |
| `hq-snapshot.sql` 비교 | `mails_*` 10개 항목과 `auth_users_count`는 적용 전과 같음. `public_objects`는 기존 7개가 그대로 있고 새 객체 35개 추가, `public_functions` 0 → 12, `schema_migrations`에 1행 추가 |

SQL 밖에서 확인할 것 (별도 승인 범위): 공개 키로 `GET /rest/v1/profiles`와 `POST /rest/v1/rpc/hq_create_office`가 거부되는지, Security Advisor에 `rls_enabled_no_policy`(정보 수준) 외에 새 경고가 없는지.

## 8. 롤백·복구 절차 (상황별)

| 상황 | 판단 기준 | 조치 | 데이터 영향 |
|---|---|---|---|
| A. 적용 중 실패 | 도구 오류, [1] 0행 | 조치 불필요 (자동 롤백). 원인 확인 후 다시 승인받는다 | 없음 |
| B. 부분 적용 (예상하지 않음) | [1] 1~9행 | 즉시 `hq-rollback.sql` 실행 → [1] 0행 확인 → 기록 행 삭제 | 없음 |
| C. 성공했으나 검증 결과가 다름 (실사용 전) | [2]~[7] 불일치 | `/hq`는 서비스 키가 없어 아직 동작하지 않으므로 사용자 영향 없음. 롤백 후 원인 수정 | 없음 |
| D. 실사용 후 문제 | 운영 중 오류 | `/hq`를 끄거나 이전 배포로 되돌린다 → 수정 마이그레이션으로 고치는 것을 우선한다 → 불가피하면 10개 테이블을 백업한 뒤 롤백 | 가상 본사 데이터만 |
| E. 기존 데이터 이상 (예상하지 않음) | 스냅샷 비교 불일치 | 작업 중지 후 보고. 수동 백업에서 해당 테이블만 복원 (프로젝트 전체 복원은 마지막 수단) | 백업 이후 변경분 손실 가능 |

- 리허설에서 롤백 후 스냅샷이 적용 전과 **완전히 같았고**, 재적용과 재검증도 성공했다.
- 롤백 후에는 `supabase_migrations.schema_migrations`의 `create_hq_tables` 행도 지운다 (버전은 [8]로 확인).

## 9. 운영 적용 시 예상되는 중단과 서비스 영향

- 다운타임 없음. 리허설 적용 시간은 0.28초다.
- 트랜잭션이 끝날 때까지(1초 미만 예상) `auth.users`에 SHARE ROW EXCLUSIVE 잠금이 유지된다. 그동안 로그인·가입처럼 `auth.users`를 갱신하는 요청이 잠깐 기다린다. 조회는 영향 없음. 긴 트랜잭션이 있으면 최대 10초 기다린 뒤 실패·롤백된다.
- `mails`, `public.users`에는 잠금도 변경도 없다. 메일·주소록 기능은 영향 없음.
- PostgREST가 스키마 변경을 감지해(`pgrst_ddl_watch`) 스키마 캐시를 다시 읽는다. 기존 API는 계속 동작한다.
- `/hq` 백엔드는 서비스 키를 설정하기 전까지 503을 유지한다. 적용만으로 새 기능이 켜지지는 않는다.
- 권장 시간: 사용자가 적은 시간.

## 10. 리허설 환경과 운영 환경의 차이

| 항목 | 리허설 | 운영 | 영향 |
|---|---|---|---|
| PostgreSQL | 17.12 (Windows, conda-forge) | 17.12.0.002 (Linux, Supabase) | 같은 메이저·마이너 버전. 사용 기능은 표준 SQL·plpgsql뿐 |
| 실행 역할 | postgres (비슈퍼유저, CREATEROLE·BYPASSRLS, DB 소유자) | 같음 | 권한 문제 재현됨 |
| 기본 권한 (`pg_default_acl`) | 운영 값과 같게 구성 | — | `mails` 권한·정책·열·제약·인덱스가 운영 기록과 같게 재현됨 |
| `auth.users` | 필요한 열만 있는 간소화 테이블, 소유자 supabase_auth_admin | 전체 Auth 테이블 | 외래키·잠금 동작은 같고, 열 개수는 영향 없음 |
| API 계층 | PostgREST·GoTrue·pg_graphql·이벤트 트리거 없음 | 있음 | HTTP 수준 거부(401/403)와 스키마 캐시 재로딩은 확인하지 못함. DB 권한 수준만 확인 |
| 적용 경로 | `psql --single-transaction` | MCP `apply_migration` | 도구 내부 처리는 확인 불가 → 적용 직후 [1]로 확인 |
| 데이터 | 가짜 메일 6행, 가짜 계정 3개 | 실제 메일 6행, 계정 3개, `public.users` | `public.users` 없음 (마이그레이션이 참조하지 않음) |
| 확장 | plpgsql 등 기본만 | pgcrypto, supabase_vault 등 | `gen_random_uuid()`는 PostgreSQL 13+ 기본 함수라 영향 없음 |
| statement_timeout | 접속 옵션으로 120초 재현 | 120초 | 같음 |

## 11. 실행 절차 (최종)

| 단계 | 담당 | 내용 | 상태 |
|---|---|---|---|
| 1 | Claude | 운영 사전 점검 + 기존 상태 기록 (읽기 전용) | 완료 (2026-12-23 10:40 KST) |
| 2 | Claude | 별도 테스트 환경 리허설 (적용·검증·롤백·재적용) | 완료, 전 항목 통과 |
| 3 | 소유자 | 최종 SQL(해시) 검토, 수동 백업 3개 생성·확인 | 대기 |
| 4 | 소유자 | 운영 적용 승인 | 대기 |
| 5 | Claude | 적용 직전 `hq-preflight.sql` + `hq-snapshot.sql` 재실행 → 10:40 기록과 비교 (다르면 중단·보고) | 승인 후 |
| 6 | Claude | 파일 해시 확인 → `apply_migration`(`create_hq_tables`) 실행 | 승인 후 |
| 7 | Claude | `hq-postcheck.sql`, `hq-snapshot.sql` 실행 → 7장과 비교 → 보고 | 승인 후 |
| 8 | Claude | 문제가 있으면 8장 절차. 정상이면 다음 승인(서비스 키, 오너 등록)을 기다린다 | 승인 후 |
