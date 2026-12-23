-- 캐릭터 이름(이름표). 다른 회원에게는 실명(display_name)·이메일 대신 이 이름만 보여 준다.
-- - 비어 있어도 된다 (비어 있으면 백엔드가 "회원 1"처럼 번호로 보여 준다).
-- - 길이 2~12자. 글자 종류·금지어는 백엔드(CharacterName)가 먼저 검사한다.
-- - 대소문자를 구분하지 않고 중복을 막는다 (다른 회원 사칭 방지).
-- - 이름 저장과 감사 로그는 hq_set_character_name 하나로 함께 저장하거나 함께 취소한다.

alter table public.profiles
  add column character_name text
  check (character_name is null or char_length(character_name) between 2 and 12);

create unique index profiles_character_name_key
  on public.profiles (lower(character_name))
  where character_name is not null;

create function public.hq_set_character_name(p_user_id uuid, p_character_name text, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.profiles;
begin
  update public.profiles
     set character_name = p_character_name, updated_at = now()
   where user_id = p_user_id
  returning * into v_row;
  if not found then
    raise exception '프로필이 없습니다. 초대를 먼저 수락해 주세요.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, p_user_id::text);
  return jsonb_build_object('character_name', v_row.character_name);
exception
  when unique_violation then
    raise exception '이미 다른 회원이 쓰는 이름입니다.' using errcode = 'PT409';
end;
$$;

revoke execute on function public.hq_set_character_name(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.hq_set_character_name(uuid, text, jsonb) to service_role;
