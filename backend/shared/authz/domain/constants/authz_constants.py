class AuthzConstants:
    """가상 본사 권한 정책의 고정값. 근거: design/hq/phase1-design.md 3·4장."""

    ROLE_RANK: dict[str, int] = {
        "owner": 100,
        "administrator": 80,
        "department_manager": 60,
        "team_leader": 40,
        "team_member": 20,
        "education_member": 15,
        "external_guest": 5,
    }
    ROLE_KEYS: tuple[str, ...] = (*ROLE_RANK.keys(), "ai_agent")

    ACTIONS: tuple[str, ...] = ("enter", "view", "create", "update", "delete", "download", "invite", "delegate")
    # 에이전트에게 줄 수 있는 행동 (초대·위임은 줄 수 없다)
    AGENT_ACTIONS: tuple[str, ...] = ("enter", "view", "create", "update", "delete", "download")

    FLOOR_NUMBERS: tuple[int, ...] = (1, 2, 3, 4, 5)
    OWNER_FLOOR = 5
    LOUNGE_FLOOR = 1
    MANAGEMENT_FLOOR = 4
    # 관리자가 들어가고 관리하는 층. 3F는 빠진다: 3F = 오너 + 승인된 사람 구성원 최대 4명
    # (design/hq/3f-headquarters-redesign-plan.md 2.1 P1·P2, 관리자 지위로는 3F에 들어가지 못한다)
    ADMIN_FLOORS: tuple[int, ...] = (1, 2)
    # 3F Team Headquarters: 오너가 직접 승인한 사람만. 에이전트는 들어가지 못하고, 구성원 관리는 오너만 한다
    TEAM_FLOOR = 3
    # 오너를 뺀 3F 구성원 최대 인원 (오너 포함 5명)
    TEAM_MEMBER_LIMIT = 4
    # 로그인한 사람이면 배정이 없어도 들어가는 공용 층 (1F 로비, 2F Education & Career Center 전체)
    PUBLIC_FLOORS: tuple[int, ...] = (1, 2)
    # 사람은 오너만 들어가는 층. 관리자·부서 책임자 역할로도 열리지 않는다
    OWNER_ONLY_FLOORS: tuple[int, ...] = (4, 5)
    # 에이전트가 배정될 수도, 들어갈 수도 없는 층: 3F(오너가 승인한 사람만), 5F(오너 혼자만, 2026-12-26 오너 확정)
    NO_AGENT_FLOORS: tuple[int, ...] = (3, 5)
    # 공용 층에 들어갈 수 없는 계정 상태 (프로필이 없는 로그인 사용자는 "none")
    BLOCKED_STATUSES: tuple[str, ...] = ("suspended", "left")

    # 역할마다 허용되는 사무실 종류 (scope_type = office)
    OFFICE_TYPES_BY_ROLE: dict[str, tuple[str, ...]] = {
        "department_manager": ("department", "project"),
        "team_leader": ("department", "project"),
        "team_member": ("department", "project"),
        "education_member": ("lecture_room", "project_room", "collaboration_room", "archive"),
        "external_guest": ("lounge",),
    }

    # 사무실 안에서 역할별로 허용되는 행동 (자기 사무실 범위)
    OFFICE_ACTIONS_BY_ROLE: dict[str, tuple[str, ...]] = {
        "department_manager": ("enter", "view", "create", "update", "delete", "download", "invite", "delegate"),
        "team_leader": ("enter", "view", "create", "update", "download", "invite"),
        "team_member": ("enter", "view", "create", "download"),
        "education_member": ("enter", "view", "create", "download"),
    }
    LOUNGE_ACTIONS: tuple[str, ...] = ("enter", "view", "create")

    # 위임·초대로 줄 수 있는 역할 (부여자 역할 → 대상 역할)
    GRANTABLE_ROLES: dict[str, tuple[str, ...]] = {
        "administrator": ("department_manager", "team_leader", "team_member", "education_member", "external_guest"),
        "department_manager": ("team_leader", "team_member"),
    }
    # 팀장은 팀원 초대 "요청"만 할 수 있다 (승인 필요)
    TEAM_LEADER_INVITABLE_ROLES: tuple[str, ...] = ("team_member",)
    # 오너만 부여할 수 있는 역할
    OWNER_ONLY_ROLES: tuple[str, ...] = ("administrator", "ai_agent")

    def __init__(self):
        pass
