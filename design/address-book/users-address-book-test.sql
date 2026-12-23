-- 주소록(public.users) Owner 전용 조회 권한 검증 SQL
-- 사용 시점: users-address-book-migration.sql 적용 "후". (적용 전에 돌리면 T1부터 42501 오류가 난다)
-- 모든 블록은 begin … rollback 이라 데이터와 권한을 바꾸지 않는다.
-- PostgREST 와 같은 조건을 흉내 내려고 request.jwt.claims 와 role 을 트랜잭션 안에서만 바꾼다.
-- 권한 오류가 나면 그 트랜잭션은 중단되므로 블록을 하나씩 따로 실행한다.
-- 결과에 이메일 등 개인정보가 나오지 않도록 개수만 본다.
-- 판정 함수는 private 스키마에 있고 authenticated 에 스키마 USAGE 가 없어 직접 호출할 수 없다. 그래서 RLS 결과(보이는 행 수)로 확인한다.
-- 관리자(administrator)·회수·만료 배정 사례는 운영에 해당 계정이 없어 로컬 격리 환경에서만 검증했다.

-- T0. 기준값 (postgres 권한) — 예상: users_total = 현재 행 수 (작성 시점 18)
select count(*) as users_total from public.users;

-- T1. Owner 로 조회 — 예상: visible_rows = T0 값
begin;
select set_config('request.jwt.claims',
  json_build_object('role', 'authenticated',
                    'sub', (select principal_id from public.role_assignments
                            where role_key = 'owner' and revoked_at is null limit 1))::text, true);
set local role authenticated;
select count(*) as visible_rows from public.users;
rollback;

-- T2. Owner 가 아닌 실제 로그인 계정 — 예상: visible_rows = 0
begin;
select set_config('request.jwt.claims',
  json_build_object('role', 'authenticated',
                    'sub', (select u.id from auth.users u
                            where not exists (select 1 from public.role_assignments ra
                                              where ra.principal_id = u.id
                                                and ra.role_key = 'owner'
                                                and ra.revoked_at is null)
                            limit 1))::text, true);
set local role authenticated;
select count(*) as visible_rows from public.users;
rollback;

-- T3. 존재하지 않는(위조) 사용자 ID — 예상: visible_rows = 0
begin;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', gen_random_uuid())::text, true);
set local role authenticated;
select count(*) as visible_rows from public.users;
rollback;

-- T4. 비로그인(anon) 조회 — 예상: ERROR 42501 permission denied for table users
begin;
set local role anon;
select count(*) from public.users;
rollback;

-- T5. anon·authenticated 의 판정 함수 직접 호출 — 예상: 둘 다 ERROR 42501 permission denied for schema private
begin;
set local role anon;
select private.can_read_address_book();
rollback;
begin;
set local role authenticated;
select private.can_read_address_book();
rollback;

-- T6. Owner 라도 추가는 불가 — 예상: ERROR 42501 permission denied for table users
begin;
select set_config('request.jwt.claims',
  json_build_object('role', 'authenticated',
                    'sub', (select principal_id from public.role_assignments
                            where role_key = 'owner' and revoked_at is null limit 1))::text, true);
set local role authenticated;
insert into public.users (id, name) values (-1, 'rls-test');
rollback;

-- T7. Owner 라도 수정은 불가 — 예상: ERROR 42501 permission denied for table users
begin;
select set_config('request.jwt.claims',
  json_build_object('role', 'authenticated',
                    'sub', (select principal_id from public.role_assignments
                            where role_key = 'owner' and revoked_at is null limit 1))::text, true);
set local role authenticated;
update public.users set name = name where false;
rollback;

-- T8. Owner 라도 삭제는 불가 — 예상: ERROR 42501 permission denied for table users
begin;
select set_config('request.jwt.claims',
  json_build_object('role', 'authenticated',
                    'sub', (select principal_id from public.role_assignments
                            where role_key = 'owner' and revoked_at is null limit 1))::text, true);
set local role authenticated;
delete from public.users where false;
rollback;

-- T9. 카탈로그 확인 (postgres 권한)
-- 예상:
--   policies            = [{"name":"owner reads address book","cmd":"SELECT","roles":["authenticated"]}] (그 외 정책 없음)
--   authenticated_cols  = created_at,email,id,last_login_at,name,role,team 의 SELECT 7개
--   anon_select_cols    = 0
--   table_level_select  = authenticated false, anon false (컬럼 단위로만 허용)
--   function            = owner postgres, security_definer true, search_path="", acl {postgres=X/postgres,authenticated=X/postgres}
--   private_schema      = owner postgres, acl {postgres=UC/postgres} (USAGE 는 아무에게도 주지 않음)
--   schema_usage        = anon false, authenticated false, service_role false
select json_build_object(
  'policies', (select json_agg(json_build_object('name', policyname, 'cmd', cmd, 'roles', roles))
               from pg_policies where schemaname = 'public' and tablename = 'users'),
  'authenticated_cols', (select string_agg(column_name, ',' order by column_name)
                         from information_schema.column_privileges
                         where table_schema = 'public' and table_name = 'users'
                           and grantee = 'authenticated' and privilege_type = 'SELECT'),
  'anon_select_cols', (select count(*) from information_schema.column_privileges
                       where table_schema = 'public' and table_name = 'users'
                         and grantee = 'anon' and privilege_type = 'SELECT'),
  'table_level_select', json_build_object(
      'authenticated', exists (select 1 from information_schema.role_table_grants
                               where table_schema = 'public' and table_name = 'users'
                                 and grantee = 'authenticated' and privilege_type = 'SELECT'),
      'anon', exists (select 1 from information_schema.role_table_grants
                      where table_schema = 'public' and table_name = 'users'
                        and grantee = 'anon' and privilege_type = 'SELECT')),
  'function', (select json_build_object('owner', pg_get_userbyid(proowner), 'security_definer', prosecdef,
                                        'config', proconfig, 'acl', proacl::text)
               from pg_proc where oid = 'private.can_read_address_book()'::regprocedure),
  'private_schema', (select json_build_object('owner', pg_get_userbyid(nspowner), 'acl', nspacl::text)
                     from pg_namespace where nspname = 'private'),
  'schema_usage', json_build_object(
      'anon', has_schema_privilege('anon', 'private', 'USAGE'),
      'authenticated', has_schema_privilege('authenticated', 'private', 'USAGE'),
      'service_role', has_schema_privilege('service_role', 'private', 'USAGE'))
) as catalog_check;

-- T10. 노출·앱 경로 확인 (적용 후)
--   PostgREST: Accept-Profile: private 요청 → 406 PGRST106 "Only the following schemas are exposed: public, graphql_public"
--   Owner 계정으로 /admin/mail/address-book → 회원 목록 표시 (T0 값과 같은 수)
--   로그아웃 상태 → 로그인 화면으로 이동, GET /mails/users → 401
--   Owner 가 아닌 계정 → 화면 "관리자 권한이 없습니다" (백엔드도 403)
