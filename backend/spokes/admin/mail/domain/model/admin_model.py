from pydantic import BaseModel, Field


class AdminSummaryResponse(BaseModel):
    row_count: int
    column_count: int
    columns: list[str]


class AdminRowsRequest(BaseModel):
    columns: list[str] = Field(min_length=1)
    limit: int = Field(default=10, ge=1, le=100)


class AdminRowsResponse(BaseModel):
    row_count: int
    columns: list[str]
    rows: list[dict[str, str]]
