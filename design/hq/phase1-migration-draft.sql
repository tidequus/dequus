-- TIDEQUUS 가상 본사(/hq) 1단계 마이그레이션 초안
-- 작성일: 2026-12-23
-- 상태: 설계 확정(2026-12-23), 미적용. 어떤 DB(운영·브랜치·로컬)에도 적용하지 않았다.
-- 대체됨(2026-12-23): 최종본은 supabase/migrations/20261223000000_create_hq_tables.sql. 이 파일은 참고용으로만 보관한다.
--       적용하려면 사용자 승인 후 supabase/migrations/로 옮기고 파일 이름에 시각을 붙인다.
-- 전제(결정 D1 확정): 백엔드만 service_role 키로 접근한다. 새 테이블은 RLS를 켜고 정책을 두지 않으며,
--       anon·authenticated의 테이블 권한을 회수한다. 방식 B로 결정되면 GRANT/RLS 부분을 다시 쓴다.
-- 설계 근거: design/hq/phase1-design.md

begin;

-- ---------------------------------------------------------------------------
-- 1. 사람 프로필 (auth.users 1:1). 이메일은 auth.users에만 두고 여기에는 복사하지 않는다.
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 40),
  job_title text check (char_length(job_title) <= 40),
  public_bio text check (char_length(public_bio) <= 300),
  status text not null default 'active' check (status in ('active', 'suspended', 'left')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. 층 (5개 고정)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 3. 사무실 (동적 생성·수정·비활성화. 삭제하지 않고 is_active = false)
-- ---------------------------------------------------------------------------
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
  -- 종류와 층이 어긋나지 않게 한다
  check (
    (office_type = 'lounge' and floor_number = 1)
    or (office_type in ('lecture_room', 'project_room', 'collaboration_room', 'archive') and floor_number = 2)
    or (office_type in ('department', 'project') and floor_number = 3)
    or (office_type = 'management' and floor_number = 4)
    or (office_type = 'owner_room' and floor_number = 5)
  )
);

create index offices_floor_idx on public.offices (floor_number, sort_order) where is_active;

-- 기본 공간 시드 (정원은 관리자가 나중에 바꾼다)
insert into public.offices (floor_number, office_key, name, office_type, capacity, guest_capacity) values
  (1, 'welcome_lounge', '웰컴 라운지', 'lounge', 60, 30),
  (4, 'management_hall', '경영 관리실', 'management', null, null),
  (5, 'owner_room', '오너 프라이빗룸', 'owner_room', null, null);
-- 3F 부서 예시 (적용 시 필요한 것만 남긴다)
-- insert into public.offices (floor_number, office_key, name, office_type) values
--   (3, 'research', '연구', 'department'), (3, 'development', '개발', 'department'),
--   (3, 'ai_research', 'AI 연구', 'department'), (3, 'sales', '영업', 'department'),
--   (3, 'operations', '운영', 'department'), (3, 'data', '데이터', 'department'),
--   (3, 'creative', '크리에이티브', 'department'), (3, 'infra', '인프라', 'department'),
--   (3, 'customer_support', '고객지원', 'department');

-- ---------------------------------------------------------------------------
-- 4. AI 에이전트 (사람과 별개인 권한 주체). agent_code = frontend agents.ts의 code
-- ---------------------------------------------------------------------------
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  agent_code text not null unique check (agent_code ~ '^[a-z0-9_]{2,50}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  description text check (char_length(description) <= 300),
  status text not null default 'active' check (status in ('active', 'paused', 'retired')),
  approval_policy text not null default 'owner_approval_required'
    check (approval_policy in ('owner_approval_required', 'scope_auto')),
  -- 4단계: 백엔드가 발급한 에이전트 키의 해시만 저장한다 (원문 저장 금지)
  credential_hash text unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. 초대 (토큰 원문은 저장하지 않고 해시만)
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+$'),
  token_hash text not null unique,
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
  -- 초대로는 5F 범위를 만들 수 없다 (오너가 직접 배정)
  check (scope_floor is null or scope_floor <> 5)
);

-- ---------------------------------------------------------------------------
-- 6. 역할 배정 (역할·사무실 소속·위임·에이전트 권한을 한 곳에서)
-- ---------------------------------------------------------------------------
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
  -- 에이전트만 사용: 허용 행동 목록 (최소 권한)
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
  -- ai_agent 역할은 에이전트만, 에이전트는 ai_agent 역할만
  check ((role_key = 'ai_agent') = (principal_type = 'agent')),
  check (
    (principal_type = 'agent' and allowed_actions is not null and cardinality(allowed_actions) > 0
      and allowed_actions <@ array['enter', 'view', 'create', 'update', 'delete', 'download']::text[])
    or (principal_type = 'user' and allowed_actions is null)
  ),
  check (role_key <> 'owner' or scope_type = 'global'),
  check (role_key <> 'administrator' or scope_type = 'global' or (scope_type = 'floor' and scope_floor between 1 and 4)),
  check (scope_type <> 'global' or role_key in ('owner', 'administrator'))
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

-- ---------------------------------------------------------------------------
-- 7. 캐릭터 (official = 용이·마리, simplified = 단순화 용·말). layers에는 옵션 이름만
-- ---------------------------------------------------------------------------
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

-- 주체 한 명당 활성 캐릭터 1개
create unique index character_assignments_active_idx
  on public.character_assignments (principal_type, principal_id)
  where unassigned_at is null;

-- ---------------------------------------------------------------------------
-- 8. 에이전트 실행 기록
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 9. 감사 로그 (추가만 가능. 수정·삭제는 트리거로 막는다. detail에 비밀값·토큰 금지)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('user', 'agent', 'system', 'anonymous')),
  actor_id uuid,
  action text not null,
  resource_type text,
  resource_id text,
  floor_number smallint,
  result text not null check (result in ('allowed', 'denied', 'error')),
  detail jsonb not null default '{}'::jsonb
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

-- ---------------------------------------------------------------------------
-- 10. 접근 차단: RLS 켜고 정책 없음 + 공개 역할 권한 회수 (방식 A)
-- ---------------------------------------------------------------------------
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
from anon, authenticated;

revoke execute on function public.prevent_audit_log_change() from public, anon, authenticated;

commit;

-- ---------------------------------------------------------------------------
-- 적용 후 수동 1회 작업 (자동 실행하지 않는다): 현재 ADMIN_EMAIL 계정을 오너로 등록
-- ---------------------------------------------------------------------------
-- insert into public.profiles (user_id, display_name)
--   select id, '오너' from auth.users where email = '<ADMIN_EMAIL 값>';
-- insert into public.role_assignments (principal_type, principal_id, role_key, scope_type, granted_by_type)
--   select 'user', id, 'owner', 'global', 'system' from auth.users where email = '<ADMIN_EMAIL 값>';
