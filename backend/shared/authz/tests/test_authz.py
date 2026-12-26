"""권한 판정 단위 테스트 (DB 없음). 기대값 근거: design/hq/phase1-design.md 4장,
층 출입은 design/hq/access-policy-security-review-2026-12-25.md (확정 정책: 1·2F 공용, 4·5F 오너 전용)."""

from datetime import datetime, timedelta, timezone

import pytest

from backend.shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef, RoleAssignment
from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)
LATER = NOW + timedelta(days=30)

LOUNGE = OfficeRef("lounge", 1, "lounge")
COURSE = OfficeRef("course", 2, "lecture_room")
ARCHIVE = OfficeRef("archive", 2, "archive")
MEMBER_LOUNGE = OfficeRef("member_lounge", 2, "collaboration_room")
DEV = OfficeRef("dev", 3, "department")
SALES = OfficeRef("sales", 3, "department")
MGMT = OfficeRef("mgmt", 4, "management")
OWNER_ROOM = OfficeRef("owner_room", 5, "owner_room")
CLOSED_DEV = OfficeRef("closed", 3, "department", is_active=False)

authz = AuthzInteractor()


def office_assignment(role: str, office: OfficeRef, **extra) -> RoleAssignment:
    return RoleAssignment(
        id=f"{role}-{office.id}",
        role_key=role,
        scope_type="office",
        scope_office_id=office.id,
        scope_office_floor=office.floor_number,
        scope_office_type=office.office_type,
        **extra,
    )


def floor_assignment(role: str, floor: int, **extra) -> RoleAssignment:
    return RoleAssignment(id=f"{role}-f{floor}", role_key=role, scope_type="floor", scope_floor=floor, **extra)


def user(*assignments: RoleAssignment, principal_id: str = "u1", status: str = "active") -> AuthzEntity:
    return AuthzEntity("user", principal_id, status, assignments=assignments)


def agent(*assignments: RoleAssignment) -> AuthzEntity:
    return AuthzEntity("agent", "a1", "active", assignments=assignments)


OWNER = user(RoleAssignment("o", "owner", "global"), principal_id="owner")
ADMIN = user(RoleAssignment("adm", "administrator", "global"), principal_id="admin")
ADMIN_F2 = user(floor_assignment("administrator", 2), principal_id="admin2")
DEPT_MANAGER = user(office_assignment("department_manager", DEV), principal_id="dm")
TEAM_LEADER = user(office_assignment("team_leader", DEV), principal_id="tl")
TEAM_MEMBER = user(office_assignment("team_member", DEV), principal_id="tm")
EDU_MEMBER = user(office_assignment("education_member", COURSE), principal_id="edu")
GUEST = user(office_assignment("external_guest", LOUNGE), principal_id="guest")
DATA_AGENT = agent(office_assignment("ai_agent", SALES, allowed_actions=("enter", "view")))
# 4F(오너 + 오너의 에이전트)에 배정된 오너의 에이전트. 5F는 오너 혼자만이라 에이전트를 배정할 수도 들일 수도 없다
OWNER_AGENT = agent(floor_assignment("ai_agent", 4, allowed_actions=("enter", "view", "download")))
LEGACY_5F_AGENT = agent(floor_assignment("ai_agent", 5, allowed_actions=("enter", "view", "download")), office_assignment("ai_agent", OWNER_ROOM, allowed_actions=("enter", "view")))


