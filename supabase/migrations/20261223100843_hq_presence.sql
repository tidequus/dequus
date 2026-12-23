-- 층 방 접속자 위치 (presence). 회원 한 명당 한 행: 지금 있는 층과 방 안 위치, 마지막 갱신 시각.
-- - 백엔드(service_role)만 읽고 쓴다. RLS를 켜고 정책은 두지 않으며 anon·authenticated 권한은 회수한다.
-- - 다른 회원에게는 user_id 대신 presence_id(외부 공개용 임의 값)만 보낸다.
-- - 위치 갱신은 2초마다 오므로 감사 로그에 남기지 않는다.
-- - 오래된 행은 지우지 않는다. 백엔드가 최근 10초 안에 갱신된 행만 돌려준다.

create table public.hq_presence (
  user_id uuid primary key references auth.users (id) on delete cascade,
  presence_id uuid not null unique default gen_random_uuid(),
  floor_number smallint not null check (floor_number between 1 and 5),
  x double precision not null check (x between 0 and 3344),
  y double precision not null check (y between 0 and 1200),
  updated_at timestamptz not null default now()
);

create index hq_presence_floor_updated_idx on public.hq_presence (floor_number, updated_at desc);

alter table public.hq_presence enable row level security;

revoke all on table public.hq_presence from public, anon, authenticated;
grant select, insert, update, delete on table public.hq_presence to service_role;
