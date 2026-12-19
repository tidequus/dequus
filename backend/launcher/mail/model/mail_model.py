from typing import Literal

from pydantic import BaseModel, Field

PAGE_SIZE = 20


class MailItem(BaseModel):
    id: int
    # inbound = 방문자 문의, outbound = 관리자가 보낸 메일
    direction: Literal["inbound", "outbound"]
    from_email: str
    to_email: str
    reply_to_email: str | None
    subject: str
    body: str
    attachment_names: list[str]
    created_at: str


class MailListResponse(BaseModel):
    items: list[MailItem]
    page: int
    page_size: int
    total_count: int
    total_pages: int


class MailSendRequest(BaseModel):
    to_email: str = Field(min_length=3, max_length=254)
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=10000)


class MailSendResponse(BaseModel):
    ok: bool
    message_id: str
