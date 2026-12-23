-- TIDEQUUS 가상 본사 최초 오너 등록 (수동 1회 절차)
-- 상태: 미실행. 마이그레이션 폴더 밖에 두어 어떤 도구도 자동 실행하지 않는다.
--
-- 왜 이메일만으로 등록하지 않는가
-- - 이메일 검색만 쓰면, 미인증 상태로 같은 이메일을 먼저 가입한 계정이나 다른 로그인 방식으로 만든 계정을
--   오너로 잘못 지정할 수 있다. 그래서 사용자 UUID와 이메일을 함께 지정하고 둘이 같은 계정인지 대조한다.
-- - 회원가입·로그인·백엔드 API·ADMIN_EMAIL 환경변수 어디에도 오너를 만드는 경로가 없다.
--   백엔드(service_role)는 트리거 hq_guard_role_assignment 때문에 오너 배정을 만들거나 바꿀 수 없다.
--   이 스크립트는 Supabase 대시보드 SQL 편집기(postgres 역할)에서 소유자가 직접 실행할 때만 동작한다.
--
-- 실행 절차
-- 1. 대시보드 Authentication > Users에서 본인 계정을 찾아 User UID와 이메일, 이메일 인증 여부를 확인한다.
-- 2. 아래 두 자리표시자를 바꾼다. 파일에는 실제 값을 저장하지 않는다 (Git에 남기지 않는다).
-- 3. SQL 편집기에서 실행한다. 조건이 하나라도 맞지 않으면 아무것도 바뀌지 않고 오류로 끝난다.
-- 4. 결과 확인: select role_key, principal_id, granted_by_type from public.role_assignments where role_key = 'owner';

do $$
declare
  v_user_id uuid := '<OWNER_USER_ID>';
  v_email text := lower(trim('<OWNER_EMAIL>'));
  v_user record;
  v_assignment_id uuid;
begin
  if current_user in ('anon', 'authenticated', 'service_role') then
    raise exception '이 절차는 SQL 편집기(postgres 역할)에서만 실행합니다.';
  end if;

  select id, email, email_confirmed_at, banned_until, deleted_at, is_anonymous
    into v_user
  from auth.users
  where id = v_user_id;

  if not found then
    raise exception '해당 UUID의 사용자가 없습니다.';
  end if;
  if v_user.email is null or lower(v_user.email) <> v_email then
    raise exception 'UUID와 이메일이 같은 계정이 아닙니다.';
  end if;
  if v_user.email_confirmed_at is null then
    raise exception '이메일 인증을 마치지 않은 계정은 오너로 등록할 수 없습니다.';
  end if;
  if v_user.deleted_at is not null or coalesce(v_user.is_anonymous, false)
     or (v_user.banned_until is not null and v_user.banned_until > now()) then
    raise exception '삭제·익명·정지된 계정은 오너로 등록할 수 없습니다.';
  end if;
  if exists (select 1 from public.role_assignments where role_key = 'owner' and revoked_at is null) then
    raise exception '이미 활성 오너가 있습니다. 오너 교체는 별도 절차로 진행합니다.';
  end if;

  insert into public.profiles (user_id, display_name)
  values (v_user_id, '오너')
  on conflict (user_id) do nothing;

  insert into public.role_assignments (principal_type, principal_id, role_key, scope_type, granted_by_type)
  values ('user', v_user_id, 'owner', 'global', 'system')
  returning id into v_assignment_id;

  insert into public.audit_logs (actor_type, actor_id, action, resource_type, resource_id, result, detail)
  values ('system', null, 'owner.bootstrap', 'role_assignment', v_assignment_id::text, 'allowed',
          jsonb_build_object('method', 'manual_sql', 'target_user_id', v_user_id));
end;
$$;
