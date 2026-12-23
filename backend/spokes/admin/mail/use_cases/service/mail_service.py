import html
import json
import math
import os
import urllib.error
import urllib.parse
import urllib.request

import resend

from ...domain.model.mail_model import PAGE_SIZE

MAIL_COLUMNS = "id,direction,from_email,to_email,reply_to_email,subject,body,attachment_names,created_at"
USER_COLUMNS = "id,name,email,team,role,last_login_at,created_at"


class MailAuthError(Exception):
    """로그인 토큰이 없거나 유효하지 않음. 401."""


class MailForbiddenError(Exception):
    """관리자가 아님. 403."""


class MailConfigError(Exception):
    """서버 설정(환경변수) 누락. 500."""


class MailSendError(Exception):
    """Resend 발송 실패. 502."""


class MailStoreError(Exception):
    """Supabase 저장·조회 실패. 502."""


def _require_env(*names: str) -> dict[str, str]:
    values = {name: os.getenv(name, "").strip() for name in names}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise MailConfigError(f"메일 기능 설정이 누락되었습니다: {', '.join(missing)}")
    return values


def text_to_html(text: str) -> str:
    """사용자가 쓴 글을 HTML로 해석되지 않게 이스케이프하고 줄바꿈만 살린다."""
    return "<br>".join(html.escape(line) for line in text.split("\n"))


def send_email(params: dict) -> str:
    """Resend SDK로 메일을 보내고 Resend 메일 ID를 반환한다. from은 CONTACT_FROM_EMAIL."""
    env = _require_env("RESEND_API_KEY", "CONTACT_FROM_EMAIL")
    resend.api_key = env["RESEND_API_KEY"]
    try:
        result = resend.Emails.send({"from": env["CONTACT_FROM_EMAIL"], **params})
    except resend.exceptions.ResendError as error:
        raise MailSendError(f"메일 서버가 요청을 거부했습니다: {error.message}") from error
    except Exception as error:  # 네트워크 오류 등 SDK가 감싸지 않은 실패
        raise MailSendError("메일 서버에 연결할 수 없습니다.") from error
    message_id = result.get("id") if isinstance(result, dict) else None
    if not message_id:
        raise MailSendError("메일 서버에서 발송 확인을 받지 못했습니다.")
    return str(message_id)


def _supabase(method: str, path: str, access_token: str | None = None, body: dict | None = None,
              headers: dict | None = None) -> tuple[int, dict, bytes]:
    """Supabase REST 호출. access_token이 없으면 공개 키(anon) 권한으로 호출한다.

    publishable 키(sb_publishable_…)는 JWT가 아니므로 Authorization에 넣지 않고 apikey 헤더로만 보낸다.
    """
    env = _require_env("SUPABASE_URL", "SUPABASE_KEY")
    request_headers = {
        "apikey": env["SUPABASE_KEY"],
        "Content-Type": "application/json",
        "User-Agent": "dequus-backend/1.0",
        **(headers or {}),
    }
    if access_token:
        request_headers["Authorization"] = f"Bearer {access_token}"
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
        raise MailStoreError("메일 저장소(Supabase)에 연결할 수 없습니다.") from error


def save_inbound_mail(from_email: str, to_email: str, reply_to_email: str | None, subject: str, body: str,
                      attachment_names: list[str], resend_id: str) -> None:
    """방문자 문의를 공개 키 권한으로 기록한다 (RLS: anon은 inbound 추가만 가능)."""
    status, _, _ = _supabase(
        "POST",
        "/rest/v1/mails",
        body={
            "direction": "inbound",
            "from_email": from_email,
            "to_email": to_email,
            "reply_to_email": reply_to_email,
            "subject": subject,
            "body": body,
            "attachment_names": attachment_names,
            "resend_id": resend_id,
        },
        headers={"Prefer": "return=minimal"},
    )
    if status not in (200, 201, 204):
        raise MailStoreError(f"메일 기록 저장에 실패했습니다. (HTTP {status})")


