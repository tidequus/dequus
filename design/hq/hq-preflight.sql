-- TIDEQUUS 가상 본사 적용 전 점검 (읽기 전용. 아무것도 바꾸지 않는다)
-- 운영 DB 적용 승인 후, 마이그레이션 직전에 SQL 편집기에서 실행한다.

-- 1. 이름이 겹치는 기존 객체 (결과가 0행이어야 한다. 1행 이상이면 적용을 멈추고 이름을 다시 정한다)
select n.nspname as schema_name, c.relname as object_name, c.relkind
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles', 'floors', 'offices', 'agents', 'invitations', 'role_assignments',
    'characters', 'character_assignments', 'agent_runs', 'audit_logs'
  )
union all
select n.nspname, p.proname, 'f'
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'hq\_%' or p.proname = 'prevent_audit_log_change');

-- 2. 필요한 확장·역할·auth 컬럼 (gen_random_uuid는 PostgreSQL 13+ 기본 제공)
select current_setting('server_version') as server_version;
select rolname, rolbypassrls from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
select column_name from information_schema.columns
where table_schema = 'auth' and table_name = 'users'
  and column_name in ('id', 'email', 'email_confirmed_at', 'banned_until', 'deleted_at', 'is_anonymous');

-- 3. 기존 테이블 행 수 기록 (적용 후 같은 쿼리로 변화가 없음을 확인)
select 'mails' as table_name, count(*) from public.mails;
