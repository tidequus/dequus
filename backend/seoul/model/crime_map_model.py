from pydantic import BaseModel


class CrimeMapMetric(BaseModel):
    key: str
    label: str


class CrimeMapDistrict(BaseModel):
    name: str
    name_eng: str
    crime: int
    crime_per_10k: float
    arrest: int
    cctv: int
    population: int
    # 지표 key별 5분위 단계 (0 = 낮음 ~ 4 = 높음)
    levels: dict[str, int]
    # GeoJSON Polygon 좌표 그대로: [ring][point] = [longitude, latitude]
    rings: list[list[list[float]]]


class PoliceStation(BaseModel):
    district: str
    latitude: float
    longitude: float


class CrimeMapResponse(BaseModel):
    metrics: list[CrimeMapMetric]
    districts: list[CrimeMapDistrict]
    police_stations: list[PoliceStation]
