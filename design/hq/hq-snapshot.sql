-- 운영 기존 객체 상태 기록 (읽기 전용, SELECT 1건). 마이그레이션 적용 직전·직후에 실행해 결과를 비교한다.
-- 메일 내용과 정책 조건(관리자 이메일 포함)은 md5만 남기고 원문은 남기지 않는다.
-- 2026-12-23 적용 전 결과: design/hq/prod-snapshot-before-20261223.json
select jsonb_build_object(
  'captured_at', now(),
  'mails_row_count', (select count(*) from public.mails),
  'mails_rows_md5', (select md5(coalesce(string_agg(md5(m::text), '' order by m.id), '')) from public.mails m),
  'mails_max_id', (select max(id) from public.mails),
  'mails_columns', (select jsonb_agg(jsonb_build_object('name', column_name, 'type', data_type, 'nullable', is_nullable, 'default', column_default) order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'mails'),
  'mails_constraints', (select jsonb_agg(jsonb_build_object('name', conname, 'def', pg_get_constraintdef(oid)) order by conname) from pg_constraint where conrelid = 'public.mails'::regclass),
  'mails_indexes', (select jsonb_agg(jsonb_build_object('name', indexname, 'def', indexdef) order by indexname) from pg_indexes where schemaname = 'public' and tablename = 'mails'),
  'mails_rls', (select jsonb_build_object('enabled', relrowsecurity, 'forced', relforcerowsecurity) from pg_class where oid = 'public.mails'::regclass),
  'mails_policies', (select jsonb_agg(jsonb_build_object('name', policyname, 'cmd', cmd, 'roles', roles::text, 'permissive', permissive, 'qual_md5', md5(coalesce(qual, '')), 'with_check_md5', md5(coalesce(with_check, ''))) order by policyname) from pg_policies where schemaname = 'public' and tablename = 'mails'),
  'mails_grants', (select jsonb_agg(jsonb_build_object('grantee', grantee, 'privileges', p) order by grantee) from (select grantee, string_agg(privilege_type, ',' order by privilege_type) p from information_schema.role_table_grants where table_schema = 'public' and table_name = 'mails' group by grantee) g),
  'public_objects', (select jsonb_agg(jsonb_build_object('name', c.relname, 'kind', c.relkind) order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'),
  'public_functions', (select coalesce(jsonb_agg(p.proname order by p.proname), '[]'::jsonb) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'),
  'auth_users_count', (select count(*) from auth.users),
  'schema_migrations', (select jsonb_agg(jsonb_build_object('version', version, 'name', name) order by version) from supabase_migrations.schema_migrations),
  'postgres_role', (select jsonb_build_object('super', rolsuper, 'createrole', rolcreaterole, 'bypassrls', rolbypassrls) from pg_roles where rolname = 'postgres'),
  'public_schema_owner', (select pg_get_userbyid(nspowner) from pg_namespace where nspname = 'public'),
  'public_default_acl', (select jsonb_agg(jsonb_build_object('owner', pg_get_userbyid(defaclrole), 'objtype', defaclobjtype, 'acl', defaclacl::text) order by pg_get_userbyid(defaclrole), defaclobjtype) from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = 'public'),
  'extensions', (select jsonb_agg(extname || ' ' || extversion order by extname) from pg_extension),
  'event_triggers', (select coalesce(jsonb_agg(evtname order by evtname), '[]'::jsonb) from pg_event_trigger)
) as snapshot;
