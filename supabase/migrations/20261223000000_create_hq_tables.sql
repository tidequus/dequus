-- TIDEQUUS 가상 본사(/hq) 테이블·권한·트랜잭션 함수
-- 작성: 2026-12-23. 상태: 미적용 (운영 DB 적용은 소유자의 별도 승인 후).
-- 설계 근거: design/hq/phase1-design.md, 검토 결과: design/hq/phase3-migration-review.md
--
-- 원칙
-- - 기존 테이블(public.mails 등)은 읽지도 바꾸지도 않는다. 새 객체만 만든다 (drop·alter 기존 객체 없음).
-- - 이름이 겹치는 테이블이 이미 있으면 create table이 실패하고 전체가 롤백된다 (if not exists를 쓰지 않는다).
-- - 백엔드만 service_role로 접근한다 (결정 D1). anon·authenticated는 테이블·함수 권한이 없다.
-- - 업무 변경과 감사 로그는 hq_* 함수 하나(= 트랜잭션 하나) 안에서 함께 저장되거나 함께 취소된다.
-- - 오너 역할은 API 경로(service_role)로는 만들 수도, 회수할 수도 없다. 최초 오너는 수동 절차로만 등록한다
--   (design/hq/hq-owner-bootstrap.sql).
-- - 트랜잭션: Supabase CLI·MCP는 마이그레이션 파일을 한 트랜잭션으로 실행한다. SQL 편집기에서 직접 실행할 때만
--   begin; ... commit;으로 감싼다.
-- - auth.users를 참조하는 외래키를 만들 때 auth.users에 짧은 쓰기 잠금이 걸린다. 다른 긴 트랜잭션 때문에
--   잠금을 오래 기다리며 로그인을 막지 않도록 10초 넘게 기다리면 실패(전체 롤백)하게 한다.
--   SET은 트랜잭션을 따르므로 실패하면 함께 취소되고, 성공하면 마지막 줄에서 원래 값으로 돌린다.

set lock_timeout = '10s';

