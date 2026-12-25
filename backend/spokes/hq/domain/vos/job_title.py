import unicodedata

from ..constants.hq_constants import HqConstants as H


class JobTitle:
    """회원의 업무 역할(profiles.job_title). 정해진 다섯 가지(H.JOB_ROLES) 중 하나만 받는다.
    대소문자는 가리지 않고 정해진 표기로 바꾼다. 목록에 없으면 사용자에게 보여 줄 한국어 문장으로 ValueError를 낸다.

    업무 역할은 표시용이다. 층 권한·관리 권한(role_assignments.role_key)과는 관계가 없다.
    """

    def __init__(self, raw: str):
        folded = unicodedata.normalize("NFKC", raw or "").strip().casefold()
        value = next((role for role in H.JOB_ROLES if role.casefold() == folded), None)
        if value is None:
            raise ValueError(f"업무 역할은 {', '.join(H.JOB_ROLES)} 중에서 골라 주세요.")
        self.value = value
