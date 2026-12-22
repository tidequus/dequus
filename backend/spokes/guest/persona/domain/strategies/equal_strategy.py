from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, apportion


class EqualStrategy(AllocationStrategy):
    key = "equal"
    label = "균등 배분"
    description = "모든 구에 같은 수량을 나눕니다. 나누어떨어지지 않는 나머지는 구 순서대로 1대씩 더합니다."

    def allocate(self, request: AllocationRequest) -> list[int]:
        scores = [1.0] * len(request.districts)
        return apportion(scores, request.min_per_district, request.max_per_district, request.target_count)
