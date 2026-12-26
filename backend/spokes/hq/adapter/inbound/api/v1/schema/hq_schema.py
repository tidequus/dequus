from datetime import datetime
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field

RoleKey = Literal[
    "owner",
    "administrator",
    "department_manager",
    "team_leader",
    "team_member",
    "education_member",
    "external_guest",
    "ai_agent",
]
GrantableRoleKey = Literal[
    "administrator", "department_manager", "team_leader", "team_member", "education_member", "external_guest", "ai_agent"
]
InvitableRoleKey = Literal["department_manager", "team_leader", "team_member", "education_member", "external_guest"]
OfficeType = Literal[
    "lounge", "lecture_room", "project_room", "collaboration_room", "archive", "department", "project", "management", "owner_room"
]
AgentAction = Literal["enter", "view", "create", "update", "delete", "download"]
OFFICE_KEY_PATTERN = r"^[a-z0-9_]{2,50}$"
UUID_PATTERN = r"^[0-9a-fA-F-]{36}$"


# ---------------------------------------------------------------- 로그인 세션
class SessionCreateRequest(BaseModel):
    access_token: str = Field(min_length=20, max_length=4096)


class SessionResponse(BaseModel):
    ok: bool
    expires_in: int


# ---------------------------------------------------------------- 캐릭터
class SimplifiedLayers(BaseModel):
    color_variant: Literal["sky", "mint", "lavender", "peach", "cream"]
    expression: Literal["smile", "joy", "wink", "calm"]
    accessory: Literal["none", "glasses", "ribbon", "headset", "cap"]
    prop: Literal["none", "laptop", "book", "coffee"]


class CharacterSpec(BaseModel):
    line: Literal["official", "simplified"]
    base_key: Literal["yongi", "mari", "dragon", "horse"]
    layers: dict[str, str]


class MyCharacterUpdateRequest(BaseModel):
    base_key: Literal["dragon", "horse"]
    layers: SimplifiedLayers


class CharacterFigureUpdateRequest(BaseModel):
    """회원이 고르는 공식 캐릭터 그림 (장식 없음). 대상은 언제나 요청한 본인이다."""

    figure: Literal["mari", "dragon"]


class CharacterNameUpdateRequest(BaseModel):
    character_name: str = Field(min_length=1, max_length=40)


class CharacterNameResponse(BaseModel):
    character_name: str


class PresenceUpdateRequest(BaseModel):
    """방 안 내 위치 (방 크기 3344x1200 안의 숫자만)."""

    x: float = Field(ge=0, le=3344, allow_inf_nan=False)
    y: float = Field(ge=0, le=1200, allow_inf_nan=False)


class PresenceItem(BaseModel):
    """같은 층 다른 접속자. 실명·이메일·user_id는 없다."""

    presence_id: str
    character_name: str
    job_title: str | None
    character: CharacterSpec | None
    is_owner: bool
    x: float
    y: float


class PresenceListResponse(BaseModel):
    items: list[PresenceItem]


class JobTitleUpdateRequest(BaseModel):
    """업무 역할(Architect·DBA·Developer·Operator·Publisher). 빈 값이나 null이면 미지정. 목록 검사는 서버 유스케이스(JobTitle)가 한다."""

    job_title: str | None = Field(default=None, max_length=40)


class JobTitleResponse(BaseModel):
    job_title: str | None


class MemberJobTitleItem(BaseModel):
    user_id: str
    character_name: str
    job_title: str | None
    is_me: bool


class MemberJobTitleListResponse(BaseModel):
    items: list[MemberJobTitleItem]


class CharacterAssignRequest(BaseModel):
    principal_type: Literal["user", "agent"]
    principal_id: str = Field(pattern=UUID_PATTERN)
    line: Literal["official", "simplified"]
    base_key: Literal["yongi", "mari", "dragon", "horse"]
    layers: SimplifiedLayers | None = None


# ---------------------------------------------------------------- 나·층·사무실
class RoleSummary(BaseModel):
    assignment_id: str
    role_key: RoleKey
    scope_type: Literal["global", "floor", "office"]
    scope_floor: int | None
    scope_office_key: str | None
    scope_office_name: str | None
    expires_at: datetime | None


class MeResponse(BaseModel):
    principal_id: str
    has_profile: bool
    status: Literal["active", "suspended", "left", "none"]
    display_name: str | None
    character_name: str | None
    job_title: str | None
    roles: list[RoleSummary]
    accessible_floors: list[int]
    current_floor: int | None
    can_access_admin: bool
    character: CharacterSpec | None


class FloorItem(BaseModel):
    floor_number: int
    floor_key: str
    name: str
    is_locked: bool


class FloorListResponse(BaseModel):
    items: list[FloorItem]


