from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, apportion


class ProportionalStrategy(AllocationStrategy):
    key = "proportional"
    label = "비례 배분"
    description = "2021년 범죄 발생 건수에 비례해 나눕니다. 최소·최대를 넘는 몫은 다른 구에 다시 나눕니다."

    def allocate(self, request: AllocationRequest) -> list[int]:
        scores = [float(district.crime) for district in request.districts]
        return apportion(scores, request.min_per_district, request.max_per_district, request.target_count)
