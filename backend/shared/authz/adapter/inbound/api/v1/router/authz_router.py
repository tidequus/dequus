from datetime import datetime, timezone

from fastapi import Cookie, Depends, Header, HTTPException, Request, Response

from .....outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
from ......domain.entities.authz_error import AuthzError
from ......use_cases.interactor.authz_interactor import AuthzInteractor

# 공통 로그인 세션 (가상 본사·관리자·메일 관리가 함께 쓴다).
# 로그인 직후 백엔드가 Supabase로 확인한 토큰을 httpOnly 쿠키에 담는다. 자바스크립트는 이 쿠키를 읽을 수 없다.
# 쿠키는 "누가 로그인했는가"만 알려 준다. 무엇을 할 수 있는지는 각 API가 DB 권한(역할 배정, ADMIN_EMAIL 등)으로 따로 확인한다.
SESSION_COOKIE = "hq_session"
SESSION_COOKIE_PATH = "/"
# 예전 버전이 /hq 경로로 만든 쿠키. 로그아웃할 때 함께 지운다.
LEGACY_COOKIE_PATHS = ("/hq",)
# 쿠키로 인증하는 변경 요청은 이 출처(main.py CORS 허용 목록과 같은 값)에서 온 것만 받는다 (CSRF 방어).
TRUSTED_ORIGINS = ("http://127.0.0.1:5173", "http://localhost:5173", "https://tidequus.com", "https://www.tidequus.com")
SAFE_METHODS = ("GET", "HEAD", "OPTIONS")


class AuthzRouter:
    def __init__(self):
        pass


def bearer_token(authorization: str | None) -> str:
    """'Authorization: Bearer <토큰>' 헤더에서 토큰만 꺼낸다."""
    scheme, _, token = (authorization or "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" else ""


def require_trusted_origin(request: Request) -> None:
    if request.headers.get("origin") not in TRUSTED_ORIGINS:
        raise HTTPException(status_code=403, detail="허용되지 않은 출처의 요청입니다.")


def request_token(
    request: Request,
    authorization: str | None = Header(default=None),
    hq_session: str | None = Cookie(default=None),
) -> str:
    """Authorization 헤더가 있으면 그 토큰을, 없으면 세션 쿠키를 쓴다. 둘 다 없으면 빈 문자열(각 API가 401로 처리)."""
    token = bearer_token(authorization)
    if token:
        return token
    if not hq_session:
        return ""
    if request.method not in SAFE_METHODS:
        require_trusted_origin(request)
    return hq_session


def is_https(request: Request) -> bool:
    return request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"


def set_session_cookie(response: Response, request: Request, access_token: str, max_age: int) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        access_token,
        max_age=max_age,
        httponly=True,
        secure=is_https(request),
        samesite="lax",
        path=SESSION_COOKIE_PATH,
    )


def clear_session_cookie(response: Response, request: Request) -> None:
    for path in (SESSION_COOKIE_PATH, *LEGACY_COOKIE_PATHS):
        response.delete_cookie(SESSION_COOKIE, httponly=True, secure=is_https(request), samesite="lax", path=path)


def authz_interactor() -> AuthzInteractor:
    return AuthzInteractor(SupabaseAuthzRepository())


def require_owner_session(access_token: str = Depends(request_token)) -> None:
    """오너 전용 API의 입구. 토큰(헤더 또는 세션 쿠키)이 없거나 무효면 401, 오너가 아니면 403.
    판정은 role_assignments 의 유효한 owner 배정으로만 한다 (public.users 명단은 쓰지 않는다)."""
    try:
        authz_interactor().require_owner(access_token, datetime.now(timezone.utc))
    except AuthzError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
