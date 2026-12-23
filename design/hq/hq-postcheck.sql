-- TIDEQUUS 가상 본사 마이그레이션 적용 후 검증 (읽기 전용. 아무것도 바꾸지 않는다)
-- 적용 직후 SQL 편집기 또는 MCP execute_sql로 블록별로 실행한다.
-- 예상 결과는 design/hq/phase4-apply-plan.md 6장 (로컬 PostgreSQL 실행 결과로 확인한 값).

-- [1] 새 테이블 10개, RLS 켜짐, 정책 0개
select c.relname as table_name, c.relrowsecurity as rls_enabled,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policy_count
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and c.relname in ('profiles', 'floors', 'offices', 'agents', 'invitations', 'role_assignments',
                    'characters', 'character_assignments', 'agent_runs', 'audit_logs')
order by 1;

-- [2] 새 테이블의 API 역할 권한 (service_role만 나와야 한다)
select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('profiles', 'floors', 'offices', 'agents', 'invitations', 'role_assignments',
                     'characters', 'character_assignments', 'agent_runs', 'audit_logs')
  and grantee in ('PUBLIC', 'anon', 'authenticated', 'service_role')
group by 1, 2
order by 1, 2;

-- [3] 함수 12개: security definer 없음, search_path 고정, 실행 권한
select p.proname, p.prosecdef as security_definer, array_to_string(p.proconfig, ',') as config,
       has_function_privilege('anon', p.oid, 'execute') as anon_exec,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_exec,
       has_function_privilege('service_role', p.oid, 'execute') as service_role_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and (p.proname like 'hq\_%' or p.proname = 'prevent_audit_log_change')
order by 1;

-- [4] 트리거 3개 (모두 활성 O)
select tgrelid::regclass as table_name, tgname, tgenabled
from pg_trigger
where not tgisinternal
  and tgrelid in ('public.role_assignments'::regclass, 'public.audit_logs'::regclass)
order by 1, 2;

-- [5] 시드와 빈 테이블
select 'floors' as table_name, count(*) as row_count from public.floors
union all select 'offices', count(*) from public.offices
union all select 'profiles', count(*) from public.profiles
union all select 'agents', count(*) from public.agents
union all select 'invitations', count(*) from public.invitations
union all select 'role_assignments', count(*) from public.role_assignments
union all select 'characters', count(*) from public.characters
union all select 'character_assignments', count(*) from public.character_assignments
union all select 'agent_runs', count(*) from public.agent_runs
union all select 'audit_logs', count(*) from public.audit_logs;

select office_key, floor_number, office_type, is_active from public.offices order by floor_number;

-- [6] 감사 로그 시퀀스 사용 권한 (anon·authenticated는 반드시 false. service_role은 기본 권한 설정에 따라 다르며 삽입에는 영향 없음)
select r as role_name, has_sequence_privilege(r, 'public.audit_logs_id_seq', 'USAGE') as can_use
from unnest(array['anon', 'authenticated', 'service_role']) as r;

-- [7] 기존 mails 무변경 (행 수는 사전 점검 값 6과 같아야 한다)
select 'mails' as table_name, count(*) from public.mails;
select policyname, cmd, roles::text from pg_policies where schemaname = 'public' and tablename = 'mails' order by 1;
select grantee, string_agg(privilege_type, ',' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'mails' and grantee in ('anon', 'authenticated')
group by 1 order by 1;

-- [8] 마이그레이션 기록 (MCP apply_migration 또는 CLI로 적용한 경우)
select version, name from supabase_migrations.schema_migrations order by version desc limit 3;