# ---------------------------------------------------------------- 층 출입 (4.2)
@pytest.mark.parametrize(
    ("principal", "floors"),
    [
        (OWNER, {1, 2, 3, 4, 5}),
        (ADMIN, {1, 2}),  # 관리자 역할로는 3F·4F에 못 들어간다 (3F 5인 정책 P1·P2, 2026-12-25)
        (ADMIN_F2, {1, 2}),
        (user(floor_assignment("administrator", 3)), {1, 2}),  # 예전 3F 층 관리자 배정이 남아 있어도 3F는 닫힌다
        (user(floor_assignment("administrator", 4)), {1, 2}),  # 예전 4F 배정 데이터가 남아 있어도 4F는 닫힌다
        (DEPT_MANAGER, {1, 2, 3}),  # 부서 책임자도 4F 불가
        (TEAM_LEADER, {1, 2, 3}),
        (TEAM_MEMBER, {1, 2, 3}),
        (EDU_MEMBER, {1, 2}),
        (GUEST, {1, 2}),
        (DATA_AGENT, set()),  # 에이전트는 3F에 배정되어 있어도 들어가지 못한다 (P2)
        (OWNER_AGENT, {4}),
        (LEGACY_5F_AGENT, set()),  # 예전 5F 에이전트 배정이 남아 있어도 5F는 닫힌다 (5F = 오너 혼자)
        (agent(), set()),  # 승인(배정)되지 않은 에이전트는 어느 층도 못 들어간다
        (user(), {1, 2}),  # 배정이 없는 로그인 사용자(신규 가입자)도 공용 층은 들어간다
        (user(status="none"), {1, 2}),  # 프로필이 없는 로그인 사용자도 공용 층은 들어간다
    ],
)
def test_accessible_floors_match_policy_table(principal, floors):
    assert authz.accessible_floors(principal, NOW) == floors


@pytest.mark.parametrize(
    ("principal", "expected"),
    [
        (OWNER, True),
        (ADMIN, False),  # 관리자·부서 책임자는 /admin 대신 1F 초대 관리를 쓴다 (4F는 오너 전용)
        (ADMIN_F2, False),
        (DEPT_MANAGER, False),
        (TEAM_LEADER, False),
        (TEAM_MEMBER, False),
        (EDU_MEMBER, False),
        (GUEST, False),
        (user(), False),  # 로그인만 하고 배정이 없는 사람
        (user(RoleAssignment("adm-s", "administrator", "global"), status="suspended"), False),
        (user(RoleAssignment("own-s", "owner", "global"), status="suspended"), False),  # 정지된 오너도 못 들어간다
        (user(RoleAssignment("own-r", "owner", "global", revoked_at=NOW - timedelta(hours=1))), False),
        (agent(RoleAssignment("adm-a", "administrator", "global")), False),  # 에이전트는 사람 관리자 화면에 못 들어간다
    ],
)
def test_admin_screen_is_owner_only(principal, expected):
    assert authz.can_access_admin(principal, NOW) is expected


def test_human_never_enters_owner_floor_without_owner_role():
    # 잘못 들어간 데이터(관리자 5F 배정)가 있어도 5F는 열리지 않는다
    corrupted = user(floor_assignment("administrator", 5), floor_assignment("ai_agent", 5))
    assert not authz.can_enter_floor(corrupted, 5, NOW)


@pytest.mark.parametrize(
    "assignment",
    [
        office_assignment("team_member", DEV, expires_at=NOW - timedelta(seconds=1)),
        office_assignment("team_member", DEV, revoked_at=NOW - timedelta(hours=1)),
        office_assignment("team_member", DEV, starts_at=NOW + timedelta(hours=1)),
    ],
)
def test_expired_revoked_or_future_assignments_are_ignored(assignment):
    # 효력 없는 배정은 무시되어 배정 없는 로그인 사용자와 같다 (공용 층만)
    assert authz.accessible_floors(user(assignment), NOW) == {1, 2}
    assert not authz.can_act(user(assignment), "view", DEV, NOW)


@pytest.mark.parametrize("status", ["suspended", "left"])
def test_inactive_accounts_have_no_access(status):
    principal = user(office_assignment("team_member", DEV), status=status)
    assert authz.accessible_floors(principal, NOW) == set()
    assert not authz.can_act(principal, "view", DEV, NOW)
    assert not authz.can_act(principal, "view", LOUNGE, NOW)


