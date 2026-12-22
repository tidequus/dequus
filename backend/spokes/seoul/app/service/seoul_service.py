import csv
import math
from pathlib import Path

import numpy as np

from ...domain.builder.allocation_builder import AllocationBuilder
from ...domain.model.seoul_model import SeoulModel
from ...domain.model.seoul_session_model import SeoulSessionRequest
from ...domain.strategies.allocation_strategy import AllocationStrategy
from ...domain.strategies.equal_strategy import EqualStrategy
from ...domain.strategies.genetic_strategy import GeneticStrategy
from ...domain.strategies.greedy_strategy import GreedyStrategy
from ...domain.strategies.integer_programming_strategy import IntegerProgrammingError, IntegerProgrammingStrategy
from ...domain.strategies.proportional_strategy import ProportionalStrategy
from ...domain.strategies.weighted_strategy import WeightedStrategy

MERGE_PATH = Path(__file__).resolve().parents[2] / "data" / "derived_data" / "_merge.csv"

# 화면의 배분 전략 선택 상자와 같은 순서
STRATEGIES: dict[str, AllocationStrategy] = {
    strategy.key: strategy
    for strategy in (
        EqualStrategy(),
        ProportionalStrategy(),
        WeightedStrategy(),
        GreedyStrategy(),
        IntegerProgrammingStrategy(),
        GeneticStrategy(),
    )
}


class SeoulDataError(Exception):
    """서버 데이터 파일(_merge.csv) 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class SeoulOptimizationError(Exception):
    """배분 계산 실패. 5xx로 응답한다."""


class SeoulService:
    """화면에서 보낸 세션(시뮬레이션 설정 상태값)을 파라미터로 받아 읽기 전용 프로퍼티로 다룬다.

    allocate()는 선택한 전략으로 구별 배분 수량을 계산하고, 효과 모델로 예상 검거율을 붙인다.

        예상 검거율_i = 현재 검거율_i + b · ln((기존 CCTV_i + 추가_i) / 기존 CCTV_i)

    b는 _merge.csv 25개 구로 '검거율 ~ ln(인구 1만 명당 CCTV)'를 회귀한 기울기다.
    단면 자료의 상관에서 얻은 추정치이며 인과 효과가 검증된 값은 아니다.
    탐욕 알고리즘·정수계획법·유전 알고리즘은 서울 전체 기대 검거 건수(= 전체 검거율)를 최대화한다.
    """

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

    def allocate(self) -> dict:
        """세션 조건을 검증하고 선택한 전략의 구별 배분 수량과 예상 검거율을 반환한다.

        조건이 맞지 않으면 AllocationBuildError, 데이터 파일 문제면 SeoulDataError,
        계산 실패면 SeoulOptimizationError.
        """
        request = (
            AllocationBuilder()
            .with_year(self.year)
            .with_target_count(self.target_count)
            .with_district_range(self.min_per_district, self.max_per_district)
            .with_strategy(self.strategy)
            .with_districts(self._load_districts())
            .build()
        )
        strategy = STRATEGIES[request.strategy]
        coefficient, correlation = self._fit_effect(request.districts)
        try:
            added = strategy.allocate(request)
        except IntegerProgrammingError as error:
            raise SeoulOptimizationError(str(error)) from error
        if sum(added) != request.target_count or not all(
            request.min_per_district <= count <= request.max_per_district for count in added
        ):
            raise SeoulOptimizationError(f"{strategy.label} 결과가 배분 조건을 만족하지 않습니다.")

        districts = request.districts
        current_rates = [district.arrest / district.crime for district in districts]
        expected_rates = [
            rate + coefficient * math.log((district.cctv_count + count) / district.cctv_count)
            for district, rate, count in zip(districts, current_rates, added)
        ]
        total_crime = sum(district.crime for district in districts)
        district_count = len(districts)

        return {
            "ok": True,
            "year": request.year,
            "strategy": strategy.key,
            "strategy_label": strategy.label,
            "strategy_description": strategy.description,
            "target_count": request.target_count,
            "district_count": district_count,
            "min_total": district_count * request.min_per_district,
            "max_total": district_count * request.max_per_district,
            "average_per_district": round(request.target_count / district_count, 1),
            "model_coefficient": round(coefficient, 4),
            "model_correlation": round(correlation, 3),
            "current_arrest_rate": round(sum(district.arrest for district in districts) / total_crime * 100, 2),
            "expected_arrest_rate": round(
                sum(district.crime * rate for district, rate in zip(districts, expected_rates)) / total_crime * 100, 2
            ),
            "allocations": [
                {
                    "district": district.district,
                    "current_cctv": district.cctv_count,
                    "added_cctv": count,
                    "current_arrest_rate": round(current * 100, 2),
                    "expected_arrest_rate": round(expected * 100, 2),
                }
                for district, count, current, expected in zip(districts, added, current_rates, expected_rates)
            ],
        }

    def _fit_effect(self, districts: tuple[SeoulModel, ...]) -> tuple[float, float]:
        """검거율 ~ a + b·ln(인구 1만 명당 CCTV) 최소제곱 회귀의 기울기 b와 상관계수."""
        if any(district.crime <= 0 or district.cctv_count <= 0 for district in districts):
            raise SeoulDataError("범죄 건수와 CCTV 수가 0인 자치구가 있어 효과를 추정할 수 없습니다.")
        x = np.log([district.cctv_count / district.population * 10000 for district in districts])
        y = np.array([district.arrest / district.crime for district in districts])
        coefficient = float(np.polyfit(x, y, 1)[0])
        correlation = float(np.corrcoef(x, y)[0, 1])
        if not coefficient > 0:
            raise SeoulDataError("데이터에서 CCTV가 많을수록 검거율이 높은 관계가 보이지 않아 최적화할 수 없습니다.")
        return coefficient, correlation

    def _load_districts(self) -> list[SeoulModel]:
        try:
            with MERGE_PATH.open(encoding="utf-8-sig", newline="") as file:
                return [SeoulModel.from_csv_row(row) for row in csv.DictReader(file)]
        except (OSError, UnicodeDecodeError, csv.Error) as error:
            raise SeoulDataError(f"{MERGE_PATH.name} 파일을 읽을 수 없습니다.") from error
        except ValueError as error:
            raise SeoulDataError(str(error)) from error
