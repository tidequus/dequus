from pydantic import BaseModel


class OfficeAgent(BaseModel):
    key: str
    name: str


class OfficeDepartment(BaseModel):
    key: str
    name: str
    # 화면 색 구분용 키 (orange, violet, emerald, blue, coral, pink, amber)
    color: str
    agents: list[OfficeAgent]


class OfficeCommander(BaseModel):
    name: str
    description: str


class OfficeInfrastructure(BaseModel):
    key: str
    name: str
    technology: str


class OfficeSummary(BaseModel):
    commander_count: int
    department_count: int
    agent_count: int
    infrastructure_count: int


class OfficeResponse(BaseModel):
    title: str
    motto: str
    summary: OfficeSummary
    commander: OfficeCommander
    # 화면 배치 순서: 위 3개, 가운데 줄 왼쪽·오른쪽, 아래 왼쪽·오른쪽
    departments: list[OfficeDepartment]
    infrastructure: list[OfficeInfrastructure]
