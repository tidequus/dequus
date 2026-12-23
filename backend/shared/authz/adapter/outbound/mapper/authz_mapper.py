from datetime import datetime

from ....domain.entities.authz_entity import RoleAssignment


def parse_timestamp(value: str | None) -> datetime | None:
    """Supabase timestamptz 문자열 → 시간대가 있는 datetime."""
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


class AuthzMapper:
    """role_assignments 행(dict) → RoleAssignment."""

    def __init__(self):
        pass

    def to_assignment(self, row: dict) -> RoleAssignment:
        office = row.get("offices") or {}
        return RoleAssignment(
            id=str(row["id"]),
            role_key=row["role_key"],
            scope_type=row["scope_type"],
            scope_floor=row.get("scope_floor"),
            scope_office_id=row.get("scope_office_id"),
            scope_office_floor=office.get("floor_number"),
            scope_office_type=office.get("office_type"),
            allowed_actions=tuple(row.get("allowed_actions") or ()),
            starts_at=parse_timestamp(row.get("starts_at")),
            expires_at=parse_timestamp(row.get("expires_at")),
            revoked_at=parse_timestamp(row.get("revoked_at")),
        )
