# 주소록 접근 권한 (현재 제한 사항)

작성 2026-12-23. 대상: `GET /mails/users` → `public.users` (주소록 화면 `/admin/mail/address-book`).

## 현재 규칙 (1단계: Owner 전용)

주소록은 아래 세 단계를 **모두** 통과해야 보인다.

| 단계 | 위치 | 기준 |
|---|---|---|
| 화면 입구 | 프런트 `SessionGate require="admin"` | 서버 `/hq/me`의 `can_access_admin` (Owner 또는 관리자 배정) — 편의용, 보안 경계 아님 |
| API | 백엔드 `MailService.verify_admin` | 로그인 이메일 = `ADMIN_EMAIL` (메일 관리자 체계, 변경하지 않음) |
| DB | RLS 정책 `owner reads address book` | `private.can_read_address_book()`: 활성 프로필 + 유효한 `owner` 배정 (본사 권한 체계) |

- 운영에서 Owner 계정과 `ADMIN_EMAIL` 계정은 같은 계정이다 (2026-12-23 해시 비교로 확인). 그래서 실제로는 Owner 한 명만 본다.
- DB는 컬럼 7개(`id, name, email, team, role, last_login_at, created_at`)만 조회를 허용하고, 추가·수정·삭제는 막는다.
- 판정 함수는 PostgREST에 노출되지 않는 `private` 스키마에 있다. authenticated에는 함수 EXECUTE만 있고 스키마 USAGE는 없어서 직접 호출할 수 없다.

## 알려진 제한

1. **관리자 배정자는 주소록을 볼 수 없다.** `/admin/mail` 화면 입구는 열리지만, API는 403(ADMIN_EMAIL이 아님), DB는 0행이다.
2. **두 권한 체계가 겹쳐 있다.** API는 이메일(`ADMIN_EMAIL`), DB는 역할(`owner` 배정)을 본다. Owner가 바뀌거나 `ADMIN_EMAIL`이 바뀌어 두 계정이 달라지면 아무도 주소록을 볼 수 없다. 이렇게 막히는 쪽으로 실패하므로 권한이 새지는 않는다.
3. `public.mails` RLS는 이메일을 SQL에 하드코딩한 별도 기준이다 (이번 범위에서 변경하지 않음).
4. `public.users`의 이메일은 로그인 계정(`auth.users`)과 겹치지 않는 별도 회원 명부다.

## 나중에 "주소록 열람 권한"을 따로 만들 때

- 정할 것: 누가 볼 수 있는가(관리자 전체, 특정 사무실, 별도 권한), 어떤 컬럼을 볼 수 있는가, 감사 로그를 남길 것인가.
- 바꿔야 할 곳 (함께 바꾼다):
  - 백엔드 `MailService.list_users`의 권한 확인
  - 판정 함수 `private.can_read_address_book()`
  - 프런트 화면 입구 조건
  - 테스트 (`backend/spokes/hq/tests`, `design/address-book/users-address-book-test.sql`)
- 이메일 기준(`ADMIN_EMAIL`)에서 역할 기준으로 옮기려면 메일 관리 전체(`mails` RLS 포함)를 같이 설계해야 한다.