class MailService:
    """관리자 메일 관리: 목록 조회(페이지 단위)와 메일 쓰기(Resend 발송 + 기록)."""

    def __init__(self):
        pass

    def verify_admin(self, access_token: str) -> str:
        """로그인 토큰을 Supabase로 확인하고 ADMIN_EMAIL과 같은 계정인지 본다. 관리자 이메일 반환."""
        if not access_token:
            raise MailAuthError("관리자 로그인이 필요합니다.")
        admin_email = _require_env("ADMIN_EMAIL")["ADMIN_EMAIL"].lower()
        status, _, raw = _supabase("GET", "/auth/v1/user", access_token=access_token)
        if status in (401, 403):
            raise MailAuthError("로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.")
        if status != 200:
            raise MailStoreError(f"로그인 확인에 실패했습니다. (HTTP {status})")
        try:
            email = str(json.loads(raw.decode("utf-8")).get("email") or "").lower()
        except (ValueError, UnicodeDecodeError, AttributeError) as error:
            raise MailStoreError("로그인 확인 응답을 해석할 수 없습니다.") from error
        if email != admin_email:
            raise MailForbiddenError("관리자 계정만 메일을 관리할 수 있습니다.")
        return email

    def list_mails(self, access_token: str, page: int) -> dict:
        self.verify_admin(access_token)
        query = urllib.parse.urlencode({
            "select": MAIL_COLUMNS,
            "order": "created_at.desc,id.desc",
            "limit": PAGE_SIZE,
            "offset": (page - 1) * PAGE_SIZE,
        })
        status, headers, raw = _supabase(
            "GET", f"/rest/v1/mails?{query}", access_token=access_token, headers={"Prefer": "count=exact"}
        )
        if status not in (200, 206):
            raise MailStoreError(f"메일 목록을 불러오지 못했습니다. (HTTP {status})")
        try:
            rows = json.loads(raw.decode("utf-8"))
            # Content-Range: "0-19/45" 또는 "*/45"
            total_count = int(str(headers.get("Content-Range", "*/0")).rsplit("/", 1)[1])
        except (ValueError, UnicodeDecodeError, IndexError) as error:
            raise MailStoreError("메일 목록 응답을 해석할 수 없습니다.") from error

        return {
            "items": [
                {
                    "id": row["id"],
                    "direction": row["direction"],
                    "from_email": row["from_email"],
                    "to_email": row["to_email"],
                    "reply_to_email": row.get("reply_to_email"),
                    "subject": row["subject"],
                    "body": row["body"],
                    "attachment_names": row.get("attachment_names") or [],
                    "created_at": row["created_at"],
                }
                for row in rows
            ],
            "page": page,
            "page_size": PAGE_SIZE,
            "total_count": total_count,
            "total_pages": max(1, math.ceil(total_count / PAGE_SIZE)),
        }

    def list_users(self, access_token: str) -> dict:
        """주소록: users 테이블의 회원 목록. 관리자만 볼 수 있다."""
        self.verify_admin(access_token)
        query = urllib.parse.urlencode({"select": USER_COLUMNS, "order": "name.asc.nullslast,id.asc"})
        status, _, raw = _supabase("GET", f"/rest/v1/users?{query}", access_token=access_token)
        if status != 200:
            raise MailStoreError(f"주소록을 불러오지 못했습니다. (HTTP {status})")
        try:
            rows = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as error:
            raise MailStoreError("주소록 응답을 해석할 수 없습니다.") from error

        items = [
            {
                "id": row["id"],
                "name": row.get("name"),
                "email": row.get("email"),
                "team": row.get("team"),
                "role": row.get("role"),
                "last_login_at": row.get("last_login_at"),
                "created_at": row["created_at"],
            }
            for row in rows
        ]
        return {"items": items, "total_count": len(items)}

    def send_mail(self, access_token: str, to_email: str, subject: str, body: str) -> dict:
        """관리자만 보낼 수 있다. 입력값(이메일 형식, 빈 제목·내용)은 MailSendRequest(Pydantic)가 먼저 검증한다."""
        admin_email = self.verify_admin(access_token)
        message_id = send_email({"to": [to_email], "subject": subject, "text": body, "html": text_to_html(body)})
        status, _, _ = _supabase(
            "POST",
            "/rest/v1/mails",
            access_token=access_token,
            body={
                "direction": "outbound",
                "from_email": os.environ["CONTACT_FROM_EMAIL"].strip(),
                "to_email": to_email,
                "reply_to_email": admin_email,
                "subject": subject,
                "body": body,
                "resend_id": message_id,
            },
            headers={"Prefer": "return=minimal"},
        )
        if status not in (200, 201, 204):
            raise MailStoreError(f"메일은 보냈지만 기록 저장에 실패했습니다. (HTTP {status})")
        return {"ok": True, "message_id": message_id}
