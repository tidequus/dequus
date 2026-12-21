from collections.abc import Iterable

from ..model.allocation_request import AllocationRequest
from ..model.seoul_model import SeoulModel

# backend/seoul/strategy/ 의 전략 파일과 같은 key
STRATEGIES = ("equal", "proportional", "weighted", "greedy", "integer_programming", "genetic")
# CCTV·인구 데이터 기준 연도(2025) 다음 해부터 배분한다.
MIN_YEAR = 2026
MAX_YEAR = 2100


class AllocationBuildError(ValueError):
    """배분 요청 조건이 맞지 않음."""


class AllocationBuilder:
    """AllocationRequest를 단계별로 설정하고 build()에서 한 번에 검증해 만든다.

    request = (
        AllocationBuilder()
        .with_year(2027)
        .with_target_count(1000)
        .with_district_range(10, 150)
        .with_strategy("integer_programming")
        .with_districts(districts)
        .build()
    )
    """

    def __init__(self):
        self._year: int | None = None
        self._target_count: int | None = None
        self._min_per_district: int | None = None
        self._max_per_district: int | None = None
        self._strategy: str | None = None
        self._districts: list[SeoulModel] = []

    def with_year(self, year: int) -> "AllocationBuilder":
        self._year = year
        return self

    def with_target_count(self, target_count: int) -> "AllocationBuilder":
        self._target_count = target_count
        return self

    def with_district_range(self, min_per_district: int, max_per_district: int) -> "AllocationBuilder":
        self._min_per_district = min_per_district
        self._max_per_district = max_per_district
        return self

    def with_strategy(self, strategy: str) -> "AllocationBuilder":
        self._strategy = strategy
        return self

    def with_districts(self, districts: Iterable[SeoulModel]) -> "AllocationBuilder":
        self._districts = list(districts)
        return self

    def add_district(self, district: SeoulModel) -> "AllocationBuilder":
        self._districts.append(district)
        return self

    def build(self) -> AllocationRequest:
        """설정값을 검증하고 AllocationRequest를 만든다. 조건이 맞지 않으면 AllocationBuildError."""
        missing = [
            name
            for name, value in (
                ("year", self._year),
                ("target_count", self._target_count),
                ("min_per_district", self._min_per_district),
                ("max_per_district", self._max_per_district),
                ("strategy", self._strategy),
            )
            if value is None
        ]
        if missing:
            raise AllocationBuildError(f"설정하지 않은 값이 있습니다: {', '.join(missing)}")
        for name, value in (
            ("year", self._year),
            ("target_count", self._target_count),
            ("min_per_district", self._min_per_district),
            ("max_per_district", self._max_per_district),
        ):
            if not isinstance(value, int) or isinstance(value, bool):
                raise AllocationBuildError(f"{name}는 정수여야 합니다.")

        if self._strategy not in STRATEGIES:
            raise AllocationBuildError(f"지원하지 않는 배분 전략입니다: {self._strategy}")
        if not MIN_YEAR <= self._year <= MAX_YEAR:
            raise AllocationBuildError(f"배분 연도는 {MIN_YEAR}~{MAX_YEAR}년 사이여야 합니다.")
        if self._target_count < 1:
            raise AllocationBuildError("신규 설치 목표는 1대 이상이어야 합니다.")
        if self._min_per_district < 0 or self._max_per_district < 1:
            raise AllocationBuildError("자치구별 최소는 0대 이상, 최대는 1대 이상이어야 합니다.")
        if self._min_per_district > self._max_per_district:
            raise AllocationBuildError("자치구별 최소가 최대보다 클 수 없습니다.")

        if not self._districts:
            raise AllocationBuildError("배분할 자치구가 없습니다.")
        if not all(isinstance(district, SeoulModel) for district in self._districts):
            raise AllocationBuildError("자치구는 SeoulModel이어야 합니다.")
        names = [district.district for district in self._districts]
        if len(names) != len(set(names)):
            raise AllocationBuildError("같은 자치구가 두 번 이상 들어 있습니다.")

        district_count = len(self._districts)
        min_total = district_count * self._min_per_district
        max_total = district_count * self._max_per_district
        if not min_total <= self._target_count <= max_total:
            raise AllocationBuildError(
                f"목표 {self._target_count:,}대는 {district_count}개 구 기준 {min_total:,}~{max_total:,}대 사이여야 합니다."
            )

        return AllocationRequest(
            year=self._year,
            target_count=self._target_count,
            min_per_district=self._min_per_district,
            max_per_district=self._max_per_district,
            strategy=self._strategy,
            districts=tuple(self._districts),
        )
