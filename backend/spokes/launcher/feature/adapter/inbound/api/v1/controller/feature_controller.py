from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel

from ......use_cases.service.feature_service import FeatureService

router = APIRouter(prefix="/feature")
feature_service = FeatureService()


class UploadFileResponse(BaseModel):
    file_name: str
    size_bytes: int
    row_count: int
    column_count: int
    columns: list[str]
    preview_rows: list[list[str | None]]


@router.get("")
def feature():
    return {"message": "Feature engineering page"}


@router.post("/preview", response_model=UploadFileResponse)
async def preview_file(request: Request, file_name: str = Query(min_length=1, max_length=255)):
    content = await request.body()
    try:
        return feature_service.preview_file(file_name, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/upload", response_model=UploadFileResponse)
async def upload_file(request: Request, file_name: str = Query(min_length=1, max_length=255)):
    content = await request.body()
    try:
        return feature_service.save_file(file_name, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
