import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import csr_matrix

from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, cumulative_gain, marginal_gain


class IntegerProgrammingError(Exception):
    """정수계획법 계산 실패."""


class IntegerProgrammingStrategy(AllocationStrategy):
    key = "integer_programming"
    label = "정수계획법"
    description = "기대 검거 건수 합을 최대화하는 정수계획 문제를 scipy milp로 풀어 최적해를 구합니다."

    def allocate(self, request: AllocationRequest) -> list[int]:
        """구별 배분 수량 x_i(정수)와 기대 검거 증가분 t_i로 세운 정수계획법.

        최대화 Σ t_i,  t_i ≤ 오목 이득 함수의 구간별 직선(정수 k ~ k+1),  Σ x_i = 목표,  최소 ≤ x_i ≤ 최대.
        이득 함수가 오목이라 구간 직선들의 최솟값이 정수점에서 원래 함수와 같다.
        """
        districts = request.districts
        count = len(districts)
        low, high = request.min_per_district, request.max_per_district
        if low == high:
            return [low] * count

        rows, columns, values, upper = [], [], [], []
        for index, district in enumerate(districts):
            for k in range(low, high):
                # 구간 [k, k+1]의 직선: t_i ≤ gain(k) + slope·(x_i − k)
                slope = marginal_gain(district, k + 1)
                row = len(upper)
                rows += [row, row]
                columns += [count + index, index]
                values += [1.0, -slope]
                upper.append(cumulative_gain(district, k) - slope * k)
        total_row = len(upper)
        rows += [total_row] * count
        columns += list(range(count))
        values += [1.0] * count

        matrix = csr_matrix((values, (rows, columns)), shape=(total_row + 1, count * 2))
        result = milp(
            c=np.r_[np.zeros(count), -np.ones(count)],
            constraints=LinearConstraint(
                matrix,
                np.r_[np.full(total_row, -np.inf), request.target_count],
                np.r_[upper, request.target_count],
            ),
            integrality=np.r_[np.ones(count), np.zeros(count)],
            bounds=Bounds(np.r_[np.full(count, low), np.full(count, -np.inf)], np.r_[np.full(count, high), np.full(count, np.inf)]),
        )
        if not result.success or result.x is None:
            raise IntegerProgrammingError(f"정수계획법 계산에 실패했습니다: {result.message}")
        return [int(round(value)) for value in result.x[:count]]
