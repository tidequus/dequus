"""권한 판정 단위 테스트 (DB 없음). 기대값 근거: design/hq/phase1-design.md 4장."""

from datetime import datetime, timedelta, timezone

import pytest

from backend.shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef, RoleAssignment
from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)
LATER = NOW + timedelta(days=30)

LOUNGE = OfficeRef("lounge", 1, "lounge")
COURSE = OfficeRef("course", 2, "lecture_room")
ARCHIVE = OfficeRef("archive", 2, "archive")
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
OWNER_AGENT = agent(floor_assignment("ai_agent", 5, allowed_actions=("enter", "view", "download")))


# ---------------------------------------------------------------- 층 출입 (4.2)
@pytest.mark.parametrize(
    ("principal", "floors"),
    [
        (OWNER, {1, 2, 3, 4, 5}),
        (ADMIN, {1, 2, 3, 4}),
        (ADMIN_F2, {1, 2}),
        (DEPT_MANAGER, {1, 3, 4}),
        (TEAM_LEADER, {1, 3}),
        (TEAM_MEMBER, {1, 3}),
        (EDU_MEMBER, {1, 2}),
        (GUEST, {1}),
        (DATA_AGENT, {3}),
        (OWNER_AGENT, {5}),
        (user(), set()),  # 배정이 없는 로그인 사용자(신규 가입자)는 모든 층이 잠긴다
    ],
)
def test_accessible_floors_match_policy_table(principal, floors):
    assert authz.accessible_floors(principal, NOW) == floors


