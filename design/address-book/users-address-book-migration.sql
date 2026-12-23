-- 주소록(public.users) Owner 전용 조회 권한
-- 상태: 검증 완료 초안 (운영 DB에 적용하지 않음). 승인 후 supabase/migrations/<타임스탬프>_users_address_book_read.sql 로 옮겨 적용한다.
--
-- 배경
-- - 주소록 API(GET /mails/users)는 백엔드가 관리자 확인(ADMIN_EMAIL)을 한 뒤, 로그인 사용자의 토큰으로
--   GET /rest/v1/users 를 호출한다. 현재 public.users 는 RLS가 켜져 있지만 정책이 없고 authenticated 에
--   SELECT 권한도 없어 DB가 403(42501)을 돌려준다.
--
-- 이 마이그레이션이 하는 일 (최소 권한)
-- 1) private 스키마: PostgREST 노출 스키마(public, graphql_public)에 없으므로 REST·RPC 로 호출할 수 없다.
--    스키마 USAGE 는 아무에게도 주지 않는다. 저장된 RLS 정책은 함수를 이름이 아닌 OID 로 참조해 실행 시점에는
--    함수 EXECUTE 만 확인한다(로컬 PG 17 검증). 그래서 authenticated 도 이 함수를 직접 호출할 수는 없다.
-- 2) 판정 함수 private.can_read_address_book(): 호출한 본인이 유효한 Owner 배정을 가진 활성 사용자인지 true/false 만
--    돌려준다. 백엔드 AuthzInteractor.is_owner(활성 프로필의 유효 배정 중 owner) 와 같은 규칙.
-- 3) authenticated 에 주소록 화면이 쓰는 7개 컬럼만 SELECT 허용 (컬럼 단위 GRANT). 나중에 추가되는 컬럼은 열리지 않는다.
-- 4) SELECT 정책 1개: 위 함수가 true 인 로그인 사용자(Owner)만 행을 볼 수 있다. 그 외 로그인 사용자는 0행.
--
-- 하지 않는 일
-- - 관리자(administrator) 배정자에게 주소록 권한을 주지 않는다.
-- - anon 에는 아무 권한도 주지 않는다.
-- - INSERT / UPDATE / DELETE 권한과 정책은 만들지 않는다 (주소록은 조회 전용).
-- - 백엔드 ADMIN_EMAIL 검증, public.mails 정책, 기존 GRANT(REFERENCES·TRIGGER·TRUNCATE 기본값)는 바꾸지 않는다.

begin;

-- 1) private 스키마 ---------------------------------------------------------------
-- 이미 있으면 실패해 트랜잭션 전체가 취소된다 (남의 객체와 섞이지 않도록 일부러 if not exists 를 쓰지 않음).
create schema private;
revoke all on schema private from public;

-- 2) Owner 판정 함수 ------------------------------------------------------------
-- role_assignments·profiles 는 RLS 정책이 없어 authenticated 가 직접 읽을 수 없다(가상 본사 설계: 백엔드 전용).
-- 그래서 정책 안에서 쓸 판정만 SECURITY DEFINER 함수로 연다. 함수는 호출한 본인(auth.uid())의 행만 보고
-- boolean 하나만 돌려주므로, 다른 사람의 배정·프로필은 드러나지 않는다.
create function private.can_read_address_book()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.role_assignments ra
      on ra.principal_type = 'user'
     and ra.principal_id = p.user_id
    where p.user_id = (select auth.uid())
      and p.status = 'active'                               -- 정지(suspended)·탈퇴(left) 계정 제외
      and ra.role_key = 'owner'                             -- Owner 만 (관리자 배정자 제외)
      and ra.revoked_at is null                             -- 회수된 배정 제외
      and ra.starts_at <= now()                             -- 시작 전 배정 제외
      and (ra.expires_at is null or ra.expires_at > now())  -- 만료된 배정 제외
  );
$$;

comment on function private.can_read_address_book() is
  '주소록(public.users) RLS 판정: 호출자 본인이 활성 Owner 인지. 백엔드 AuthzInteractor.is_owner 와 같은 규칙.';

-- 함수 실행 권한: 정책을 평가하는 authenticated 만. (새 함수에 기본으로 주어지는 PUBLIC EXECUTE 를 먼저 거둔다)
-- 이 EXECUTE 가 없으면 Owner 의 조회도 "permission denied for function" 으로 실패한다 (로컬 검증).
revoke all on function private.can_read_address_book() from public;
grant execute on function private.can_read_address_book() to authenticated;

-- 3) 컬럼 단위 SELECT 권한 ---------------------------------------------------------
-- 백엔드 mail_service.USER_COLUMNS 와 같은 7개 컬럼. 비밀번호·토큰 컬럼은 이 테이블에 없다.
grant select (id, name, email, team, role, last_login_at, created_at) on public.users to authenticated;

-- 4) Owner 전용 조회 정책 -----------------------------------------------------------
create policy "owner reads address book" on public.users
  for select
  to authenticated
  using ((select private.can_read_address_book()));

commit;
