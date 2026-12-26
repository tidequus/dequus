import base64
import binascii
import os
import re

from pydantic import BaseModel, Field, field_validator, model_validator

MAX_ATTACHMENTS = 3
# 배포 백엔드(Vercel) 요청 본문 한도(약 4.5MB) 안에 들도록 base64 전 기준 합계 3MB로 제한한다.
MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024
# 요청 본문 상한: 첨부 3MB의 base64(약 4MB) + 내용 5000자를 담고, Vercel 본문 한도(4.5MB) 안
MAX_CONTACT_BODY_BYTES = 4_500_000
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".doc", ".docx", ".hwp"}
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ContactAttachment(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)
    # 파일 내용을 base64로 인코딩한 문자열
    content_base64: str = Field(min_length=1)

    @field_validator("file_name")
    @classmethod
    def check_file_name(cls, value: str) -> str:
        file_name = os.path.basename(value.strip())
        if os.path.splitext(file_name)[1].lower() not in ALLOWED_EXTENSIONS:
            raise ValueError(f"첨부할 수 없는 파일 형식입니다: {file_name}")
        return file_name

    def size_bytes(self) -> int:
        """base64를 풀었을 때의 파일 크기. 읽을 수 없으면 ValueError."""
        try:
            return len(base64.b64decode(self.content_base64, validate=True))
        except (binascii.Error, ValueError) as error:
            raise ValueError(f"첨부파일을 읽을 수 없습니다: {self.file_name}") from error


class ContactRequest(BaseModel):
    """리모컨 '문의' 메일 창에서 보내는 내용."""

    reply_email: str = Field(max_length=254)
    message: str = Field(max_length=5000)
    attachments: list[ContactAttachment] = Field(default_factory=list)

    @field_validator("reply_email")
    @classmethod
    def check_reply_email(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("회신받을 이메일을 입력해 주세요.")
        if not EMAIL_PATTERN.match(value):
            raise ValueError("회신받을 이메일 형식이 올바르지 않습니다.")
        return value

    @field_validator("message")
    @classmethod
    def check_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("내용을 입력해 주세요.")
        return value

    @model_validator(mode="after")
    def check_attachments(self) -> "ContactRequest":
        if len(self.attachments) > MAX_ATTACHMENTS:
            raise ValueError(f"첨부파일은 {MAX_ATTACHMENTS}개까지 보낼 수 있습니다.")
        if sum(attachment.size_bytes() for attachment in self.attachments) > MAX_TOTAL_ATTACHMENT_BYTES:
            raise ValueError("첨부파일은 합계 3MB까지 보낼 수 있습니다.")
        return self


class ContactResponse(BaseModel):
    ok: bool
    message_id: str
