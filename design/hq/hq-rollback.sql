-- TIDEQUUS 가상 본사 마이그레이션 롤백 (수동 전용)
-- 대상: supabase/migrations/20261223000000_create_hq_tables.sql 이 만든 객체만.
-- 기존 테이블(public.mails 등)과 auth 스키마는 건드리지 않는다.
--
-- 주의
-- - 가상 본사 데이터(프로필·배정·초대·감사 로그)가 모두 사라진다. 실제 사용을 시작한 뒤라면 먼저 백업한다:
--   pg_dump --data-only -t 'public.profiles' -t 'public.floors' -t 'public.offices' -t 'public.agents'
--     -t 'public.invitations' -t 'public.role_assignments' -t 'public.characters'
--     -t 'public.character_assignments' -t 'public.agent_runs' -t 'public.audit_logs' > hq_backup.sql
-- - 롤백 전에 백엔드에서 /hq 라우터를 끄거나 이전 배포로 되돌린다 (테이블이 없으면 /hq API는 503을 돌려준다).
-- - Supabase CLI로 적용했다면 마지막 줄로 마이그레이션 기록도 지운다.

begin;

drop function if exists
  public.hq_create_office(jsonb, jsonb),
  public.hq_update_office(uuid, jsonb, jsonb),
  public.hq_create_invitation(jsonb, jsonb),
  public.hq_approve_invitation(uuid, uuid, jsonb),
  public.hq_revoke_invitation(uuid, uuid, jsonb),
  public.hq_accept_invitation(uuid, integer, uuid, text, jsonb),
  public.hq_grant_role(jsonb, jsonb),
  public.hq_revoke_role(uuid, uuid, jsonb),
  public.hq_replace_character(text, uuid, jsonb, uuid, jsonb),
  public.hq_write_audit(jsonb, text);

-- 참조하는 쪽부터 지운다. 트리거는 테이블과 함께 지워진다.
drop table if exists public.audit_logs;
drop table if exists public.agent_runs;
drop table if exists public.character_assignments;
drop table if exists public.characters;
drop table if exists public.role_assignments;
drop table if exists public.invitations;
drop table if exists public.agents;
drop table if exists public.offices;
drop table if exists public.floors;
drop table if exists public.profiles;

drop function if exists public.prevent_audit_log_change();
drop function if exists public.hq_guard_role_assignment();

-- delete from supabase_migrations.schema_migrations where version = '20261223000000';

commit;