@pytest.mark.parametrize("principal", [
    user(office_assignment("team_member", DEV), status="none"),  # 프로필 없음: 배정이 남아 있어도 효력이 없다
    user(),  # 프로필은 있지만 배정이 없음
])
def test_account_without_role_gets_only_public_floors(principal):
    assert authz.accessible_floors(principal, NOW) == {1, 2}
    assert not authz.can_act(principal, "view", DEV, NOW)
    for office in (LOUNGE, MEMBER_LOUNGE, COURSE, ARCHIVE):  # 1F·2F의 모든 공간
        for action in ("enter", "view", "create"):
            assert authz.can_act(principal, action, office, NOW)
        for action in ("update", "delete", "invite", "delegate", "download"):
            assert not authz.can_act(principal, action, office, NOW)
    assert not authz.can_manage_floor(principal, 1, NOW)
    assert not authz.can_access_admin(principal, NOW)


# ---------------------------------------------------------------- 사무실 행동 (4.3)
@pytest.mark.parametrize(
    ("principal", "action", "office", "expected"),
    [
        (TEAM_MEMBER, "view", DEV, True),
        (TEAM_MEMBER, "download", DEV, True),
        (TEAM_MEMBER, "update", DEV, False),
        (TEAM_MEMBER, "invite", DEV, False),
        (TEAM_MEMBER, "view", SALES, False),
        (TEAM_LEADER, "update", DEV, True),
        (TEAM_LEADER, "delete", DEV, False),
        (TEAM_LEADER, "delegate", DEV, False),
        (DEPT_MANAGER, "delegate", DEV, True),
        (DEPT_MANAGER, "view", MGMT, False),  # 4F는 오너 전용
        (DEPT_MANAGER, "update", MGMT, False),
        (ADMIN, "view", MGMT, False),
        (DEPT_MANAGER, "view", SALES, False),
        (EDU_MEMBER, "view", COURSE, True),
        (EDU_MEMBER, "view", ARCHIVE, True),  # 2F는 공용: 모든 공간에 들어가 볼 수 있다
        (EDU_MEMBER, "download", ARCHIVE, False),  # 내려받기는 배정된 공간만
        (EDU_MEMBER, "view", DEV, False),
        (GUEST, "create", LOUNGE, True),
        (GUEST, "update", LOUNGE, False),
        (GUEST, "view", COURSE, True),
        (GUEST, "download", COURSE, False),
        (GUEST, "update", COURSE, False),
        (EDU_MEMBER, "download", COURSE, True),
        (TEAM_MEMBER, "create", LOUNGE, True),
        (ADMIN, "delete", SALES, False),  # 관리자는 3F 사무실을 다루지 못한다 (P2)
        (ADMIN, "view", OWNER_ROOM, False),
        (ADMIN_F2, "view", ARCHIVE, True),
        (ADMIN_F2, "view", DEV, False),
        (OWNER, "delete", OWNER_ROOM, True),
        (DATA_AGENT, "view", SALES, False),  # 3F 배정 에이전트도 3F 사무실은 못 본다 (P2)
        (DATA_AGENT, "update", SALES, False),
        (DATA_AGENT, "view", LOUNGE, False),
        (OWNER_AGENT, "download", MGMT, True),
        (OWNER_AGENT, "delete", MGMT, False),
        (OWNER_AGENT, "view", OWNER_ROOM, False),
        (LEGACY_5F_AGENT, "view", OWNER_ROOM, False),
        (TEAM_MEMBER, "fly", DEV, False),
    ],
)
def test_office_actions_match_policy_table(principal, action, office, expected):
    assert authz.can_act(principal, action, office, NOW) is expected


def test_education_member_with_floor_scope_covers_whole_second_floor():
    principal = user(floor_assignment("education_member", 2))
    assert authz.can_act(principal, "view", ARCHIVE, NOW)
    assert not authz.can_act(principal, "view", DEV, NOW)


