from pydantic import BaseModel, Field

MAX_ATTACHMENTS = 3


class ContactAttachment(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)
    # 파일 내용을 base64로 인코딩한 문자열
    content_base64: str = Field(min_length=1)


class ContactRequest(BaseModel):
    """리모컨 '문의' 메일 창에서 보내는 내용."""

    reply_email: str = Field(default="", max_length=254)
    message: str = Field(min_length=1, max_length=5000)
    attachments: list[ContactAttachment] = Field(default_factory=list, max_length=MAX_ATTACHMENTS)


class ContactResponse(BaseModel):
    ok: bool
    message_id: str
