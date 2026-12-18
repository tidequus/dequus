from pydantic import BaseModel


class SeoulSessionRequest(BaseModel):
    """화면(시뮬레이션 설정)에서 전송 버튼으로 보내는 상태값 묶음."""

    year: int
    target_count: int
    min_per_district: int
    max_per_district: int
    strategy: str


class SeoulSessionResponse(BaseModel):
    ok: bool
    year: int
    strategy: str
    strategy_label: str
    target_count: int
    district_count: int
    min_total: int
    max_total: int
    average_per_district: float
