from fastapi import APIRouter, Header, HTTPException, Query

from ..model.mail_model import MailListResponse
from ..service.mail_service import (
    MailAuthError,
    MailConfigError,
    MailForbiddenError,
    MailSendError,
    MailService,
    MailStoreError,
    MailValidationError,
)

router = APIRouter(prefix="/mails")

ERROR_STATUS = (
    (MailValidationError, 400),
    (MailAuthError, 401),
    (MailForbiddenError, 403),
    (MailConfigError, 500),
    (MailSendError, 502),
    (MailStoreError, 502),
)
MAIL_ERRORS = tuple(error_type for error_type, _ in ERROR_STATUS)


def bearer_token(authorization: str | None) -> str:
    """'Authorization: Bearer <토큰>' 헤더에서 토큰만 꺼낸다."""
    scheme, _, token = (authorization or "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" else ""


def raise_mail_http_error(error: Exception) -> None:
    """메일 서비스 예외를 알맞은 HTTP 상태 코드로 바꿔 던진다."""
    for error_type, status in ERROR_STATUS:
        if isinstance(error, error_type):
            raise HTTPException(status_code=status, detail=str(error)) from error
    raise error


@router.get("", response_model=MailListResponse)
def list_mails(page: int = Query(default=1, ge=1), authorization: str | None = Header(default=None)):
    try:
        return MailService().list_mails(bearer_token(authorization), page)
    except MAIL_ERRORS as error:
        raise_mail_http_error(error)