@pytest.mark.parametrize(
    ("principal", "expected"),
    [
        (OWNER, True),
        (ADMIN, False),  # 관리자·부서 책임자는 /admin 대신 4F 관리 화면을 쓴다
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
    # 효력 없는 배정은 무시되어 배정 없는 로그인 사용자와 같다 (모든 층 잠김)
    assert authz.accessible_floors(user(assignment), NOW) == set()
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
def test_account_without_role_is_locked_everywhere(principal):
    assert authz.accessible_floors(principal, NOW) == set()
    assert not authz.can_act(principal, "view", DEV, NOW)
    for action in ("enter", "view", "create", "update", "delete", "invite", "delegate", "download"):
        assert not authz.can_act(principal, action, LOUNGE, NOW)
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
        (DEPT_MANAGER, "view", MGMT, True),
        (DEPT_MANAGER, "update", MGMT, False),
        (DEPT_MANAGER, "view", SALES, False),
        (EDU_MEMBER, "view", COURSE, True),
        (EDU_MEMBER, "view", ARCHIVE, False),
        (EDU_MEMBER, "view", DEV, False),
        (GUEST, "create", LOUNGE, True),
        (GUEST, "update", LOUNGE, False),
        (GUEST, "view", COURSE, False),
        (TEAM_MEMBER, "create", LOUNGE, True),
        (ADMIN, "delete", SALES, True),
        (ADMIN, "view", OWNER_ROOM, False),
        (ADMIN_F2, "view", ARCHIVE, True),
        (ADMIN_F2, "view", DEV, False),
        (OWNER, "delete", OWNER_ROOM, True),
        (DATA_AGENT, "view", SALES, True),
        (DATA_AGENT, "update", SALES, False),
        (DATA_AGENT, "view", LOUNGE, False),
        (OWNER_AGENT, "download", OWNER_ROOM, True),
        (OWNER_AGENT, "delete", OWNER_ROOM, False),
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
    assert authz.can_act(ADMIN, "view", CLOSED_DEV, NOW)
    assert authz.can_act(ADMIN, "update", CLOSED_DEV, NOW)
    assert not authz.can_act(ADMIN, "create", CLOSED_DEV, NOW)
    member = user(office_assignment("team_member", CLOSED_DEV))
    assert not authz.can_act(member, "view", CLOSED_DEV, NOW)


def test_can_manage_floor():
    assert authz.can_manage_floor(OWNER, 5, NOW)
    assert authz.can_manage_floor(ADMIN, 3, NOW)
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
    assert grant(ADMIN, "department_manager", office=SALES).allowed
    assert grant(ADMIN, "external_guest", office=LOUNGE).allowed
    assert grant(ADMIN_F2, "education_member", scope_type="floor", scope_floor=2).allowed


def test_admin_cannot_grant_admin_agent_or_owner_floor():
    assert not grant(ADMIN, "administrator", scope_type="global", office=None).allowed
    assert not grant(ADMIN, "ai_agent", office=SALES).allowed
    assert not grant(ADMIN, "ai_agent", scope_type="floor", scope_floor=5).allowed
    assert not grant(ADMIN_F2, "department_manager", office=SALES).allowed


def test_owner_only_rules():
    assert grant(OWNER, "ai_agent", scope_type="floor", scope_floor=5).allowed
    assert grant(OWNER, "administrator", scope_type="global").allowed
    assert not grant(OWNER, "owner", scope_type="global").allowed


def test_department_manager_grants_only_in_own_office():
    assert grant(DEPT_MANAGER, "team_leader", office=DEV).allowed
    assert not grant(DEPT_MANAGER, "team_leader", office=SALES).allowed
    assert not grant(DEPT_MANAGER, "department_manager", office=DEV).allowed
    assert not grant(DEPT_MANAGER, "external_guest", office=LOUNGE).allowed


def test_team_leader_invite_needs_approval_and_cannot_delegate():
    decision = grant(TEAM_LEADER, "team_member", office=DEV, mode="invite")
    assert decision.allowed and decision.needs_approval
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
    assert not grant(limited, "team_member", office=DEV, expires_at=None).allowed
    assert not grant(limited, "team_member", office=DEV, expires_at=LATER).allowed
    assert grant(limited, "team_member", office=DEV, expires_at=NOW + timedelta(days=3)).allowed


def test_agents_cannot_grant():
    assert not grant(OWNER_AGENT, "team_member", office=DEV).allowed


def test_approve_and_revoke():
    assert authz.can_approve_invitation(DEPT_MANAGER, "team_member", DEV, 3, NOW)
    assert not authz.can_approve_invitation(TEAM_LEADER, "team_member", DEV, 3, NOW)
    member_assignment = office_assignment("team_member", DEV)
    assert authz.can_revoke(DEPT_MANAGER, member_assignment, "tm", DEV, NOW)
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
    "일반 사용자": {"라운지": True, "강의실": False, "자료실": False, "개발팀": True, "영업팀": False, "경영실": False, "오너룸": False},
    "교육 참여자": {"라운지": True, "강의실": True, "자료실": False, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
    "외부 방문자": {"라운지": True, "강의실": False, "자료실": False, "개발팀": False, "영업팀": False, "경영실": False, "오너룸": False},
    "관리자": {"라운지": True, "강의실": True, "자료실": True, "개발팀": True, "영업팀": True, "경영실": True, "오너룸": False},
    "부서장": {"라운지": True, "강의실": False, "자료실": False, "개발팀": True, "영업팀": False, "경영실": True, "오너룸": False},
    "오너": {"라운지": True, "강의실": True, "자료실": True, "개발팀": True, "영업팀": True, "경영실": True, "오너룸": True},
    "AI 에이전트": {"라운지": False, "강의실": False, "자료실": False, "개발팀": False, "영업팀": True, "경영실": False, "오너룸": False},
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
        # 정상 위임
        ("부서장", "team_member", DEV, True),
        ("관리자", "department_manager", SALES, True),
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
    agent_in_dev = agent(office_assignment("ai_agent", DEV, allowed_actions=("view",)))
    assert authz.can_act(agent_in_dev, "view", DEV, NOW)
    for action in ("enter", "update", "delete", "invite", "delegate", "download"):
        assert not authz.can_act(agent_in_dev, action, DEV, NOW)
    assert not authz.can_act(agent_in_dev, "view", LOUNGE, NOW)  # 라운지 공개 기능도 사람만
    # 사람 주체에 ai_agent 배정이 섞여 있어도 효력이 없다 (배정 없는 로그인 사용자처럼 모든 층 잠김)
    assert authz.accessible_floors(user(office_assignment("ai_agent", DEV, allowed_actions=("view",))), NOW) == set()
    assert not authz.can_act(user(office_assignment("ai_agent", DEV, allowed_actions=("view",))), "view", DEV, NOW)

