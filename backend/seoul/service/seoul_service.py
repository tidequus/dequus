import csv
from pathlib import Path

from ..builder.allocation_builder import AllocationBuilder
from ..model.seoul_model import SeoulModel
from ..model.seoul_session_model import SeoulSessionRequest

MERGE_PATH = Path(__file__).resolve().parent.parent / "data" / "derived_data" / "_merge.csv"

# backend/seoul/strategy/ 의 전략 파일과 같은 key
STRATEGY_LABELS = {
    "equal": "균등 배분",
    "proportional": "비례 배분",
    "weighted": "가중치 배분",
    "greedy": "탐욕 알고리즘",
    "integer_programming": "정수계획법",
}


class SeoulDataError(Exception):
    """서버 데이터 파일(_merge.csv) 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class SeoulService:
    """화면에서 보낸 세션(시뮬레이션 설정 상태값)을 파라미터로 받아 읽기 전용 프로퍼티로 다룬다."""

    def __init__(self, year: int, target_count: int, min_per_district: int, max_per_district: int, strategy: str):
        self._year = year
        self._target_count = target_count
        self._min_per_district = min_per_district
        self._max_per_district = max_per_district
        self._strategy = strategy

    @classmethod
    def from_session(cls, session: SeoulSessionRequest) -> "SeoulService":
        """리퀘스트로 온 세션을 파라미터로 풀어 서비스를 만든다."""
        return cls(
            year=session.year,
            target_count=session.target_count,
            min_per_district=session.min_per_district,
            max_per_district=session.max_per_district,
            strategy=session.strategy,
        )

    @property
    def year(self) -> int:
        return self._year

    @property
    def target_count(self) -> int:
        return self._target_count

    @property
    def min_per_district(self) -> int:
        return self._min_per_district

    @property
    def max_per_district(self) -> int:
        return self._max_per_district

    @property
    def strategy(self) -> str:
        return self._strategy

    def summarize(self) -> dict:
        """세션 값으로 배분 요청을 만들어 조건을 검증하고 요약을 반환한다. 실제 배분은 계산하지 않는다.

        조건이 맞지 않으면 AllocationBuildError, 데이터 파일 문제면 SeoulDataError.
        """
        districts = self._load_districts()
        request = (
            AllocationBuilder()
            .with_year(self.year)
            .with_target_count(self.target_count)
            .with_district_range(self.min_per_district, self.max_per_district)
            .with_strategy(self.strategy)
            .with_districts(districts)
            .build()
        )
        district_count = len(request.districts)
        return {
            "ok": True,
            "year": request.year,
            "strategy": request.strategy,
            "strategy_label": STRATEGY_LABELS[request.strategy],
            "target_count": request.target_count,
            "district_count": district_count,
            "min_total": district_count * request.min_per_district,
            "max_total": district_count * request.max_per_district,
            "average_per_district": round(request.target_count / district_count, 1),
        }

    def _load_districts(self) -> list[SeoulModel]:
        try:
            with MERGE_PATH.open(encoding="utf-8-sig", newline="") as file:
                return [SeoulModel.from_csv_row(row) for row in csv.DictReader(file)]
        except (OSError, UnicodeDecodeError, csv.Error) as error:
            raise SeoulDataError(f"{MERGE_PATH.name} 파일을 읽을 수 없습니다.") from error
        except ValueError as error:
            raise SeoulDataError(str(error)) from error
