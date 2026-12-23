import urllib.parse

from ....use_cases.ports.hq_repository_port import HqRepositoryPort

try:
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import ASSIGNMENT_SELECT, eq, rest_json, rpc_json
except ImportError:
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import ASSIGNMENT_SELECT, eq, rest_json, rpc_json

OFFICE_SELECT = "id,floor_number,office_key,name,office_type,capacity,guest_capacity,is_active,sort_order"
INVITATION_SELECT = (
    "id,email,role_key,scope_type,scope_floor,scope_office_id,access_starts_at,access_expires_at,"
    "link_expires_at,max_uses,use_count,status,invited_by,approved_by,created_at"
)


def in_list(values: list[str]) -> str:
    quoted = ",".join(urllib.parse.quote(str(value), safe="-") for value in values)
    return f"in.({quoted})"


def first(rows: list | dict) -> dict | None:
    if isinstance(rows, list):
        return rows[0] if rows else None
    return rows or None


class SupabaseHqRepository(HqRepositoryPort):
    """서비스 키로 가상 본사 테이블을 읽고, 변경은 hq_* 트랜잭션 함수로만 한다.
    권한 판정은 HqInteractor가 먼저 끝낸 뒤에만 호출한다."""

    def __init__(self):
        pass

    # ------------------------------------------------------------------ 조회
    def list_offices(self, floor_number: int) -> list[dict]:
        return rest_json("GET", f"offices?select={OFFICE_SELECT}&floor_number={eq(floor_number)}&order=sort_order.asc,name.asc")

    def get_office_by_key(self, office_key: str) -> dict | None:
        return first(rest_json("GET", f"offices?select={OFFICE_SELECT}&office_key={eq(office_key)}"))

    def get_offices_by_ids(self, office_ids: list[str]) -> list[dict]:
        if not office_ids:
            return []
        return rest_json("GET", f"offices?select={OFFICE_SELECT}&id={in_list(office_ids)}")

    def list_office_assignments(self, office_ids: list[str]) -> list[dict]:
        if not office_ids:
            return []
        return rest_json(
            "GET",
            f"role_assignments?select=principal_type,principal_id,{ASSIGNMENT_SELECT}"
            f"&scope_office_id={in_list(office_ids)}&revoked_at=is.null",
        )

    def get_profiles(self, user_ids: list[str]) -> list[dict]:
        if not user_ids:
            return []
        return rest_json("GET", f"profiles?select=user_id,display_name,character_name,job_title,public_bio,status&user_id={in_list(user_ids)}")

    def list_presence(self, floor_number: int, since: str) -> list[dict]:
        return rest_json(
            "GET",
            f"hq_presence?select=user_id,presence_id,x,y,updated_at&floor_number={eq(floor_number)}&updated_at=gte.{urllib.parse.quote(since, safe='')}",
        )

    def list_owner_assignments(self, user_ids: list[str]) -> list[dict]:
        if not user_ids:
            return []
        return rest_json(
            "GET",
            f"role_assignments?select=principal_id,{ASSIGNMENT_SELECT}"
            f"&principal_type=eq.user&role_key=eq.owner&principal_id={in_list(user_ids)}&revoked_at=is.null",
        )

    def list_active_profiles(self) -> list[dict]:
        return rest_json("GET", "profiles?select=user_id,character_name,job_title,status&status=eq.active&order=created_at.asc&limit=500")

    def get_agents(self, agent_ids: list[str]) -> list[dict]:
        if not agent_ids:
            return []
        return rest_json("GET", f"agents?select=id,agent_code,display_name,status&id={in_list(agent_ids)}")

    def list_active_characters(self, principal_ids: list[str]) -> list[dict]:
        if not principal_ids:
            return []
        rows = rest_json(
            "GET",
            "character_assignments?select=principal_type,principal_id,characters(line,base_key,layers)"
            f"&unassigned_at=is.null&principal_id={in_list(principal_ids)}",
        )
        return [
            {"principal_type": row["principal_type"], "principal_id": row["principal_id"], **(row.get("characters") or {})}
            for row in rows
        ]

    def get_role_assignment(self, assignment_id: str) -> dict | None:
        return first(rest_json("GET", f"role_assignments?select=principal_type,principal_id,{ASSIGNMENT_SELECT}&id={eq(assignment_id)}"))

    def get_invitation(self, invitation_id: str) -> dict | None:
        return first(rest_json("GET", f"invitations?select={INVITATION_SELECT}&id={eq(invitation_id)}"))

    def get_invitation_by_token_hash(self, token_hash: str) -> dict | None:
        return first(rest_json("GET", f"invitations?select={INVITATION_SELECT}&token_hash={eq(token_hash)}"))

    def list_invitations(self) -> list[dict]:
        return rest_json("GET", f"invitations?select={INVITATION_SELECT}&order=created_at.desc&limit=200")

    def list_audit_logs(self, limit: int) -> list[dict]:
        return rest_json(
            "GET",
            "audit_logs?select=id,occurred_at,actor_type,actor_id,action,resource_type,resource_id,floor_number,result,detail"
            f"&order=occurred_at.desc&limit={int(limit)}",
        )

    # ------------------------------------------------------------------ 변경 (트랜잭션 함수)
    def create_office(self, row: dict, audit: dict) -> dict:
        return rpc_json("hq_create_office", {"p_office": row, "p_audit": audit})

    def update_office(self, office_id: str, fields: dict, audit: dict) -> dict:
        return rpc_json("hq_update_office", {"p_office_id": office_id, "p_fields": fields, "p_audit": audit})

    def create_invitation(self, row: dict, audit: dict) -> dict:
        return rpc_json("hq_create_invitation", {"p_invitation": row, "p_audit": audit})

    def approve_invitation(self, invitation_id: str, approved_by: str, audit: dict) -> dict:
        return rpc_json("hq_approve_invitation", {"p_invitation_id": invitation_id, "p_approved_by": approved_by, "p_audit": audit})

    def revoke_invitation(self, invitation_id: str, revoked_by: str, audit: dict) -> dict:
        return rpc_json("hq_revoke_invitation", {"p_invitation_id": invitation_id, "p_revoked_by": revoked_by, "p_audit": audit})

    def accept_invitation(self, invitation_id: str, expected_use_count: int, user_id: str, display_name: str | None, audit: dict) -> dict:
        return rpc_json(
            "hq_accept_invitation",
            {
                "p_invitation_id": invitation_id,
                "p_expected_use_count": expected_use_count,
                "p_user_id": user_id,
                "p_display_name": display_name,
                "p_audit": audit,
            },
        )

    def grant_role(self, row: dict, audit: dict) -> dict:
        return rpc_json("hq_grant_role", {"p_assignment": row, "p_audit": audit})

    def revoke_role(self, assignment_id: str, revoked_by: str, audit: dict) -> dict:
        return rpc_json("hq_revoke_role", {"p_assignment_id": assignment_id, "p_revoked_by": revoked_by, "p_audit": audit})

    def set_character_name(self, user_id: str, character_name: str, audit: dict) -> dict:
        return rpc_json("hq_set_character_name", {"p_user_id": user_id, "p_character_name": character_name, "p_audit": audit})

    def set_job_title(self, user_id: str, job_title: str | None, audit: dict) -> dict:
        return rpc_json("hq_set_job_title", {"p_user_id": user_id, "p_job_title": job_title, "p_audit": audit})

    def replace_character(self, principal_type: str, principal_id: str, character: dict, assigned_by: str, audit: dict | None) -> dict:
        return rpc_json(
            "hq_replace_character",
            {
                "p_principal_type": principal_type,
                "p_principal_id": principal_id,
                "p_character": character,
                "p_assigned_by": assigned_by,
                "p_audit": audit,
            },
        )

    def upsert_presence(self, user_id: str, floor_number: int, x: float, y: float, updated_at: str) -> None:
        rest_json(
            "POST",
            "hq_presence?on_conflict=user_id",
            body={"user_id": user_id, "floor_number": floor_number, "x": x, "y": y, "updated_at": updated_at},
            prefer="resolution=merge-duplicates,return=minimal",
            ok=(200, 201, 204),
        )

    def mark_invitation_expired(self, invitation_id: str) -> None:
        rest_json(
            "PATCH",
            f"invitations?id={eq(invitation_id)}&status=eq.pending",
            body={"status": "expired"},
            prefer="return=minimal",
            ok=(200, 204),
        )
