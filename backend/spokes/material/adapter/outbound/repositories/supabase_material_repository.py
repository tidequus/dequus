import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

from ....domain.constants.material_constants import MaterialConstants as M
from ....use_cases.ports.material_repository_port import MaterialRepositoryPort

try:
    from shared.authz.adapter.outbound.mapper.authz_mapper import parse_timestamp
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import eq, require_env, rest_json
    from shared.authz.domain.entities.authz_error import AuthzStoreError
except ImportError:
    from backend.shared.authz.adapter.outbound.mapper.authz_mapper import parse_timestamp
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import eq, require_env, rest_json
    from backend.shared.authz.domain.entities.authz_error import AuthzStoreError

COLUMNS = (
    "id,title,description,work_area,guidance,visibility,shared_with,malware_scan,uploaded_by,created_at,updated_at,"
    "shared_at,withdrawn_at,storage_key,display_name,extension,detected_mime,size_bytes,sha256"
)
TEAM_ROLES = ("department_manager", "team_leader", "team_member")


def in_list(values: list[str] | tuple[str, ...]) -> str:
    return "in.(" + ",".join(urllib.parse.quote(str(value), safe="-_") for value in values) + ")"


def first(rows: list | dict) -> dict | None:
    if isinstance(rows, list):
        return rows[0] if rows else None
    return rows or None


def storage_request(method: str, storage_key: str, content: bytes | None = None, mime: str | None = None) -> tuple[int, bytes]:
    """비공개 버킷 호출 (서비스 키). 키는 서버가 만든 값만 쓴다. 응답 본문의 오류 내용은 밖으로 내보내지 않는다."""
    env = require_env("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY")
    service_key = env["SUPABASE_SERVICE_ROLE_KEY"]
    headers = {"apikey": service_key, "User-Agent": "dequus-backend/1.0"}
    if service_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {service_key}"
    if content is not None:
        headers.update({"Content-Type": mime or "application/octet-stream", "x-upsert": "false", "Cache-Control": "no-store"})
    path = urllib.parse.quote(storage_key, safe="/-")
    request = urllib.request.Request(
        f"{env['SUPABASE_URL'].rstrip('/')}/storage/v1/object/{M.BUCKET}/{path}", data=content, headers=headers, method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=20.0) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, b""
    except urllib.error.URLError as error:
        raise AuthzStoreError("파일 저장소에 연결할 수 없습니다.") from error


class SupabaseMaterialRepository(MaterialRepositoryPort):
    """hq_materials(RLS 켬, 정책 없음)와 비공개 버킷 hq-materials. 백엔드만 서비스 키로 다룬다 (설계 13장).

    테이블과 버킷은 Owner 승인 후 적용하는 마이그레이션으로 만든다. 그 전에는 호출이 실패해 503으로 끝난다.
    """

    def __init__(self):
        pass

    def list_materials(self) -> list[dict]:
        rows = rest_json("GET", f"hq_materials?select={COLUMNS}&order=created_at.desc&limit=200")
        return rows if isinstance(rows, list) else []

    def get_material(self, material_id: str) -> dict | None:
        return first(rest_json("GET", f"hq_materials?select={COLUMNS}&id={eq(material_id)}"))

    def create_material(self, row: dict) -> dict:
        saved = first(rest_json("POST", f"hq_materials?select={COLUMNS}", body=row, prefer="return=representation", ok=(201,)))
        if saved is None:
            raise AuthzStoreError("자료를 저장하지 못했습니다.")
        return saved

    def update_material(self, material_id: str, changes: dict) -> dict:
        saved = first(rest_json(
            "PATCH", f"hq_materials?select={COLUMNS}&id={eq(material_id)}", body=changes, prefer="return=representation",
        ))
        if saved is None:
            raise AuthzStoreError("자료를 고치지 못했습니다.")
        return saved

    def put_object(self, storage_key: str, content: bytes, mime: str) -> None:
        status, _ = storage_request("POST", storage_key, content, mime)
        if status not in (200, 201):
            raise AuthzStoreError(f"파일을 저장하지 못했습니다. (HTTP {status})")

    def get_object(self, storage_key: str) -> bytes | None:
        status, body = storage_request("GET", storage_key)
        if status in (400, 404):
            return None
        if status != 200:
            raise AuthzStoreError(f"파일을 읽지 못했습니다. (HTTP {status})")
        return body

    def list_team_members(self, now: datetime) -> list[dict]:
        offices = rest_json("GET", "offices?select=id&floor_number=eq.3&is_active=is.true")
        office_ids = [str(row["id"]) for row in offices] if isinstance(offices, list) else []
        if not office_ids:
            return []
        rows = rest_json(
            "GET",
            "role_assignments?select=principal_id,starts_at,expires_at&principal_type=eq.user&revoked_at=is.null"
            f"&role_key={in_list(TEAM_ROLES)}&scope_office_id={in_list(office_ids)}&order=created_at.asc",
        )
        user_ids = list(dict.fromkeys(
            str(row["principal_id"]) for row in (rows if isinstance(rows, list) else [])
            if (parse_timestamp(row.get("starts_at")) or now) <= now
            and (row.get("expires_at") is None or (parse_timestamp(row["expires_at"]) or now) > now)
        ))
        if not user_ids:
            return []
        profiles = rest_json("GET", f"profiles?select=user_id,character_name&status=eq.active&user_id={in_list(user_ids)}")
        names = {str(p["user_id"]): p.get("character_name") or "회원" for p in (profiles if isinstance(profiles, list) else [])}
        return [{"user_id": user_id, "character_name": names[user_id]} for user_id in user_ids if user_id in names]

    def character_names(self, user_ids: list[str]) -> dict[str, str]:
        if not user_ids:
            return {}
        rows = rest_json("GET", f"profiles?select=user_id,character_name&user_id={in_list(user_ids)}")
        return {str(row["user_id"]): row.get("character_name") or "" for row in (rows if isinstance(rows, list) else [])}

    def write_audit(self, row: dict) -> None:
        rest_json("POST", "audit_logs", body=row, prefer="return=minimal", ok=(201, 204))
