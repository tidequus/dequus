from dataclasses import dataclass, field
from datetime import datetime


@dataclass(frozen=True)
class RoleAssignment:
    """role_assignments 한 줄. scope_office_*는 배정된 사무실의 정보(조인 결과)."""

    id: str
    role_key: str
    scope_type: str
    scope_floor: int | None = None
    scope_office_id: str | None = None
    scope_office_floor: int | None = None
    scope_office_type: str | None = None
    allowed_actions: tuple[str, ...] = ()
    starts_at: datetime | None = None
    expires_at: datetime | None = None
    revoked_at: datetime | None = None

    def is_active(self, now: datetime) -> bool:
        """시작 시각이 지났고, 만료 전이고, 회수되지 않은 배정만 유효하다."""
        if self.revoked_at is not None:
            return False
        if self.starts_at is not None and now < self.starts_at:
            return False
        return self.expires_at is None or now < self.expires_at


@dataclass(frozen=True)
class OfficeRef:
    """권한 판정에 필요한 사무실 정보."""

    id: str
    floor_number: int
    office_type: str
    is_active: bool = True


@dataclass(frozen=True)
class AuthzEntity:
    """인증된 권한 주체(사람 또는 AI 에이전트)와 배정 목록."""

    principal_type: str
    principal_id: str
    status: str
    email: str | None = None
    assignments: tuple[RoleAssignment, ...] = field(default_factory=tuple)

    def active_assignments(self, now: datetime) -> list[RoleAssignment]:
        if self.status != "active":
            return []
        return [assignment for assignment in self.assignments if assignment.is_active(now)]
