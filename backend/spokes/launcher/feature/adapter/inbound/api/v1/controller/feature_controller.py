from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel

from ......use_cases.service.feature_service import MAX_UPLOAD_BYTES, FeatureService

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session

router = APIRouter(prefix="/feature")
feature_service = FeatureService()

# 받는 Content-Type. 브라우저는 CSV를 text/csv·application/vnd.ms-excel로, 형식을 모르면 빈 값(프론트가 octet-stream)으로 보낸다.
# 실제 형식은 서비스가 파일 앞부분 바이트로 다시 확인한다.
ALLOWED_CONTENT_TYPES = (
    "text/csv",
    "text/plain",
    "application/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
)
TOO_LARGE = f"파일은 {MAX_UPLOAD_BYTES // (1024 * 1024)}MB 이하만 업로드할 수 있습니다."


async def read_limited_body(request: Request) -> bytes:
    """본문을 상한까지만 읽는다. Content-Length가 크거나 실제로 상한을 넘으면 더 읽지 않고 413."""
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=415, detail="CSV 또는 엑셀(.xlsx, .xls) 파일만 업로드할 수 있습니다.")
    declared = request.headers.get("content-length")
    if declared is not None:
        if not declared.isdigit():
            raise HTTPException(status_code=400, detail="요청 크기를 확인할 수 없습니다.")
        if int(declared) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail=TOO_LARGE)
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail=TOO_LARGE)
        chunks.append(chunk)
    return b"".join(chunks)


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


# 미리보기·업로드는 오너만 쓴다 (파일이 백엔드 서버의 data 폴더에 저장되는 개인 작업 공간). 비로그인 401, 오너가 아니면 403.
@router.post("/preview", response_model=UploadFileResponse, dependencies=[Depends(require_owner_session)])
async def preview_file(request: Request, file_name: str = Query(min_length=1, max_length=255)):
    content = await read_limited_body(request)
    try:
        return feature_service.preview_file(file_name, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/upload", response_model=UploadFileResponse, dependencies=[Depends(require_owner_session)])
async def upload_file(request: Request, file_name: str = Query(min_length=1, max_length=255)):
    content = await read_limited_body(request)
    try:
        return feature_service.save_file(file_name, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except OSError as exc:
        # 서버 경로·OS 오류 내용은 응답에 싣지 않는다.
        raise HTTPException(status_code=500, detail="파일을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.") from exc