def test_inactive_office_only_admin_can_view_or_update():
    closed_course = OfficeRef("closed-course", 2, "lecture_room", is_active=False)
    assert authz.can_act(ADMIN, "view", closed_course, NOW)
    assert authz.can_act(ADMIN, "update", closed_course, NOW)
    assert not authz.can_act(ADMIN, "create", closed_course, NOW)
    # 3F 비활성 사무실은 관리자도 다루지 못한다 (P2)
    assert not authz.can_act(ADMIN, "view", CLOSED_DEV, NOW)
    member = user(office_assignment("team_member", CLOSED_DEV))
    assert not authz.can_act(member, "view", CLOSED_DEV, NOW)


def test_can_manage_floor():
    assert authz.can_manage_floor(OWNER, 5, NOW)
    assert authz.can_manage_floor(ADMIN, 2, NOW)
    assert not authz.can_manage_floor(ADMIN, 3, NOW)  # 3F 사무실은 오너만 만든다 (P1·P2)
    assert authz.can_manage_floor(OWNER, 3, NOW)
    assert not authz.can_manage_floor(ADMIN, 5, NOW)
    assert not authz.can_manage_floor(ADMIN_F2, 3, NOW)
    assert not authz.can_manage_floor(DEPT_MANAGER, 3, NOW)


# ---------------------------------------------------------------- 위임·초대 (4.4)
def grant(grantor, role, *, office=None, scope_type="office", scope_floor=None, expires_at=LATER, mode="delegate", target=None):
    return authz.check_grant(
        grantor,
        role_key=role,
        scope_type=scope_type,
        scope_floor=scope_floor,
        office=office,
        expires_at=expires_at,
        mode=mode,
        now=NOW,
        target_principal_id=target,
    )


def test_admin_grants_lower_roles_in_scope():
    assert not grant(ADMIN, "department_manager", office=SALES).allowed  # 3F 구성원 관리는 오너만 (P1·P2)
    assert grant(ADMIN, "external_guest", office=LOUNGE).allowed
    assert grant(ADMIN, "education_member", office=COURSE).allowed
    assert grant(ADMIN_F2, "education_member", scope_type="floor", scope_floor=2).allowed


def test_admin_cannot_grant_admin_agent_or_owner_floor():
    assert not grant(ADMIN, "administrator", scope_type="global", office=None).allowed
    assert not grant(ADMIN, "ai_agent", office=SALES).allowed
    assert not grant(ADMIN, "ai_agent", scope_type="floor", scope_floor=5).allowed
    assert not grant(ADMIN_F2, "department_manager", office=SALES).allowed


def test_owner_only_rules():
    assert grant(OWNER, "ai_agent", scope_type="floor", scope_floor=4).allowed
    assert not grant(OWNER, "ai_agent", scope_type="floor", scope_floor=5).allowed  # 5F는 오너 혼자만
    assert not grant(OWNER, "ai_agent", office=OWNER_ROOM).allowed
    assert grant(OWNER, "administrator", scope_type="global").allowed
    assert not grant(OWNER, "owner", scope_type="global").allowed


def test_department_manager_grants_only_in_own_office():
    # department·project 사무실은 3F에만 있다. 3F 구성원 부여는 오너만 하므로 부서 책임자는 자기 사무실에서도 못 한다 (P1)
    assert not grant(DEPT_MANAGER, "team_leader", office=DEV).allowed
    assert grant(OWNER, "team_leader", office=DEV).allowed
    assert not grant(DEPT_MANAGER, "team_leader", office=SALES).allowed
    assert not grant(DEPT_MANAGER, "department_manager", office=DEV).allowed
    assert not grant(DEPT_MANAGER, "external_guest", office=LOUNGE).allowed


def test_team_leader_invite_needs_approval_and_cannot_delegate():
    # 3F 팀원 초대 요청도 오너만 (P1): 팀장은 3F 사무실에서 초대 요청을 만들 수 없다
    assert not grant(TEAM_LEADER, "team_member", office=DEV, mode="invite").allowed
    assert not grant(TEAM_LEADER, "team_member", office=DEV, mode="delegate").allowed
    assert not grant(TEAM_LEADER, "team_leader", office=DEV, mode="invite").allowed
    assert not grant(TEAM_MEMBER, "team_member", office=DEV, mode="invite").allowed


