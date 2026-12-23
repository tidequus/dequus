import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

PAGE_SIZE = 20
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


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
    """관리자 메일 쓰기: 받는 사람 + 제목 + 내용."""

    to_email: str = Field(max_length=254)
    subject: str = Field(max_length=200)
    body: str = Field(max_length=10000)

    @field_validator("to_email")
    @classmethod
    def check_to_email(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("받는 사람 이메일을 입력해 주세요.")
        if not EMAIL_PATTERN.match(value):
            raise ValueError("받는 사람 이메일 형식이 올바르지 않습니다.")
        return value

    @field_validator("subject")
    @classmethod
    def check_subject(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("제목을 입력해 주세요.")
        return value

    @field_validator("body")
    @classmethod
    def check_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("내용을 입력해 주세요.")
        return value


class MailSendResponse(BaseModel):
    ok: bool
    message_id: str


class UserItem(BaseModel):
    """주소록: users 테이블에 등록된 회원 한 명."""

    id: int
    name: str | None
    email: str | None
    team: str | None
    role: str | None
    last_login_at: str | None
    created_at: str


class UserListResponse(BaseModel):
    items: list[UserItem]
    total_count: int