-- ===========================================================================
-- 1. 사람 프로필 (auth.users 1:1). 이메일은 auth.users에만 있다.
-- ===========================================================================
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 40),
  job_title text check (char_length(job_title) <= 40),
  public_bio text check (char_length(public_bio) <= 300),
  status text not null default 'active' check (status in ('active', 'suspended', 'left')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ===========================================================================
-- 2. 층 (5개 고정)
-- ===========================================================================
create table public.floors (
  floor_number smallint primary key check (floor_number between 1 and 5),
  floor_key text not null unique,
  name text not null
);

insert into public.floors (floor_number, floor_key, name) values
  (1, 'lounge', '웰컴 라운지'),
  (2, 'education', '교육 및 협업'),
  (3, 'department', '부서 및 프로젝트'),
  (4, 'management', '경영 및 관리자'),
  (5, 'owner', '오너 프라이빗룸');

-- ===========================================================================
-- 3. 사무실 (삭제하지 않고 is_active = false로 비활성화)
-- ===========================================================================
create table public.offices (
  id uuid primary key default gen_random_uuid(),
  floor_number smallint not null references public.floors (floor_number),
  office_key text not null unique check (office_key ~ '^[a-z0-9_]{2,50}$'),
  name text not null check (char_length(name) between 1 and 40),
  office_type text not null check (office_type in (
    'lounge', 'lecture_room', 'project_room', 'collaboration_room', 'archive',
    'department', 'project', 'management', 'owner_room'
  )),
  capacity integer check (capacity > 0),
  guest_capacity integer check (guest_capacity >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (guest_capacity is null or capacity is null or guest_capacity <= capacity),
  check (
    (office_type = 'lounge' and floor_number = 1)
    or (office_type in ('lecture_room', 'project_room', 'collaboration_room', 'archive') and floor_number = 2)
    or (office_type in ('department', 'project') and floor_number = 3)
    or (office_type = 'management' and floor_number = 4)
    or (office_type = 'owner_room' and floor_number = 5)
  )
);

create index offices_floor_idx on public.offices (floor_number, sort_order) where is_active;

insert into public.offices (floor_number, office_key, name, office_type, capacity, guest_capacity) values
  (1, 'welcome_lounge', '웰컴 라운지', 'lounge', 60, 30),
  (4, 'management_hall', '경영 관리실', 'management', null, null),
  (5, 'owner_room', '오너 프라이빗룸', 'owner_room', null, null);

-- ===========================================================================
-- 4. AI 에이전트 (사람과 별개인 권한 주체)
-- ===========================================================================
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  agent_code text not null unique check (agent_code ~ '^[a-z0-9_]{2,50}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  description text check (char_length(description) <= 300),
  status text not null default 'active' check (status in ('active', 'paused', 'retired')),
  approval_policy text not null default 'owner_approval_required'
    check (approval_policy in ('owner_approval_required', 'scope_auto')),
  credential_hash text unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ===========================================================================
-- 5. 초대 (토큰 원문은 저장하지 않고 sha256 해시만)
-- ===========================================================================
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+$'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  role_key text not null check (role_key in (
    'department_manager', 'team_leader', 'team_member', 'education_member', 'external_guest'
  )),
  scope_type text not null check (scope_type in ('floor', 'office')),
  scope_floor smallint references public.floors (floor_number),
  scope_office_id uuid references public.offices (id),
  access_starts_at timestamptz not null default now(),
  access_expires_at timestamptz,
  link_expires_at timestamptz not null,
  max_uses integer not null default 1 check (max_uses between 1 and 100),
  use_count integer not null default 0 check (use_count >= 0),
  status text not null default 'pending'
    check (status in ('pending_approval', 'pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid not null references auth.users (id),
  approved_by uuid references auth.users (id),
  revoked_by uuid references auth.users (id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (use_count <= max_uses),
  check (access_expires_at is null or access_expires_at > access_starts_at),
  check (
    (scope_type = 'floor' and scope_floor is not null and scope_office_id is null)
    or (scope_type = 'office' and scope_office_id is not null and scope_floor is null)
  ),
  -- 초대로는 5F 범위를 만들 수 없다. 층 범위 초대는 교육 참여자의 2F만 허용한다.
  check (scope_floor is null or scope_floor <> 5),
  check (scope_type <> 'floor' or (role_key = 'education_member' and scope_floor = 2)),
  check ((status = 'revoked') = (revoked_at is not null and revoked_by is not null))
);

create index invitations_created_idx on public.invitations (created_at desc);

-- ===========================================================================
-- 6. 역할 배정
-- ===========================================================================
create table public.role_assignments (
  id uuid primary key default gen_random_uuid(),
  principal_type text not null check (principal_type in ('user', 'agent')),
  principal_id uuid not null,
  role_key text not null check (role_key in (
    'owner', 'administrator', 'department_manager', 'team_leader',
    'team_member', 'education_member', 'external_guest', 'ai_agent'
  )),
  scope_type text not null check (scope_type in ('global', 'floor', 'office')),
  scope_floor smallint references public.floors (floor_number),
  scope_office_id uuid references public.offices (id),
  allowed_actions text[],
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id),
  granted_by_type text not null check (granted_by_type in ('user', 'system')),
  granted_by uuid references auth.users (id),
  invitation_id uuid references public.invitations (id),
  created_at timestamptz not null default now(),
  check (
    (scope_type = 'global' and scope_floor is null and scope_office_id is null)
    or (scope_type = 'floor' and scope_floor is not null and scope_office_id is null)
    or (scope_type = 'office' and scope_office_id is not null and scope_floor is null)
  ),
  check (expires_at is null or expires_at > starts_at),
  check ((revoked_at is null) = (revoked_by is null)),
  check ((granted_by_type = 'system') = (granted_by is null)),
  check ((role_key = 'ai_agent') = (principal_type = 'agent')),
  check (
    (principal_type = 'agent' and allowed_actions is not null and cardinality(allowed_actions) > 0
      and allowed_actions <@ array['enter', 'view', 'create', 'update', 'delete', 'download']::text[])
    or (principal_type = 'user' and allowed_actions is null)
  ),
  check (role_key <> 'owner' or scope_type = 'global'),
  check (role_key <> 'administrator' or scope_type = 'global' or (scope_type = 'floor' and scope_floor between 1 and 4)),
  check (scope_type <> 'global' or role_key in ('owner', 'administrator')),
  -- 층 범위는 관리자(1~4F)·교육 참여자(2F)·AI 에이전트만. 5F 층 범위는 AI 에이전트만 (사람은 오너만 5F).
  check (scope_type <> 'floor' or role_key in ('administrator', 'education_member', 'ai_agent')),
  check (role_key <> 'education_member' or scope_type <> 'floor' or scope_floor = 2),
  check (scope_floor is distinct from 5 or role_key = 'ai_agent')
);

create index role_assignments_principal_idx
  on public.role_assignments (principal_type, principal_id)
  where revoked_at is null;
create index role_assignments_office_idx
  on public.role_assignments (scope_office_id)
  where revoked_at is null;
-- 활성 오너는 1명 (결정 D4)
create unique index role_assignments_single_owner_idx
  on public.role_assignments (role_key)
  where role_key = 'owner' and revoked_at is null;

-- 배정은 회수(revoked_at·revoked_by)만 바꿀 수 있다. 오너 배정은 API 역할로 만들거나 바꿀 수 없다.
create function public.hq_guard_role_assignment() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated', 'service_role')
     and (new.role_key = 'owner' or (tg_op = 'UPDATE' and old.role_key = 'owner')) then
    raise exception '오너 배정은 API로 만들거나 바꿀 수 없습니다.' using errcode = 'PT403';
  end if;
  if tg_op = 'UPDATE' and (
    old.principal_type, old.principal_id, old.role_key, old.scope_type, old.scope_floor, old.scope_office_id,
    old.allowed_actions, old.starts_at, old.expires_at, old.granted_by_type, old.granted_by, old.invitation_id, old.created_at
  ) is distinct from (
    new.principal_type, new.principal_id, new.role_key, new.scope_type, new.scope_floor, new.scope_office_id,
    new.allowed_actions, new.starts_at, new.expires_at, new.granted_by_type, new.granted_by, new.invitation_id, new.created_at
  ) then
    raise exception '역할 배정은 회수만 할 수 있습니다. 새로 부여해 주세요.' using errcode = 'PT409';
  end if;
  if tg_op = 'UPDATE' and old.revoked_at is not null then
    raise exception '이미 회수된 배정입니다.' using errcode = 'PT409';
  end if;
  return new;
end;
$$;

create trigger role_assignments_guard
  before insert or update on public.role_assignments
  for each row execute function public.hq_guard_role_assignment();

-- ===========================================================================
-- 7. 캐릭터 (official = 용이·마리, simplified = 단순화 용·말)
-- ===========================================================================
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  line text not null check (line in ('official', 'simplified')),
  base_key text not null,
  layers jsonb not null default '{}'::jsonb check (jsonb_typeof(layers) = 'object'),
  asset_version text not null default 'v1',
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  check (
    (line = 'official' and base_key in ('yongi', 'mari') and layers = '{}'::jsonb)
    or (line = 'simplified' and base_key in ('dragon', 'horse'))
  )
);

create table public.character_assignments (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id),
  principal_type text not null check (principal_type in ('user', 'agent')),
  principal_id uuid not null,
  assigned_by uuid not null references auth.users (id),
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz
);

