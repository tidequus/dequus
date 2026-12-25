from fastapi import APIRouter, Depends, HTTPException, Query

from ......domain.model.mail_model import MailListResponse, UserListResponse
from ......use_cases.interactors.mail_service import (
    MailAuthError,
    MailConfigError,
    MailForbiddenError,
    MailSendError,
    MailService,
    MailStoreError,
)

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import request_token
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import request_token

router = APIRouter(prefix="/mails")

ERROR_STATUS = (
    (MailAuthError, 401),
    (MailForbiddenError, 403),
    (MailConfigError, 500),
    (MailSendError, 502),
    (MailStoreError, 502),
)
MAIL_ERRORS = tuple(error_type for error_type, _ in ERROR_STATUS)


def raise_mail_http_error(error: Exception) -> None:
    """메일 서비스 예외를 알맞은 HTTP 상태 코드로 바꿔 던진다."""
    for error_type, status in ERROR_STATUS:
        if isinstance(error, error_type):
            raise HTTPException(status_code=status, detail=str(error)) from error
    raise error


@router.get("", response_model=MailListResponse)
def list_mails(page: int = Query(default=1, ge=1), access_token: str = Depends(request_token)):
    # 로그인 토큰은 Authorization 헤더 또는 공통 세션 쿠키에서 받는다. 관리자 확인은 MailService가 그대로 한다.
    try:
        return MailService().list_mails(access_token, page)
    except MAIL_ERRORS as error:
        raise_mail_http_error(error)


@router.get("/users", response_model=UserListResponse)
def list_users(access_token: str = Depends(request_token)):
    try:
        return MailService().list_users(access_token)
    except MAIL_ERRORS as error:
        raise_mail_http_error(error)
