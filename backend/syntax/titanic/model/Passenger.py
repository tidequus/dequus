
import math


def is_missing(value: object) -> bool:
    """빈 값 판별: None, 빈 문자열(csv 모듈), NaN(pandas)을 모두 빈 값으로 본다."""
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip() == ""
    return isinstance(value, float) and math.isnan(value)


class Passenger:

    def __init__(
        self,
        passenger_id: int,
        survived: int,
        pclass: int,
        name: str,
        gender: str,
        age: float | None,
        sib_sp: int,
        parch: int,
        ticket: str,
        fare: float,
        cabin: str | None,
        embarked: str | None,
    ):
        self.passenger_id = passenger_id
        self.survived = survived
        self.pclass = pclass
        self.name = name
        self.gender = gender
        self.age = age
        self.sib_sp = sib_sp
        self.parch = parch
        self.ticket = ticket
        self.fare = fare
        self.cabin = cabin
        self.embarked = embarked

    def encode_gender(self) -> int:
        """성별을 숫자로 인코딩한다. male -> 1, female -> 2"""
        gender_codes = {"male": 1, "female": 2}
        if self.gender not in gender_codes:
            raise ValueError(f"알 수 없는 성별 값입니다: {self.gender}")
        return gender_codes[self.gender]

    def encode_embarked(self) -> int:
        """탑승 항구를 숫자로 인코딩한다. S -> 1, C -> 2, Q -> 3
        값이 비어 있으면 가장 많은 항구인 S(1)로 채운다."""
        embarked_codes = {"S": 1, "C": 2, "Q": 3}
        embarked = "S" if is_missing(self.embarked) else self.embarked
        if embarked not in embarked_codes:
            raise ValueError(f"알 수 없는 탑승 항구 값입니다: {self.embarked}")
        return embarked_codes[embarked]

    # train.csv 운임(Fare)의 3분위 경계값 (pandas qcut(Fare, 3)과 동일)
    FARE_LOWER_CUTOFF = 8.6625
    FARE_UPPER_CUTOFF = 26.0

    def encode_fare(self) -> int:
        """운임을 3분위로 나눠 인코딩한다. 상 -> 1, 중 -> 2, 하 -> 3
        값이 비어 있으면 가장 싼 구간인 하(3)로 채운다."""
        if self.fare is None or is_missing(self.fare):
            return 3
        if self.fare > self.FARE_UPPER_CUTOFF:
            return 1
        if self.fare > self.FARE_LOWER_CUTOFF:
            return 2
        return 3

    def encode_age(self) -> int:
        """나이를 생애주기 5단계로 인코딩한다.
        유아기(0~12세) -> 1, 청소년기(13~19세) -> 2, 청년(20~39세) -> 3,
        중년(40~59세) -> 4, 노년(60세 이상) -> 5
        값이 비어 있으면 알 수 없음(0)으로 별도 구분한다."""
        if self.age is None or is_missing(self.age):
            return 0
        if self.age < 13:
            return 1
        if self.age < 20:
            return 2
        if self.age < 40:
            return 3
        if self.age < 60:
            return 4
        return 5

    # 이름의 타이틀(호칭) -> 그룹 코드
    TITLE_CODES = {
        "Mr": 1,
        "Miss": 2, "Mlle": 2, "Ms": 2,
        "Mrs": 3, "Mme": 3,
        "Master": 4,
        "Dr": 5, "Col": 5, "Major": 5, "Capt": 5,
        "Rev": 6,
        "Sir": 7, "Lady": 7, "the Countess": 7, "Don": 7, "Dona": 7, "Jonkheer": 7,
    }

    def encode_title(self) -> int:
        """이름에서 타이틀을 추출해 그룹으로 인코딩한다.
        Mr -> 1, Miss(Mlle, Ms) -> 2, Mrs(Mme) -> 3, Master -> 4,
        의사·박사·군인(Dr, Col, Major, Capt) -> 5, 성직자(Rev) -> 6,
        귀족(Sir, Lady, the Countess, Don, Dona, Jonkheer) -> 7
        이름 형식: '성, 타이틀. 이름' (예: 'Braund, Mr. Owen Harris')"""
        title = self.name.split(",", 1)[-1].split(".", 1)[0].strip()
        if title not in self.TITLE_CODES:
            raise ValueError(f"알 수 없는 타이틀입니다: {title}")
        return self.TITLE_CODES[title]

