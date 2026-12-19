-- 문의 메일(inbound)과 관리자가 보낸 메일(outbound) 기록
-- 2026-12-18 Supabase 프로젝트 dequus에 적용함 (마이그레이션 이름: create_mails)
create table public.mails (
  id bigint generated always as identity primary key,
  direction text not null check (direction in ('inbound', 'outbound')),
  from_email text not null,
  to_email text not null,
  reply_to_email text,
  subject text not null,
  body text not null,
  attachment_names text[] not null default '{}',
  resend_id text,
  created_at timestamptz not null default now()
);

create index mails_created_at_idx on public.mails (created_at desc, id desc);

alter table public.mails enable row level security;

-- 방문자 문의 저장: 공개 키(anon)는 inbound 기록 추가만 가능 (조회 불가)
create policy "anon inserts inbound mails" on public.mails
  for insert to anon
  with check (direction = 'inbound');

-- 관리자만 조회
create policy "admin reads mails" on public.mails
  for select to authenticated
  using ((auth.jwt() ->> 'email') = 'tidequus@gmail.com');

-- 관리자만 보낸 메일 기록 추가
create policy "admin inserts outbound mails" on public.mails
  for insert to authenticated
  with check (direction = 'outbound' and (auth.jwt() ->> 'email') = 'tidequus@gmail.com');

-- 테이블 권한 (실제 허용 범위는 위 RLS 정책이 제한한다)
-- 2026-12-18 적용 (마이그레이션 이름: grant_mails_privileges)
grant insert on public.mails to anon;
grant select, insert on public.mails to authenticated;
