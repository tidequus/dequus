-- 주소록(public.users) Owner 전용 조회 권한 롤백 (수동 전용)
-- 대상: users-address-book-migration.sql 이 만든 정책·컬럼 권한·함수·private 스키마만 되돌린다.
-- public.users 의 데이터, RLS 활성화 상태, 기존 GRANT(REFERENCES·TRIGGER·TRUNCATE)는 건드리지 않는다.
-- 롤백하면 주소록 화면은 다시 "주소록을 불러오지 못했습니다. (HTTP 403)" 상태가 된다 (적용 전과 같음).
-- Supabase CLI로 적용했다면 supabase_migrations.schema_migrations 의 해당 기록도 지운다.

begin;

drop policy if exists "owner reads address book" on public.users;

revoke select (id, name, email, team, role, last_login_at, created_at) on public.users from authenticated;

-- 정책을 먼저 지운 뒤에 함수를 지운다 (정책이 함수를 참조한다)
drop function if exists private.can_read_address_book();

-- private 스키마에 다른 객체가 생겼다면 restrict 때문에 실패하고 롤백 전체가 취소된다 (남의 객체를 지우지 않음)
drop schema if exists private restrict;

commit;
