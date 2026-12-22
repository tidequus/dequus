import math
from abc import ABC, abstractmethod
from collections.abc import Sequence

from ..model.allocation_request import AllocationRequest
from ..model.seoul_model import SeoulModel


class AllocationStrategy(ABC):
    """구별 CCTV 배분 전략. allocate()는 구 순서대로 추가 배분 수량을 반환한다.

    반환값은 모든 구에서 최소 ≤ 수량 ≤ 최대, 합계 = 목표를 만족해야 한다.
    """

    key: str
    label: str
    description: str

    @abstractmethod
    def allocate(self, request: AllocationRequest) -> list[int]:
        raise NotImplementedError


def cumulative_gain(district: SeoulModel, count: int) -> float:
    """CCTV count대를 추가했을 때의 기대 검거 증가분 (공통 효과 계수 b를 뺀 값).

    효과 모델: 예상 검거율 = 현재 검거율 + b·ln((기존+추가)/기존). b > 0이면 최적 배분은 b와 무관하다.
    """
    return district.crime * (math.log(district.cctv_count + count) - math.log(district.cctv_count))


def marginal_gain(district: SeoulModel, count: int) -> float:
    """count번째 추가 CCTV가 늘리는 기대 검거 증가분 (공통 계수 b를 뺀 값)."""
    return cumulative_gain(district, count) - cumulative_gain(district, count - 1)


def apportion(scores: Sequence[float], low: int, high: int, target: int) -> list[int]:
    """점수 비율대로 target을 나눈다. 구별 최소·최대를 넘는 몫은 나머지 구에 다시 나누고,
    정수로 맞출 때는 소수점 아래가 큰 구부터 1대씩 더한다 (같으면 점수가 큰 구, 그다음 구 순서).
    """
    count = len(scores)
    capacity = high - low
    remaining = float(target - low * count)
    shares = [0.0] * count
    active = list(range(count))
    while active and remaining > 0:
        total = sum(scores[index] for index in active)
        weights = {index: (scores[index] / total if total > 0 else 1 / len(active)) for index in active}
        capped = [index for index in active if remaining * weights[index] >= capacity]
        if not capped:
            for index in active:
                shares[index] = remaining * weights[index]
            break
        for index in capped:
            shares[index] = float(capacity)
            remaining -= capacity
            active.remove(index)

    added = [min(capacity, math.floor(share + 1e-9)) for share in shares]
    leftover = target - low * count - sum(added)
    order = sorted(range(count), key=lambda index: (-(shares[index] - added[index]), -scores[index], index))
    for index in order:
        if leftover <= 0:
            break
        if added[index] < capacity:
            added[index] += 1
            leftover -= 1
    return [low + value for value in added]
