-- 주소록(public.users) Owner 전용 조회 권한
-- 2026-12-23 Supabase 프로젝트 dequus에 적용함 (마이그레이션 이름: users_address_book_read, 버전 20261223040526)
-- 원본·설명: design/address-book/users-address-book-migration.sql (begin/commit 두 줄만 뺀 동일 본문), 롤백: design/address-book/users-address-book-rollback.sql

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