def test_scope_must_match_role():
    assert not grant(ADMIN, "team_member", office=LOUNGE).allowed
    assert not grant(ADMIN, "external_guest", office=DEV).allowed
    assert not grant(ADMIN, "team_member", office=None).allowed
    assert not grant(ADMIN, "team_member", office=CLOSED_DEV).allowed


def test_no_self_grant_and_expiry_rules():
    assert not grant(ADMIN, "department_manager", office=SALES, target="admin").allowed
    assert not grant(ADMIN, "department_manager", office=SALES, expires_at=NOW - timedelta(days=1)).allowed
    limited = user(RoleAssignment("adm", "administrator", "global", expires_at=NOW + timedelta(days=7)))
    assert not grant(limited, "external_guest", office=LOUNGE, expires_at=None).allowed
    assert not grant(limited, "external_guest", office=LOUNGE, expires_at=LATER).allowed
    assert grant(limited, "external_guest", office=LOUNGE, expires_at=NOW + timedelta(days=3)).allowed


def test_agents_cannot_grant():
    assert not grant(OWNER_AGENT, "team_member", office=DEV).allowed


def test_approve_and_revoke():
    # 3F 초대 승인·배정 회수는 오너만 (P1)
    assert not authz.can_approve_invitation(DEPT_MANAGER, "team_member", DEV, 3, NOW)
    assert authz.can_approve_invitation(OWNER, "team_member", DEV, 3, NOW)
    assert not authz.can_approve_invitation(TEAM_LEADER, "team_member", DEV, 3, NOW)
    member_assignment = office_assignment("team_member", DEV)
    assert not authz.can_revoke(DEPT_MANAGER, member_assignment, "tm", DEV, NOW)
    assert not authz.can_revoke(ADMIN, member_assignment, "tm", DEV, NOW)
    assert authz.can_revoke(OWNER, member_assignment, "tm", DEV, NOW)
    guest_assignment = office_assignment("external_guest", LOUNGE)
    assert authz.can_revoke(ADMIN, guest_assignment, "guest", LOUNGE, NOW)  # 1·2F 관리는 그대로
    assert not authz.can_revoke(TEAM_LEADER, member_assignment, "tm", DEV, NOW)
    assert not authz.can_revoke(DEPT_MANAGER, member_assignment, "dm", DEV, NOW)
    owner_assignment = RoleAssignment("o", "owner", "global")
    assert not authz.can_revoke(OWNER, owner_assignment, "someone", None, NOW)


