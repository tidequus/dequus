import base64
import binascii
import os
import re

from ...mail.service.mail_service import (
    MailConfigError,
    MailSendError,
    MailStoreError,
    save_inbound_mail,
    send_email,
    text_to_html,
)

# 문의 메일 발송에 필요한 환경변수. 서버 시작 때 validate_contact_config()로 확인한다.
#   RESEND_API_KEY     Resend API 키 (Sending access)
#   CONTACT_TO_EMAIL   받는 주소 (Resend 도메인 인증 전에는 계정 본인 메일만 가능)
#   CONTACT_FROM_EMAIL 보내는 주소 (인증 전 onboarding@resend.dev, 인증 후 no-reply@tidequus.com)
REQUIRED_ENV = ("RESEND_API_KEY", "CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL")
SUBJECT = "[TIDEQUUS] 문의 메일"
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".doc", ".docx", ".hwp"}
# 배포 백엔드(Vercel) 요청 본문 한도(약 4.5MB) 안에 들도록 base64 전 기준 합계 3MB로 제한한다.
MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024


class ContactValidationError(Exception):
    """사용자 입력 문제. 400으로 응답한다."""


class ContactConfigError(Exception):
    """서버 설정(환경변수) 누락. 500으로 응답한다."""


class ContactSendError(Exception):
    """메일 서버(Resend) 요청 실패. 502로 응답한다."""


class ContactStoreError(Exception):
    """메일은 보냈지만 Supabase 기록 저장 실패. 502로 응답한다."""


def validate_contact_config() -> None:
    """필수 환경변수가 비어 있으면 어떤 변수가 빠졌는지 알려 주는 ContactConfigError를 낸다."""
    missing = [name for name in REQUIRED_ENV if not os.getenv(name, "").strip()]
    if missing:
        raise ContactConfigError(
            f"문의 메일 필수 환경변수가 비어 있습니다: {', '.join(missing)}. "
            "로컬은 backend/.env, 배포는 호스팅 환경변수에 값을 넣어 주세요 (backend/.env.example 참고)."
        )


class ContactService:
    """문의 메일을 Resend REST API로 운영자 메일함에 보낸다. 환경변수는 REQUIRED_ENV 참고."""

    def __init__(self):
        pass

    def send(self, reply_email: str, message: str, attachments: list[dict]) -> dict:
        reply_email = reply_email.strip()
        message = message.strip()
        if not message:
            raise ContactValidationError("내용을 입력해 주세요.")
        if reply_email and not EMAIL_PATTERN.match(reply_email):
            raise ContactValidationError("회신받을 이메일 형식이 올바르지 않습니다.")
        files = self._validate_attachments(attachments)

        validate_contact_config()
        recipient = os.environ["CONTACT_TO_EMAIL"].strip()
        lines = [f"회신받을 이메일: {reply_email or '(입력 안 함)'}", "", message]
        text = "\n".join(lines)
        params = {"to": [recipient], "subject": SUBJECT, "text": text, "html": text_to_html(text)}
        if reply_email:
            params["reply_to"] = reply_email
        if files:
            params["attachments"] = files

        try:
            message_id = send_email(params)
        except MailSendError as error:
            raise ContactSendError(str(error)) from error
        except MailConfigError as error:
            raise ContactConfigError(str(error)) from error

        # 관리자 메일 목록에 남긴다. 메일은 이미 나갔으므로 실패하면 재시도로 중복 발송되지 않게 따로 알린다.
        try:
            save_inbound_mail(
                from_email=os.environ["CONTACT_FROM_EMAIL"].strip(),
                to_email=recipient,
                reply_to_email=reply_email or None,
                subject=SUBJECT,
                body=message,
                attachment_names=[file["filename"] for file in files],
                resend_id=message_id,
            )
        except (MailStoreError, MailConfigError) as error:
            raise ContactStoreError(f"메일은 보냈지만 기록 저장에 실패했습니다. 다시 보내지 마세요. ({error})") from error
        return {"ok": True, "message_id": message_id}

    def _validate_attachments(self, attachments: list[dict]) -> list[dict]:
        files = []
        total_bytes = 0
        for attachment in attachments:
            file_name = os.path.basename(attachment["file_name"].strip())
            extension = os.path.splitext(file_name)[1].lower()
            if extension not in ALLOWED_EXTENSIONS:
                raise ContactValidationError(f"첨부할 수 없는 파일 형식입니다: {file_name}")
            try:
                content = base64.b64decode(attachment["content_base64"], validate=True)
            except (binascii.Error, ValueError) as error:
                raise ContactValidationError(f"첨부파일을 읽을 수 없습니다: {file_name}") from error
            total_bytes += len(content)
            if total_bytes > MAX_TOTAL_ATTACHMENT_BYTES:
                raise ContactValidationError("첨부파일은 합계 3MB까지 보낼 수 있습니다.")
            files.append({"filename": file_name, "content": attachment["content_base64"]})
        return files
