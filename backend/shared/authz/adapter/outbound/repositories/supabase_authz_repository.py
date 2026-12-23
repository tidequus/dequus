import json
import os
import urllib.error
import urllib.parse
import urllib.request

from ....domain.entities.authz_error import (
    AuthzAuthError,
    AuthzConfigError,
    AuthzConflictError,
    AuthzForbiddenError,
    AuthzStoreError,
)
from ....use_cases.ports.authz_repository_port import AuthzRepositoryPort

# 가상 본사 테이블은 RLS로 외부 접근을 모두 막고, 백엔드만 서비스 키로 읽고 쓴다 (설계 D1).
# 서비스 키는 백엔드 .env에만 두고 로그·응답에 절대 내보내지 않는다.
ASSIGNMENT_SELECT = "id,role_key,scope_type,scope_floor,scope_office_id,allowed_actions,starts_at,expires_at,revoked_at,offices(floor_number,office_type)"


def require_env(*names: str) -> dict[str, str]:
    values = {name: os.getenv(name, "").strip() for name in names}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise AuthzConfigError(f"가상 본사 설정이 누락되었습니다: {', '.join(missing)}")
    return values


def supabase_request(
    method: str,
    path: str,
    *,
    body: dict | list | None = None,
    headers: dict | None = None,
    access_token: str | None = None,
) -> tuple[int, dict, bytes]:
    """Supabase 호출. access_token이 있으면 그 사용자 권한(인증 확인용), 없으면 서비스 키 권한."""
    if access_token:
        env = require_env("SUPABASE_URL", "SUPABASE_KEY")
        request_headers = {"apikey": env["SUPABASE_KEY"], "Authorization": f"Bearer {access_token}"}
    else:
        env = require_env("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY")
        service_key = env["SUPABASE_SERVICE_ROLE_KEY"]
        request_headers = {"apikey": service_key}
        if service_key.startswith("eyJ"):
            # 예전 JWT 형식 service_role 키는 Authorization에도 넣는다. 새 sb_secret_ 키는 apikey만 쓴다.
            request_headers["Authorization"] = f"Bearer {service_key}"
    request_headers.update({"Content-Type": "application/json", "User-Agent": "dequus-backend/1.0", **(headers or {})})
    request = urllib.request.Request(
        f"{env['SUPABASE_URL'].rstrip('/')}{path}",
        data=json.dumps(body).encode("utf-8") if body is not None else None,
        headers=request_headers,
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=10.0) as response:
            return response.status, dict(response.headers), response.read()
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers or {}), error.read()
    except urllib.error.URLError as error:
        raise AuthzStoreError("데이터 서버에 연결할 수 없습니다.") from error


def rest_json(method: str, path: str, *, body: dict | list | None = None, prefer: str | None = None, ok: tuple[int, ...] = (200, 201)) -> list | dict:
    """PostgREST 호출 후 JSON 반환. 실패는 AuthzStoreError (내부 오류 내용은 응답에 넣지 않는다)."""
    headers = {"Prefer": prefer} if prefer else None
    status, _, raw = supabase_request(method, f"/rest/v1/{path}", body=body, headers=headers)
    if status not in ok:
        raise AuthzStoreError(f"데이터 처리에 실패했습니다. (HTTP {status})")
    if not raw:
        return []
    try:
        return json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as error:
        raise AuthzStoreError("데이터 서버 응답을 해석할 수 없습니다.") from error


def rpc_json(function_name: str, args: dict) -> dict:
    """hq_* 트랜잭션 함수 호출. 함수 하나가 업무 변경과 감사 로그를 함께 저장하거나 함께 취소한다.

    함수가 errcode PT403/PT409로 거부하면 PostgREST가 403/409로 돌려준다. 그 메시지는 우리가 쓴 한국어 문장이라
    그대로 보여 주고, 그 밖의 DB 오류 내용은 응답에 넣지 않는다.
    """
    status, _, raw = supabase_request("POST", f"/rest/v1/rpc/{function_name}", body=args)
    try:
        payload = json.loads(raw.decode("utf-8")) if raw else None
    except (ValueError, UnicodeDecodeError) as error:
        raise AuthzStoreError("데이터 서버 응답을 해석할 수 없습니다.") from error
    if status == 200 and isinstance(payload, dict):
        return payload
    own_message = payload.get("message") if isinstance(payload, dict) and str(payload.get("code", "")).startswith("PT") else None
    if status == 409:
        raise AuthzConflictError(own_message or "다른 요청과 충돌했습니다. 새로고침 후 다시 시도해 주세요.")
    if status == 403:
        raise AuthzForbiddenError(own_message or "허용되지 않은 작업입니다.")
    raise AuthzStoreError(f"데이터 처리에 실패했습니다. (HTTP {status})")


def eq(value: str | int) -> str:
    return f"eq.{urllib.parse.quote(str(value), safe='')}"


class SupabaseAuthzRepository(AuthzRepositoryPort):
    def __init__(self):
        pass

    def verify_token(self, access_token: str) -> dict:
        status, _, raw = supabase_request("GET", "/auth/v1/user", access_token=access_token)
        if status in (401, 403):
            raise AuthzAuthError("로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.")
        if status != 200:
            raise AuthzStoreError(f"로그인 확인에 실패했습니다. (HTTP {status})")
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as error:
            raise AuthzStoreError("로그인 확인 응답을 해석할 수 없습니다.") from error
        user_id = payload.get("id")
        if not user_id:
            raise AuthzAuthError("로그인 정보를 확인할 수 없습니다.")
        email = payload.get("email")
        return {"user_id": str(user_id), "email": str(email).lower() if email else None}

    def get_user_status(self, user_id: str) -> str | None:
        rows = rest_json("GET", f"profiles?select=status&user_id={eq(user_id)}")
        return rows[0]["status"] if rows else None

    def list_assignments(self, principal_type: str, principal_id: str) -> list[dict]:
        query = (
            f"role_assignments?select={ASSIGNMENT_SELECT}"
            f"&principal_type={eq(principal_type)}&principal_id={eq(principal_id)}&revoked_at=is.null"
        )
        result = rest_json("GET", query)
        return result if isinstance(result, list) else []

    def write_audit(self, row: dict) -> None:
        rest_json("POST", "audit_logs", body=row, prefer="return=minimal", ok=(201, 204))
