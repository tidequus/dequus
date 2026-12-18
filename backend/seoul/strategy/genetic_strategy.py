import numpy as np

from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, apportion

POPULATION_SIZE = 60
GENERATIONS = 300
ELITE_COUNT = 2
TOURNAMENT_SIZE = 3
MUTATION_RATE = 0.4
MAX_MUTATION_STEP = 5
SEED = 42


class GeneticStrategy(AllocationStrategy):
    key = "genetic"
    label = "유전 알고리즘"
    description = (
        f"배분안 {POPULATION_SIZE}개를 {GENERATIONS}세대 동안 선택·교차·변이시켜 기대 검거 건수가 큰 안을 찾습니다. "
        f"근사 해법이라 최적해보다 조금 낮을 수 있으며, 시드({SEED})를 고정해 같은 입력이면 같은 결과가 나옵니다."
    )

    def allocate(self, request: AllocationRequest) -> list[int]:
        districts = request.districts
        count = len(districts)
        low, high, target = request.min_per_district, request.max_per_district, request.target_count
        if low == high:
            return [low] * count

        rng = np.random.default_rng(SEED)
        crime = np.array([district.crime for district in districts], dtype=float)
        cctv = np.array([district.cctv_count for district in districts], dtype=float)

        def fitness(population: np.ndarray) -> np.ndarray:
            # 기대 검거 증가분 합 (공통 효과 계수 b를 뺀 값)
            return (crime * (np.log(cctv + population) - np.log(cctv))).sum(axis=-1)

        def repair(plan: np.ndarray) -> np.ndarray:
            """범위를 벗어나거나 합계가 목표와 다른 배분안을 무작위로 맞춘다."""
            plan = np.clip(plan, low, high)
            difference = target - int(plan.sum())
            while difference != 0:
                movable = np.flatnonzero(plan < high) if difference > 0 else np.flatnonzero(plan > low)
                picked = rng.choice(movable, size=min(abs(difference), movable.size), replace=False)
                plan[picked] += 1 if difference > 0 else -1
                difference += -picked.size if difference > 0 else picked.size
            return plan

        def tournament(population: np.ndarray, scores: np.ndarray) -> np.ndarray:
            entrants = rng.choice(len(population), size=TOURNAMENT_SIZE, replace=False)
            return population[entrants[np.argmax(scores[entrants])]]

        def mutate(plan: np.ndarray) -> np.ndarray:
            """한 구에서 다른 구로 1~MAX_MUTATION_STEP대를 옮긴다."""
            donors, receivers = np.flatnonzero(plan > low), np.flatnonzero(plan < high)
            if donors.size == 0 or receivers.size == 0:
                return plan
            donor, receiver = rng.choice(donors), rng.choice(receivers)
            if donor == receiver:
                return plan
            step = min(int(rng.integers(1, MAX_MUTATION_STEP + 1)), plan[donor] - low, high - plan[receiver])
            plan[donor] -= step
            plan[receiver] += step
            return plan

        # 초기 배분안: 무작위 점수 비율로 나눈 안
        population = np.array(
            [apportion(rng.dirichlet(np.ones(count)), low, high, target) for _ in range(POPULATION_SIZE)]
        )
        for _ in range(GENERATIONS):
            scores = fitness(population)
            elite = population[np.argsort(-scores)[:ELITE_COUNT]]
            children = [plan.copy() for plan in elite]
            while len(children) < POPULATION_SIZE:
                first, second = tournament(population, scores), tournament(population, scores)
                ratio = rng.random()
                child = repair(np.rint(ratio * first + (1 - ratio) * second).astype(int))
                if rng.random() < MUTATION_RATE:
                    child = mutate(child)
                children.append(child)
            population = np.array(children)

        best = population[np.argmax(fitness(population))]
        return [int(value) for value in best]
