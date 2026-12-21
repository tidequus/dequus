from pydantic import BaseModel, Field


class AuthSummaryResponse(BaseModel):
    row_count: int
    column_count: int
    columns: list[str]


class AuthRowsRequest(BaseModel):
    columns: list[str] = Field(min_length=1)
    limit: int = Field(default=10, ge=1, le=100)


class AuthRowsResponse(BaseModel):
    row_count: int
    columns: list[str]
    rows: list[dict[str, str]]
