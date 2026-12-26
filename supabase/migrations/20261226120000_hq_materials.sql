-- 3층 업무 자료: 테이블 hq_materials + 비공개 Storage 버킷 hq-materials
-- 작성: 2026-12-26. 상태: 미적용 (운영 DB 적용은 Owner의 별도 승인 후).
-- 코드 근거 (스키마는 코드에 맞춘다):
-- - backend/spokes/material/adapter/outbound/repositories/supabase_material_repository.py: COLUMNS 19개, 버킷 호출
-- - backend/spokes/material/use_cases/interactor/material_interactor.py: 만들 때·고칠 때·파일 붙일 때 쓰는 값
-- - backend/spokes/material/domain/constants/material_constants.py: 길이·공개 범위·확장자·크기 제한
-- - backend/spokes/material/adapter/inbound/api/v1/schema/material_schema.py: 요청 검증 (제목 1~80자 등)
--
-- 원칙
-- - 새 객체만 만든다. 기존 테이블·버킷은 읽지도 바꾸지도 않는다 (drop·alter 기존 객체 없음).
-- - 같은 이름의 테이블이나 버킷이 이미 있으면 실패하고 전체가 취소된다 (if not exists·on conflict를 쓰지 않는다).
-- - 백엔드만 service_role로 접근한다. RLS를 켜고 정책은 두지 않으며 anon·authenticated 권한은 회수한다.
--   오너 여부·3층 구성원 여부·공개 범위 검사는 백엔드(MaterialInteractor)가 매 요청 한다.
-- - 자료는 지우지 않고 회수(visibility = 'withdrawn')한다. 코드에 삭제 경로가 없으므로 delete 권한도 주지 않는다.
-- - 버킷은 비공개(public = false)이고 storage.objects 정책을 만들지 않는다. 브라우저나 회원 토큰으로는
--   읽거나 쓸 수 없고, 백엔드가 서비스 키로만 올리고 내려받는다.
-- - 트랜잭션: Supabase CLI·MCP는 마이그레이션 파일을 한 트랜잭션으로 실행한다. SQL 편집기에서 직접 실행할 때만
--   begin; ... commit;으로 감싼다.
-- - auth.users를 참조하는 외래키를 만들 때 auth.users에 짧은 잠금이 걸린다. 10초 넘게 기다리면 실패(전체 취소)한다.

set lock_timeout = '10s';

create table public.hq_materials (
  id uuid primary key default gen_random_uuid(),
  -- 업무 맥락 (오너가 적는 글). 비어 있으면 '' (코드가 None 대신 ''를 저장한다)
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  work_area text not null default '' check (char_length(work_area) <= 40),
  guidance text not null default '' check (char_length(guidance) <= 2000),
  -- 공개 범위: private(오너만) / team(3층 구성원 모두) / members(지정한 구성원만) / withdrawn(회수)
  visibility text not null default 'private' check (visibility in ('private', 'team', 'members', 'withdrawn')),
  -- 'members'일 때만 공유 대상(3층 구성원 user_id, 1~4명)이 있다. 구성원 여부는 백엔드가 확인한다
  shared_with uuid[] not null default '{}' check (cardinality(shared_with) <= 4 and array_position(shared_with, null) is null),
  -- 승인된 검사 엔진이 생기기 전까지 이 값 하나만 쓴다 ("검사되지 않음")
  malware_scan text not null default 'not_scanned' check (malware_scan = 'not_scanned'),
  uploaded_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  shared_at timestamptz,
  withdrawn_at timestamptz,
  -- 붙인 파일 (자료 하나에 파일 하나, 붙이기 전에는 모두 null). 키는 서버가 만든다: materials/{자료 id}/{임의 uuid}
  storage_key text unique check (storage_key ~ '^materials/[0-9A-Fa-f-]{36}/[0-9a-f-]{36}$'),
  display_name text check (char_length(display_name) between 1 and 120),
  extension text check (extension in ('png', 'jpg', 'jpeg', 'txt', 'md', 'csv', 'pdf', 'docx', 'xlsx', 'pptx')),
  detected_mime text check (char_length(detected_mime) between 1 and 120),
  size_bytes integer check (size_bytes between 1 and 4194304),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  -- 파일 정보 6개는 함께 채워지거나 함께 비어 있다
  constraint hq_materials_file_all_or_none
    check (num_nulls(storage_key, display_name, extension, detected_mime, size_bytes, sha256) in (0, 6)),
  -- 공유 대상은 'members'일 때만, 그리고 그때는 반드시 있다
  constraint hq_materials_members_have_recipients
    check ((visibility = 'members') = (cardinality(shared_with) > 0))
);

-- 목록은 최신순 200개 (list_materials)
create index hq_materials_created_idx on public.hq_materials (created_at desc);

alter table public.hq_materials enable row level security;

revoke all on table public.hq_materials from public, anon, authenticated, service_role;
-- 백엔드(service_role): 조회·추가·수정만. 삭제 권한은 주지 않는다 (회수로 처리)
grant select, insert, update on table public.hq_materials to service_role;

-- 비공개 버킷. 크기 제한은 코드의 MAX_BYTES(4MB)와 같다. 형식은 백엔드가 내용까지 확인하므로
-- allowed_mime_types는 두지 않는다 (백엔드가 보내는 "text/plain; charset=utf-8" 같은 값이 거부되지 않도록).
insert into storage.buckets (id, name, public, file_size_limit)
values ('hq-materials', 'hq-materials', false, 4194304);

reset lock_timeout;

-- ===========================================================================
-- 수동 롤백 (검토용. 자동으로 실행하지 않는다. 운영에서는 Owner의 별도 승인 후에만)
-- ===========================================================================
-- 데이터 손실 경고: 아래를 실행하면 자료 기록(제목·업무 맥락·공유 대상)과 올린 파일이 영구히 사라진다.
-- 운영 DB에는 자동 백업이 없다 (Supabase Free). 먼저 남아 있는 자료가 없는지 확인한다.
--
-- 1) 남은 자료 확인 (0이 아니면 멈추고 Owner에게 보고한다)
--    select count(*) from public.hq_materials;
--    select count(*) from storage.objects where bucket_id = 'hq-materials';
-- 2) 버킷 비우기와 삭제: Supabase 대시보드(Storage) 또는 Storage API로 한다.
--    storage.objects·storage.buckets 행을 SQL로 직접 지우지 않는다 (Storage가 막고, 파일이 고아로 남을 수 있다).
-- 3) 테이블 삭제
--    drop table public.hq_materials;