create unique index character_assignments_active_idx
  on public.character_assignments (principal_type, principal_id)
  where unassigned_at is null;

-- ===========================================================================
-- 8. 에이전트 실행 기록 (4단계에서 사용)
-- ===========================================================================
create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents (id),
  action text not null,
  resource_type text,
  resource_id text,
  status text not null default 'requested'
    check (status in ('requested', 'approved', 'rejected', 'running', 'succeeded', 'failed')),
  requested_by uuid references auth.users (id),
  approved_by uuid references auth.users (id),
  summary text check (char_length(summary) <= 1000),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index agent_runs_agent_idx on public.agent_runs (agent_id, created_at desc);

-- ===========================================================================
-- 9. 감사 로그 (추가만 가능. 수정·삭제·비우기는 트리거로 막는다)
-- ===========================================================================
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('user', 'agent', 'system', 'anonymous')),
  actor_id uuid,
  action text not null check (char_length(action) between 1 and 60),
  resource_type text,
  resource_id text,
  floor_number smallint,
  result text not null check (result in ('allowed', 'denied', 'error')),
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object')
);

create index audit_logs_occurred_idx on public.audit_logs (occurred_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_type, actor_id, occurred_at desc);

create function public.prevent_audit_log_change() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs는 수정하거나 삭제할 수 없습니다.';
end;
$$;

