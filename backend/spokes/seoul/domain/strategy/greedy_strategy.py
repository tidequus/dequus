import heapq

from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, marginal_gain


class GreedyStrategy(AllocationStrategy):
    key = "greedy"
    label = "탐욕 알고리즘"
    description = (
        "최소 수량을 먼저 주고, 남은 수량은 기대 검거 증가가 가장 큰 구에 1대씩 배정합니다. "
        "효과가 체감하는 오목 함수라 정수계획법과 같은 최적해가 나옵니다."
    )

    def allocate(self, request: AllocationRequest) -> list[int]:
        districts = request.districts
        added = [request.min_per_district] * len(districts)
        heap = [
            (-marginal_gain(district, added[index] + 1), index)
            for index, district in enumerate(districts)
            if added[index] < request.max_per_district
        ]
        heapq.heapify(heap)
        for _ in range(request.target_count - sum(added)):
            _, index = heapq.heappop(heap)
            added[index] += 1
            if added[index] < request.max_per_district:
                heapq.heappush(heap, (-marginal_gain(districts[index], added[index] + 1), index))
        return added
