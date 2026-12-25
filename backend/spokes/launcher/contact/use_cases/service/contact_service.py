import os

from .....admin.mail.use_cases.interactors.mail_service import (
    MailConfigError,
    MailSendError,
    MailStoreError,
    save_inbound_mail,
    send_email,
    text_to_html,
)

# 문의 메일 발송에 필요한 환경변수. 서버 시작 때 validate_contact_config()로 확인한다.
#   RESEND_API_KEY     Resend API 키 (Sending access)
#   CONTACT_TO_EMAIL   받는 주소 (tidequus@tidequus.com, Cloudflare 이메일 라우팅이 운영자 메일함으로 전달)
#   CONTACT_FROM_EMAIL 보내는 주소. Resend에서 인증한 도메인 주소 (예: DEQUUS <no-reply@tidequus.com>)
REQUIRED_ENV = ("RESEND_API_KEY", "CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL")
SUBJECT = "[TIDEQUUS] 문의 메일"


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
    """문의 메일을 Resend로 CONTACT_TO_EMAIL에 보낸다. 답장 주소(reply_to)는 방문자가 적은 이메일.

    입력값(이메일 형식, 빈 내용, 첨부 개수·형식·용량)은 ContactRequest(Pydantic)가 먼저 검증한다.
    """

    def __init__(self):
        pass

    def send(self, reply_email: str, message: str, attachments: list[dict]) -> dict:
        validate_contact_config()
        recipient = os.environ["CONTACT_TO_EMAIL"].strip()
        text = "\n".join([f"회신받을 이메일: {reply_email}", "", message])
        files = [{"filename": file["file_name"], "content": file["content_base64"]} for file in attachments]
        params = {
            "to": [recipient],
            "subject": SUBJECT,
            "text": text,
            "html": text_to_html(text),
            "reply_to": reply_email,
        }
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
                reply_to_email=reply_email,
                subject=SUBJECT,
                body=message,
                attachment_names=[file["filename"] for file in files],
                resend_id=message_id,
            )
        except (MailStoreError, MailConfigError) as error:
            raise ContactStoreError(f"메일은 보냈지만 기록 저장에 실패했습니다. 다시 보내지 마세요. ({error})") from error
        return {"ok": True, "message_id": message_id}
