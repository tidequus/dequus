import math

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from ......domain.model.contact_model import MAX_CONTACT_BODY_BYTES, ContactRequest, ContactResponse
from ......use_cases.service.contact_rate_limiter import ContactRateLimiter
from ......use_cases.service.contact_service import (
    ContactConfigError,
    ContactSendError,
    ContactService,
    ContactStoreError,
)

router = APIRouter(prefix="/contact")

# 10분에 같은 IP 5번, 같은 회신 주소 5번, 서버 전체 30번까지 (사람이 쓰는 문의 창에는 넉넉하고, 자동 발송은 막는다)
WINDOW_SECONDS = 600
ip_limiter = ContactRateLimiter(limit=5, window_seconds=WINDOW_SECONDS)
email_limiter = ContactRateLimiter(limit=5, window_seconds=WINDOW_SECONDS)
global_limiter = ContactRateLimiter(limit=30, window_seconds=WINDOW_SECONDS)
TOO_MANY = "문의를 너무 자주 보냈습니다. 잠시 후 다시 시도해 주세요."


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return forwarded or (request.client.host if request.client else "unknown")


def raise_if_limited(limiter: ContactRateLimiter, key: str) -> None:
    retry_after = limiter.hit(key)
    if retry_after is not None:
        raise HTTPException(status_code=429, detail=TOO_MANY, headers={"Retry-After": str(math.ceil(retry_after))})


async def read_contact_body(request: Request) -> bytes:
    """본문을 다 읽기 전에 형식과 크기를 확인한다."""
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise HTTPException(status_code=415, detail="JSON 형식으로 보내 주세요.")
    declared = request.headers.get("content-length")
    if declared is not None and (not declared.isdigit() or int(declared) > MAX_CONTACT_BODY_BYTES):
        raise HTTPException(status_code=413, detail="문의 내용과 첨부파일이 너무 큽니다.")
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_CONTACT_BODY_BYTES:
            raise HTTPException(status_code=413, detail="문의 내용과 첨부파일이 너무 큽니다.")
    return bytes(body)


@router.post("", response_model=ContactResponse)
async def send_contact(request: Request):
    raise_if_limited(ip_limiter, client_ip(request))
    body = await read_contact_body(request)
    try:
        contact = ContactRequest.model_validate_json(body)
    except ValidationError as error:
        raise RequestValidationError(error.errors(include_url=False)) from error
    raise_if_limited(email_limiter, contact.reply_email.lower())
    raise_if_limited(global_limiter, "all")
    try:
        # 메일 발송은 동기 HTTP 호출이라 이벤트 루프를 막지 않게 스레드에서 돌린다
        return await run_in_threadpool(
            ContactService().send,
            contact.reply_email,
            contact.message,
            [attachment.model_dump() for attachment in contact.attachments],
        )
    except ContactConfigError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except (ContactSendError, ContactStoreError) as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