create trigger audit_logs_no_update_delete
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_change();

create trigger audit_logs_no_truncate
  before truncate on public.audit_logs
  for each statement execute function public.prevent_audit_log_change();

-- ===========================================================================
-- 10. 트랜잭션 함수: 업무 변경 + 감사 로그를 한 번에 (PostgREST /rest/v1/rpc/<이름>)
--     - 함수 하나 = 트랜잭션 하나. 어느 단계든 실패하면 모두 취소된다.
--     - 권한 판정은 백엔드(AuthzInteractor)가 먼저 끝낸다. 함수는 데이터 무결성과 동시성만 지킨다.
--     - errcode PT403/PT409는 PostgREST가 HTTP 403/409로 돌려준다.
-- ===========================================================================
create function public.hq_write_audit(p_audit jsonb, p_resource_id text) returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_type, actor_id, action, resource_type, resource_id, floor_number, result, detail)
  select a.actor_type, a.actor_id, a.action, a.resource_type, coalesce(a.resource_id, p_resource_id),
         a.floor_number, a.result, coalesce(a.detail, '{}'::jsonb)
  from jsonb_to_record(p_audit) as a(
    actor_type text, actor_id uuid, action text, resource_type text, resource_id text,
    floor_number smallint, result text, detail jsonb
  );
  if not found then
    raise exception '감사 로그 내용이 없습니다.';
  end if;
end;
$$;

