import re
import unicodedata

from ..constants.hq_constants import HqConstants as H


class JobTitle:
    """회원이 정한 담당 역할(profiles.job_title). 규칙에 맞지 않으면 사용자에게 보여 줄 한국어 문장으로 ValueError를 낸다.

    규칙: 2~12자, 한글·영문·숫자·띄어쓰기만(연속 띄어쓰기는 하나로), 권한으로 오해할 말 금지.
    층 권한(role_assignments.role_key)과는 관계없는 표시용 글자다.
    """

    def __init__(self, raw: str):
        value = re.sub(r" +", " ", unicodedata.normalize("NFKC", raw or "").strip())
        if not H.JOB_TITLE_MIN <= len(value) <= H.JOB_TITLE_MAX:
            raise ValueError(f"담당 역할은 {H.JOB_TITLE_MIN}~{H.JOB_TITLE_MAX}자로 적어 주세요.")
        if not re.fullmatch(H.JOB_TITLE_PATTERN, value):
            raise ValueError("담당 역할에는 한글·영문·숫자·띄어쓰기만 쓸 수 있습니다.")
        folded = value.replace(" ", "").casefold()
        if any(word.casefold() in folded for word in H.JOB_TITLE_RESERVED):
            raise ValueError("권한으로 오해할 수 있는 말(오너·관리자·대표·운영자·admin·owner)은 담당 역할에 쓸 수 없습니다.")
        self.value = value
