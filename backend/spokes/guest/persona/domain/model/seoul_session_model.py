from pydantic import BaseModel


class SeoulSessionRequest(BaseModel):
    """화면(시뮬레이션 설정)에서 전송 버튼으로 보내는 상태값 묶음."""

    year: int
    target_count: int
    min_per_district: int
    max_per_district: int
    strategy: str


class DistrictAllocation(BaseModel):
    district: str
    current_cctv: int
    added_cctv: int
    # 검거율은 % 단위 (검거 ÷ 범죄 × 100)
    current_arrest_rate: float
    expected_arrest_rate: float


class SeoulSessionResponse(BaseModel):
    ok: bool
    year: int
    strategy: str
    strategy_label: str
    strategy_description: str
    target_count: int
    district_count: int
    min_total: int
    max_total: int
    average_per_district: float
    # 효과 모델: 검거율 = a + b·ln(인구 1만 명당 CCTV), 25개 구 단면 회귀
    model_coefficient: float
    model_correlation: float
    current_arrest_rate: float
    expected_arrest_rate: float
    allocations: list[DistrictAllocation]
