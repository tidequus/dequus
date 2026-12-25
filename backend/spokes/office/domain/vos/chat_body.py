import unicodedata

from ..constants.office_constants import OfficeConstants as O


class ChatBody:
    """회의실 채팅 본문. 앞뒤 공백을 지운 뒤 1~300자. 어기면 한국어 문장으로 ValueError.
    화면은 이 글을 일반 글자로만 보여 준다 (HTML로 해석하지 않는다)."""

    def __init__(self, raw: str):
        value = unicodedata.normalize("NFC", raw or "").strip()
        if not value:
            raise ValueError("메시지를 입력해 주세요.")
        if len(value) > O.CHAT_MAX_LENGTH:
            raise ValueError(f"메시지는 {O.CHAT_MAX_LENGTH}자까지 보낼 수 있습니다.")
        self.value = value