create function public.hq_create_office(p_office jsonb, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.offices;
begin
  insert into public.offices (floor_number, office_key, name, office_type, capacity, guest_capacity, sort_order, created_by)
  select o.floor_number, o.office_key, o.name, o.office_type, o.capacity, o.guest_capacity, coalesce(o.sort_order, 0), o.created_by
  from jsonb_to_record(p_office) as o(
    floor_number smallint, office_key text, name text, office_type text, capacity integer,
    guest_capacity integer, sort_order integer, created_by uuid
  )
  returning * into v_row;
  perform public.hq_write_audit(p_audit, v_row.office_key);
  return to_jsonb(v_row);
end;
$$;

create function public.hq_update_office(p_office_id uuid, p_fields jsonb, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.offices;
begin
  update public.offices set
    name = case when p_fields ? 'name' then p_fields ->> 'name' else name end,
    capacity = case when p_fields ? 'capacity' then (p_fields ->> 'capacity')::integer else capacity end,
    guest_capacity = case when p_fields ? 'guest_capacity' then (p_fields ->> 'guest_capacity')::integer else guest_capacity end,
    is_active = case when p_fields ? 'is_active' then (p_fields ->> 'is_active')::boolean else is_active end,
    sort_order = case when p_fields ? 'sort_order' then (p_fields ->> 'sort_order')::integer else sort_order end,
    updated_at = now()
  where id = p_office_id
  returning * into v_row;
  if not found then
    raise exception '사무실을 찾을 수 없습니다.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, v_row.office_key);
  return to_jsonb(v_row);
end;
$$;

create function public.hq_create_invitation(p_invitation jsonb, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.invitations;
begin
  insert into public.invitations (
    email, token_hash, role_key, scope_type, scope_floor, scope_office_id,
    access_starts_at, access_expires_at, link_expires_at, max_uses, status, invited_by
  )
  select i.email, i.token_hash, i.role_key, i.scope_type, i.scope_floor, i.scope_office_id,
         coalesce(i.access_starts_at, now()), i.access_expires_at, i.link_expires_at, i.max_uses, i.status, i.invited_by
  from jsonb_to_record(p_invitation) as i(
    email text, token_hash text, role_key text, scope_type text, scope_floor smallint, scope_office_id uuid,
    access_starts_at timestamptz, access_expires_at timestamptz, link_expires_at timestamptz,
    max_uses integer, status text, invited_by uuid
  )
  returning * into v_row;
  if v_row.status not in ('pending', 'pending_approval') then
    raise exception '새 초대 상태가 올바르지 않습니다.';
  end if;
  perform public.hq_write_audit(p_audit, v_row.id::text);
  return to_jsonb(v_row) - 'token_hash';
end;
$$;

create function public.hq_approve_invitation(p_invitation_id uuid, p_approved_by uuid, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.invitations;
begin
  update public.invitations set status = 'pending', approved_by = p_approved_by
  where id = p_invitation_id and status = 'pending_approval'
  returning * into v_row;
  if not found then
    raise exception '승인 대기 중인 초대가 아닙니다.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, v_row.id::text);
  return to_jsonb(v_row) - 'token_hash';
end;
$$;

create function public.hq_revoke_invitation(p_invitation_id uuid, p_revoked_by uuid, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.invitations;
begin
  update public.invitations set status = 'revoked', revoked_by = p_revoked_by, revoked_at = now()
  where id = p_invitation_id and status in ('pending', 'pending_approval')
  returning * into v_row;
  if not found then
    raise exception '이미 사용되었거나 종료된 초대입니다.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, v_row.id::text);
  return to_jsonb(v_row) - 'token_hash';
end;
$$;

-- 초대 수락: 사용 횟수 차감 → (필요하면) 프로필 생성 → 역할 배정 → 감사 로그를 한 트랜잭션으로.
-- 배정 내용은 함수 인자가 아니라 초대 행에서 만든다.
create function public.hq_accept_invitation(
  p_invitation_id uuid, p_expected_use_count integer, p_user_id uuid, p_display_name text, p_audit jsonb
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_ra public.role_assignments;
begin
  update public.invitations set
    use_count = use_count + 1,
    status = case when use_count + 1 >= max_uses then 'accepted' else status end
  where id = p_invitation_id
    and use_count = p_expected_use_count
    and status = 'pending'
    and link_expires_at > now()
  returning * into v_inv;
  if not found then
    raise exception '초대가 이미 사용되었거나 만료되었습니다. 다시 시도해 주세요.' using errcode = 'PT409';
  end if;
  if p_display_name is not null then
    insert into public.profiles (user_id, display_name) values (p_user_id, p_display_name)
    on conflict (user_id) do nothing;
  end if;
  insert into public.role_assignments (
    principal_type, principal_id, role_key, scope_type, scope_floor, scope_office_id,
    starts_at, expires_at, granted_by_type, granted_by, invitation_id
  ) values (
    'user', p_user_id, v_inv.role_key, v_inv.scope_type, v_inv.scope_floor, v_inv.scope_office_id,
    v_inv.access_starts_at, v_inv.access_expires_at, 'user', v_inv.invited_by, v_inv.id
  )
  returning * into v_ra;
  perform public.hq_write_audit(p_audit, v_inv.id::text);
  return jsonb_build_object('invitation', to_jsonb(v_inv) - 'token_hash', 'assignment', to_jsonb(v_ra));
end;
$$;

create function public.hq_grant_role(p_assignment jsonb, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.role_assignments;
begin
  insert into public.role_assignments (
    principal_type, principal_id, role_key, scope_type, scope_floor, scope_office_id,
    allowed_actions, starts_at, expires_at, granted_by_type, granted_by
  )
  select r.principal_type, r.principal_id, r.role_key, r.scope_type, r.scope_floor, r.scope_office_id,
         r.allowed_actions, coalesce(r.starts_at, now()), r.expires_at, 'user', r.granted_by
  from jsonb_to_record(p_assignment) as r(
    principal_type text, principal_id uuid, role_key text, scope_type text, scope_floor smallint,
    scope_office_id uuid, allowed_actions text[], starts_at timestamptz, expires_at timestamptz, granted_by uuid
  )
  returning * into v_row;
  perform public.hq_write_audit(p_audit, v_row.id::text);
  return to_jsonb(v_row);
end;
$$;

create function public.hq_revoke_role(p_assignment_id uuid, p_revoked_by uuid, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.role_assignments;
begin
  update public.role_assignments set revoked_at = now(), revoked_by = p_revoked_by
  where id = p_assignment_id and revoked_at is null
  returning * into v_row;
  if not found then
    raise exception '이미 회수된 권한입니다.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, v_row.id::text);
  return to_jsonb(v_row);
end;
$$;

-- 캐릭터 교체: 새 캐릭터 생성 → 기존 활성 배정 해제 → 새 배정 → (감사 로그). 실패하면 기존 배정이 그대로 남는다.
create function public.hq_replace_character(
  p_principal_type text, p_principal_id uuid, p_character jsonb, p_assigned_by uuid, p_audit jsonb
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_char public.characters;
begin
  insert into public.characters (line, base_key, layers, created_by)
  values (p_character ->> 'line', p_character ->> 'base_key', coalesce(p_character -> 'layers', '{}'::jsonb), p_assigned_by)
  returning * into v_char;
  update public.character_assignments set unassigned_at = now()
  where principal_type = p_principal_type and principal_id = p_principal_id and unassigned_at is null;
  insert into public.character_assignments (character_id, principal_type, principal_id, assigned_by)
  values (v_char.id, p_principal_type, p_principal_id, p_assigned_by);
  if p_audit is not null then
    perform public.hq_write_audit(p_audit, p_principal_id::text);
  end if;
  return to_jsonb(v_char);
end;
$$;

-- ===========================================================================
-- 11. 접근 통제: RLS 켜고 정책 없음 + 공개 역할 권한 회수 + service_role 최소 권한
--     (Supabase는 public 스키마 새 객체에 anon·authenticated·service_role 기본 권한을 주므로 명시적으로 정리한다)
-- ===========================================================================
alter table public.profiles enable row level security;
alter table public.floors enable row level security;
alter table public.offices enable row level security;
alter table public.agents enable row level security;
alter table public.invitations enable row level security;
alter table public.role_assignments enable row level security;
alter table public.characters enable row level security;
alter table public.character_assignments enable row level security;
alter table public.agent_runs enable row level security;
alter table public.audit_logs enable row level security;

revoke all on
  public.profiles, public.floors, public.offices, public.agents, public.invitations,
  public.role_assignments, public.characters, public.character_assignments,
  public.agent_runs, public.audit_logs
from public, anon, authenticated, service_role;

-- 백엔드(service_role): 조회·추가·수정만. 삭제·비우기 권한은 주지 않는다 (비활성화·회수로 처리).
grant select on public.floors to service_role;
grant select, insert, update on
  public.profiles, public.offices, public.agents, public.invitations,
  public.role_assignments, public.characters, public.character_assignments, public.agent_runs
to service_role;
grant select, insert on public.audit_logs to service_role;
-- audit_logs.id identity 시퀀스: 기본 권한 설정에 따라 anon·authenticated에 붙을 수 있는 사용 권한을 회수한다.
-- (identity 열 삽입은 시퀀스 권한을 검사하지 않으므로 service_role 권한은 필요 없고 건드리지 않는다.)
revoke all on sequence public.audit_logs_id_seq from public, anon, authenticated;

revoke execute on function
  public.prevent_audit_log_change(),
  public.hq_guard_role_assignment(),
  public.hq_write_audit(jsonb, text),
  public.hq_create_office(jsonb, jsonb),
  public.hq_update_office(uuid, jsonb, jsonb),
  public.hq_create_invitation(jsonb, jsonb),
  public.hq_approve_invitation(uuid, uuid, jsonb),
  public.hq_revoke_invitation(uuid, uuid, jsonb),
  public.hq_accept_invitation(uuid, integer, uuid, text, jsonb),
  public.hq_grant_role(jsonb, jsonb),
  public.hq_revoke_role(uuid, uuid, jsonb),
  public.hq_replace_character(text, uuid, jsonb, uuid, jsonb)
from public, anon, authenticated, service_role;

-- hq_write_audit: hq_* 함수가 호출자(service_role) 권한으로 실행되므로 필요하다 (audit_logs insert 권한과 같은 범위).
grant execute on function
  public.hq_write_audit(jsonb, text),
  public.hq_create_office(jsonb, jsonb),
  public.hq_update_office(uuid, jsonb, jsonb),
  public.hq_create_invitation(jsonb, jsonb),
  public.hq_approve_invitation(uuid, uuid, jsonb),
  public.hq_revoke_invitation(uuid, uuid, jsonb),
  public.hq_accept_invitation(uuid, integer, uuid, text, jsonb),
  public.hq_grant_role(jsonb, jsonb),
  public.hq_revoke_role(uuid, uuid, jsonb),
  public.hq_replace_character(text, uuid, jsonb, uuid, jsonb)
to service_role;

reset lock_timeout;
