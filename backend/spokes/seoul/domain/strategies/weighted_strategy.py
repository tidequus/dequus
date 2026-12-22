from ..model.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy, apportion

# 지표별 가중치 (합 1). CCTV 부족은 인구 1만 명당 CCTV의 역수(= 인구 ÷ CCTV)로 본다.
WEIGHTS = {"crime": 0.5, "population": 0.3, "cctv_shortage": 0.2}


class WeightedStrategy(AllocationStrategy):
    key = "weighted"
    label = "가중치 배분"
    description = (
        f"범죄 건수 {WEIGHTS['crime']:.0%} + 인구 {WEIGHTS['population']:.0%} + "
        f"CCTV 부족(인구 대비 CCTV가 적은 정도) {WEIGHTS['cctv_shortage']:.0%}로 합친 점수에 비례해 나눕니다."
    )

    def allocate(self, request: AllocationRequest) -> list[int]:
        districts = request.districts
        crime = [float(district.crime) for district in districts]
        population = [float(district.population) for district in districts]
        shortage = [district.population / district.cctv_count for district in districts]
        totals = (sum(crime), sum(population), sum(shortage))
        scores = [
            WEIGHTS["crime"] * c / totals[0] + WEIGHTS["population"] * p / totals[1] + WEIGHTS["cctv_shortage"] * s / totals[2]
            for c, p, s in zip(crime, population, shortage)
        ]
        return apportion(scores, request.min_per_district, request.max_per_district, request.target_count)
