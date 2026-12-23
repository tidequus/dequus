import re
import unicodedata

from ..constants.hq_constants import HqConstants as H


class CharacterName:
    """회원이 지은 캐릭터 이름(이름표). 규칙에 맞지 않으면 사용자에게 보여 줄 한국어 문장으로 ValueError를 낸다.

    규칙: 2~12자, 한글·영문·숫자만(띄어쓰기 없음), 운영자·공식 캐릭터를 사칭하는 말과 욕설 금지,
    숫자 7개 이상 연속(전화번호 모양) 금지. 중복 여부는 저장소(DB 고유 인덱스)가 판정한다.
    """

    def __init__(self, raw: str):
        value = unicodedata.normalize("NFKC", raw or "").strip()
        if not H.CHARACTER_NAME_MIN <= len(value) <= H.CHARACTER_NAME_MAX:
            raise ValueError(f"캐릭터 이름은 {H.CHARACTER_NAME_MIN}~{H.CHARACTER_NAME_MAX}자로 지어 주세요.")
        if not re.fullmatch(H.CHARACTER_NAME_PATTERN, value):
            raise ValueError("캐릭터 이름에는 한글·영문·숫자만 띄어쓰기 없이 쓸 수 있습니다.")
        if re.search(r"\d{%d,}" % (H.CHARACTER_NAME_MAX_DIGIT_RUN + 1), value):
            raise ValueError("전화번호처럼 보이는 숫자는 이름에 쓸 수 없습니다.")
        folded = value.casefold()
        if any(word.casefold() in folded for word in H.CHARACTER_NAME_RESERVED):
            raise ValueError("운영자·공식 캐릭터로 오해할 수 있는 이름은 쓸 수 없습니다.")
        if any(word.casefold() in folded for word in H.CHARACTER_NAME_BANNED):
            raise ValueError("쓸 수 없는 말이 들어 있습니다. 다른 이름을 지어 주세요.")
        self.value = value