# ---------------------------------------------------------------- 7개 주체 × 사무실 접근 매트릭스
# 일반 사용자 = 개발팀 팀원. AI 에이전트 = 영업팀에 enter·view만 허용된 에이전트.
PRINCIPALS = {
    "일반 사용자": TEAM_MEMBER,
    "교육 참여자": EDU_MEMBER,
    "외부 방문자": GUEST,
    "관리자": ADMIN,
    "부서장": DEPT_MANAGER,
    "오너": OWNER,
    "AI 에이전트": DATA_AGENT,
}
MATRIX_OFFICES = {"라운지": LOUNGE, "강의실": COURSE, "자료실": ARCHIVE, "개발팀": DEV, "영업팀": SALES, "경영실": MGMT, "오너룸": OWNER_ROOM}
# 각 칸: 사무실 보기(view) 허용 여부
VIEW_MATRIX = {
    "일반 사용자": {"라운지": True, "강의실": True, "자료실": True, "개발팀": True, "영업팀": False, "경영실": False, "오너룸": False},
    "교육 참여자": {"라운지": True, "강의실": True, "자료실": True, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
    "외부 방문자": {"라운지": True, "강의실": True, "자료실": True, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
    "관리자": {"라운지": True, "강의실": True, "자료실": True, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
    "부서장": {"라운지": True, "강의실": True, "자료실": True, "개발팀": True, "영업팀": False, "경영실": False, "오너룸": False},
    "오너": {"라운지": True, "강의실": True, "자료실": True, "개발팀": True, "영업팀": True, "경영실": True, "오너룸": True},
    "AI 에이전트": {"라운지": False, "강의실": False, "자료실": False, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
}


@pytest.mark.parametrize("name", list(PRINCIPALS))
def test_seven_principal_view_matrix(name):
    principal = PRINCIPALS[name]
    actual = {office: authz.can_act(principal, "view", ref, NOW) for office, ref in MATRIX_OFFICES.items()}
    assert actual == VIEW_MATRIX[name]


@pytest.mark.parametrize(
    ("name", "role", "office", "allowed"),
    [
        # 아무도 자기 등급 이상은 부여할 수 없다
        ("일반 사용자", "team_member", DEV, False),
        ("교육 참여자", "education_member", COURSE, False),
        ("외부 방문자", "external_guest", LOUNGE, False),
        ("AI 에이전트", "team_member", SALES, False),
        ("부서장", "department_manager", DEV, False),
        ("관리자", "administrator", None, False),
        # 3F 구성원 위임은 오너만 (P1·P2)
        ("부서장", "team_member", DEV, False),
        ("관리자", "department_manager", SALES, False),
        ("오너", "team_member", DEV, True),
        # 정상 위임
        ("오너", "administrator", None, True),
    ],
)
def test_seven_principal_delegation_matrix(name, role, office, allowed):
    scope_type = "global" if role == "administrator" else "office"
    decision = authz.check_grant(
        PRINCIPALS[name], role_key=role, scope_type=scope_type, scope_floor=None, office=office,
        expires_at=LATER, mode="delegate", now=NOW, target_principal_id="someone-else",
    )
    assert decision.allowed is allowed


def test_agent_does_not_inherit_human_permissions():
    # 같은 사무실 부서장과 같은 사무실에 배정되어도 에이전트는 allowed_actions 밖의 행동을 못 한다
    agent_in_course = agent(office_assignment("ai_agent", COURSE, allowed_actions=("view",)))
    assert authz.can_act(agent_in_course, "view", COURSE, NOW)
    for action in ("enter", "update", "delete", "invite", "delegate", "download"):
        assert not authz.can_act(agent_in_course, action, COURSE, NOW)
    # 3F 사무실 배정 에이전트는 view도 못 한다 (P2)
    assert not authz.can_act(agent(office_assignment("ai_agent", DEV, allowed_actions=("view",))), "view", DEV, NOW)
    assert not authz.can_act(agent_in_course, "view", LOUNGE, NOW)  # 라운지 공개 기능도 사람만
    # 사람 주체에 ai_agent 배정이 섞여 있어도 효력이 없다 (배정 없는 로그인 사용자처럼 공용 층만)
    assert authz.accessible_floors(user(office_assignment("ai_agent", DEV, allowed_actions=("view",))), NOW) == {1, 2}
    assert not authz.can_act(user(office_assignment("ai_agent", DEV, allowed_actions=("view",))), "view", DEV, NOW)



# ---------------------------------------------------------------- 4·5층 보안 경계 회귀 (2026-12-25 점검)
@pytest.mark.parametrize("principal", [ADMIN, ADMIN_F2, DEPT_MANAGER, TEAM_LEADER, TEAM_MEMBER, EDU_MEMBER, GUEST, user()])
def test_no_non_owner_human_reaches_owner_floor_or_admin(principal):
    assert not authz.can_enter_floor(principal, 5, NOW)
    assert not authz.can_access_admin(principal, NOW)
    assert not authz.is_owner(principal, NOW)


def test_agent_never_inherits_owner_powers():
    # 에이전트에게 owner 배정이 잘못 들어가도 오너 판정·관리자 화면·5층은 열리지 않는다
    fake_owner_agent = agent(RoleAssignment("own-a", "owner", "global"))
    assert not authz.is_owner(fake_owner_agent, NOW)
    assert not authz.can_access_admin(fake_owner_agent, NOW)
    assert authz.accessible_floors(fake_owner_agent, NOW) == set()


def test_human_with_agent_role_gains_no_floor():
    # 사람에게 ai_agent 배정이 붙어도 그 배정으로는 어떤 층도 열리지 않는다 (이름·배정만으로 에이전트 행세 불가).
    # 공용 층(1·2F)은 배정과 무관하게 열린다
    assert authz.accessible_floors(user(floor_assignment("ai_agent", 3), floor_assignment("ai_agent", 4), floor_assignment("ai_agent", 5)), NOW) == {1, 2}


def test_scoped_agent_stays_in_its_scope():
    assert authz.accessible_floors(DATA_AGENT, NOW) == set()  # 3F 배정은 효력이 없다 (P2)
    assert authz.accessible_floors(agent(office_assignment("ai_agent", COURSE, allowed_actions=("view",))), NOW) == {2}
    assert not authz.can_enter_floor(DATA_AGENT, 4, NOW)
    assert not authz.can_enter_floor(DATA_AGENT, 5, NOW)
    assert authz.accessible_floors(OWNER_AGENT, NOW) == {4}
    assert not authz.can_enter_floor(OWNER_AGENT, 5, NOW)
    assert not authz.can_access_admin(OWNER_AGENT, NOW)


# ---------------------------------------------------------------- 확정 정책 (2026-12-25): 1·2F 공용, 4·5F 오너 전용
@pytest.mark.parametrize("status", ["suspended", "left"])
def test_suspended_or_left_people_get_no_public_floor(status):
    principal = user(status=status)
    assert authz.accessible_floors(principal, NOW) == set()
    assert not authz.can_act(principal, "view", MEMBER_LOUNGE, NOW)


def test_admin_roles_cannot_manage_or_grant_on_fourth_floor():
    assert not authz.can_manage_floor(ADMIN, 4, NOW)
    assert not authz.can_manage_floor(user(floor_assignment("administrator", 4)), 4, NOW)
    assert not grant(ADMIN, "department_manager", office=MGMT).allowed
    # 4F 층 관리자 배정은 오너도 새로 만들 수 없다 (4F는 관리자 역할로 열리지 않으므로)
    assert not grant(OWNER, "administrator", scope_type="floor", scope_floor=4).allowed
    # 3F 층 관리자 배정도 만들 수 없다 (관리자 역할로 3F가 열리지 않으므로, P2)
    assert not grant(OWNER, "administrator", scope_type="floor", scope_floor=3).allowed
    assert grant(OWNER, "administrator", scope_type="floor", scope_floor=2).allowed


def test_public_floor_office_rule_is_limited_to_public_floors():
    newcomer = user()
    for office in (COURSE, ARCHIVE, MEMBER_LOUNGE, LOUNGE):
        assert authz.can_act(newcomer, "view", office, NOW)
    for office in (DEV, SALES, MGMT, OWNER_ROOM):
        assert not authz.can_act(newcomer, "view", office, NOW)
    # 닫힌(비활성) 2F 공간은 공용이 아니다 (관리자만)
    assert not authz.can_act(newcomer, "view", OfficeRef("closed_course", 2, "lecture_room", is_active=False), NOW)
    # 공개 종류라도 공용 층이 아니면 열리지 않는다
    assert not authz.can_act(newcomer, "view", OfficeRef("odd", 3, "collaboration_room"), NOW)
    # 에이전트는 공용 층 규칙을 받지 않는다
    assert not authz.can_act(DATA_AGENT, "view", MEMBER_LOUNGE, NOW)
    assert not authz.can_enter_floor(agent(), 1, NOW)
