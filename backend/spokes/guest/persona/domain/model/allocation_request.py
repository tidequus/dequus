from .seoul_model import SeoulModel


class AllocationRequest:
    """CCTV 배분 시뮬레이션 요청. AllocationBuilder.build()가 검증을 마친 뒤 만든다."""

    def __init__(
        self,
        year: int,
        target_count: int,
        min_per_district: int,
        max_per_district: int,
        strategy: str,
        districts: tuple[SeoulModel, ...],
    ):
        self._year = year
        self._target_count = target_count
        self._min_per_district = min_per_district
        self._max_per_district = max_per_district
        self._strategy = strategy
        self._districts = tuple(districts)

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

    @property
    def districts(self) -> tuple[SeoulModel, ...]:
        return self._districts

    def __repr__(self) -> str:
        return (
            f"AllocationRequest(year={self._year}, target_count={self._target_count}, "
            f"range=({self._min_per_district}, {self._max_per_district}), strategy={self._strategy!r}, "
            f"districts={len(self._districts)})"
        )
