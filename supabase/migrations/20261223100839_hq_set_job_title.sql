-- 담당 역할(profiles.job_title) 저장. 이름표 아래 작은 글씨로 보이는 표시용 글자이며,
-- 층 권한(role_assignments.role_key)과는 관계없다. 이 함수는 role_assignments를 건드리지 않는다.
-- - 글자 규칙(2~12자, 한글·영문·숫자·띄어쓰기, 권한으로 오해할 말 금지)은 백엔드(JobTitle)가 먼저 검사한다.
-- - null이면 담당 역할을 지운다.
-- - 저장과 감사 로그는 이 함수 하나로 함께 저장하거나 함께 취소한다 (hq_set_character_name과 같은 방식).
-- - 누가 누구의 역할을 바꿀 수 있는지(본인 또는 오너)는 백엔드가 판정한 뒤에만 호출한다.

create function public.hq_set_job_title(p_user_id uuid, p_job_title text, p_audit jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_row public.profiles;
begin
  update public.profiles
     set job_title = p_job_title, updated_at = now()
   where user_id = p_user_id
  returning * into v_row;
  if not found then
    raise exception '프로필이 없습니다. 초대를 먼저 수락해 주세요.' using errcode = 'PT409';
  end if;
  perform public.hq_write_audit(p_audit, p_user_id::text);
  return jsonb_build_object('job_title', v_row.job_title);
end;
$$;

revoke execute on function public.hq_set_job_title(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.hq_set_job_title(uuid, text, jsonb) to service_role;
