import urllib.parse
from datetime import datetime

from ....use_cases.ports.office_repository_port import OfficeRepositoryPort

try:
    from shared.authz.adapter.outbound.mapper.authz_mapper import parse_timestamp
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import eq, rest_json
except ImportError:
    from backend.shared.authz.adapter.outbound.mapper.authz_mapper import parse_timestamp
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import eq, rest_json


def in_list(values: list[str] | tuple[str, ...]) -> str:
    return "in.(" + ",".join(urllib.parse.quote(str(value), safe="-_") for value in values) + ")"


def first(rows: list | dict) -> dict | None:
    if isinstance(rows, list):
        return rows[0] if rows else None
    return rows or None


class SupabaseOfficeRepository(OfficeRepositoryPort):
    """서비스 키로 회원 공개 정보만 읽는다. 입장 판정은 OfficeInteractor가 먼저 끝낸 뒤에만 호출한다."""

    def __init__(self):
        pass

    def get_profile(self, user_id: str) -> dict | None:
        return first(rest_json("GET", f"profiles?select=character_name,job_title,status&user_id={eq(user_id)}"))

    def get_character(self, user_id: str) -> dict | None:
        row = first(rest_json(
            "GET",
            "character_assignments?select=characters(line,base_key,layers)"
            f"&unassigned_at=is.null&principal_type=eq.user&principal_id={eq(user_id)}",
        ))
        return (row or {}).get("characters") or None

    def list_team_offices(self, floor_number: int, office_type: str, office_keys: tuple[str, ...]) -> list[dict]:
        rows = rest_json(
            "GET",
            f"offices?select=id,name,office_key&floor_number={eq(floor_number)}&office_type={eq(office_type)}"
            f"&is_active=is.true&office_key={in_list(office_keys)}",
        )
        return [{"id": str(row["id"]), "name": row["name"], "office_key": row["office_key"]} for row in rows] if isinstance(rows, list) else []

    def list_office_occupants(self, office_ids: list[str], role_keys: tuple[str, ...], now: datetime) -> dict[str, str]:
        if not office_ids:
            return {}
        rows = rest_json(
            "GET",
            "role_assignments?select=principal_id,scope_office_id,starts_at,expires_at"
            f"&principal_type=eq.user&revoked_at=is.null&role_key={in_list(role_keys)}"
            f"&scope_office_id={in_list(office_ids)}&order=created_at.asc",
        )
        live = [
            row for row in (rows if isinstance(rows, list) else [])
            if (parse_timestamp(row.get("starts_at")) or now) <= now and (row.get("expires_at") is None or (parse_timestamp(row["expires_at"]) or now) > now)
        ]
        if not live:
            return {}
        user_ids = list(dict.fromkeys(str(row["principal_id"]) for row in live))
        profiles = rest_json("GET", f"profiles?select=user_id,character_name&status=eq.active&user_id={in_list(user_ids)}")
        names = {str(p["user_id"]): p.get("character_name") or "" for p in (profiles if isinstance(profiles, list) else [])}
        occupants: dict[str, str] = {}
        for row in live:
            office_id, user_id = str(row["scope_office_id"]), str(row["principal_id"])
            if office_id not in occupants and user_id in names:
                occupants[office_id] = names[user_id] or "회원"
        return occupants

    def write_audit(self, row: dict) -> None:
        rest_json("POST", "audit_logs", body=row, prefer="return=minimal", ok=(201, 204))
