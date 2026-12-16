from pydantic import BaseModel, Field


class CctvSummaryResponse(BaseModel):
    row_count: int
    column_count: int
    columns: list[str]


class CctvRowsRequest(BaseModel):
    columns: list[str] = Field(min_length=1)
    limit: int = Field(default=10, ge=1, le=100)


class CctvRowsResponse(BaseModel):
    row_count: int
    columns: list[str]
    rows: list[dict[str, str]]