class MemberPublic(BaseModel):
    """다른 사람에게 보여도 되는 필드만. 이메일은 넣지 않는다."""

    principal_type: Literal["user", "agent"]
    character_name: str
    job_title: str | None
    character: CharacterSpec | None
    is_me: bool
    is_owner: bool


class OfficeItem(BaseModel):
    office_key: str
    floor_number: int
    name: str
    office_type: OfficeType
    is_active: bool
    is_locked: bool
    capacity: int | None
    guest_capacity: int | None
    member_count: int | None
    member_preview: list[MemberPublic]


class OfficeListResponse(BaseModel):
    floor_number: int
    can_manage: bool
    items: list[OfficeItem]


class OfficeDetailResponse(BaseModel):
    office: OfficeItem
    members: list[MemberPublic]


class OfficeCreateRequest(BaseModel):
    floor_number: int = Field(ge=1, le=5)
    office_key: str = Field(pattern=OFFICE_KEY_PATTERN)
    name: str = Field(min_length=1, max_length=40)
    office_type: OfficeType
    capacity: int | None = Field(default=None, gt=0)
    guest_capacity: int | None = Field(default=None, ge=0)
    sort_order: int = 0


class OfficeUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=40)
    capacity: int | None = Field(default=None, gt=0)
    guest_capacity: int | None = Field(default=None, ge=0)
    is_active: bool | None = None
    sort_order: int | None = None


# ---------------------------------------------------------------- 초대
class InvitationCreateRequest(BaseModel):
    email: str | None = Field(default=None, pattern=r"^[^@\s]+@[^@\s]+$", max_length=254)
    role_key: InvitableRoleKey
    scope_type: Literal["floor", "office"]
    scope_floor: int | None = Field(default=None, ge=1, le=4)
    scope_office_key: str | None = Field(default=None, pattern=OFFICE_KEY_PATTERN)
    access_starts_at: AwareDatetime | None = None
    access_expires_at: AwareDatetime | None = None
    link_valid_hours: int = Field(default=72, ge=1, le=720)
    max_uses: int = Field(default=1, ge=1, le=100)


class InvitationCreateResponse(BaseModel):
    invitation_id: str
    status: Literal["pending", "pending_approval"]
    invite_token: str = Field(description="초대 링크에 넣을 값. 이 응답에서 한 번만 보여 주고 서버에는 해시만 저장한다.")
    link_expires_at: datetime


class InvitationItem(BaseModel):
    invitation_id: str
    email: str | None
    role_key: InvitableRoleKey
    scope_type: Literal["floor", "office"]
    scope_floor: int | None
    scope_office_key: str | None
    status: Literal["pending_approval", "pending", "accepted", "revoked", "expired"]
    max_uses: int
    use_count: int
    link_expires_at: datetime
    access_expires_at: datetime | None
    created_at: datetime
    can_approve: bool


class InvitationListResponse(BaseModel):
    items: list[InvitationItem]


class InvitationAcceptRequest(BaseModel):
    invite_token: str = Field(min_length=20, max_length=200)
    display_name: str = Field(min_length=1, max_length=40)


class InvitationAcceptResponse(BaseModel):
    role_key: InvitableRoleKey
    scope_floor: int | None
    scope_office_key: str | None


# ---------------------------------------------------------------- 역할 배정
class RoleAssignmentCreateRequest(BaseModel):
    principal_type: Literal["user", "agent"]
    principal_id: str = Field(pattern=UUID_PATTERN)
    role_key: GrantableRoleKey
    scope_type: Literal["global", "floor", "office"]
    scope_floor: int | None = Field(default=None, ge=1, le=5)
    scope_office_key: str | None = Field(default=None, pattern=OFFICE_KEY_PATTERN)
    allowed_actions: list[AgentAction] | None = None
    starts_at: AwareDatetime | None = None
    expires_at: AwareDatetime | None = None


class RoleAssignmentItem(BaseModel):
    assignment_id: str
    principal_type: Literal["user", "agent"]
    principal_id: str
    character_name: str | None
    role_key: RoleKey
    scope_type: Literal["global", "floor", "office"]
    scope_floor: int | None
    scope_office_key: str | None
    allowed_actions: list[str]
    starts_at: datetime | None
    expires_at: datetime | None


class RoleAssignmentListResponse(BaseModel):
    items: list[RoleAssignmentItem]


class OkResponse(BaseModel):
    ok: bool


class TeamFloorRemovalResponse(BaseModel):
    revoked_count: int


# ---------------------------------------------------------------- 감사 로그
class AuditLogItem(BaseModel):
    audit_id: int
    occurred_at: datetime
    actor_type: str
    actor_id: str | None
    action: str
    resource_type: str | None
    resource_id: str | None
    floor_number: int | None
    result: str
    detail: dict


class AuditLogListResponse(BaseModel):
    items: list[AuditLogItem]
