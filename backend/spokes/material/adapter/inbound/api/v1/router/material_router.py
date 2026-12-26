import urllib.parse

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response
from starlette.concurrency import run_in_threadpool

from ..schema.material_schema import (
    UUID_PATTERN,
    MaterialCreateRequest,
    MaterialItem,
    MaterialListResponse,
    MaterialRecipientListResponse,
    MaterialUpdateRequest,
)
from ......adapter.outbound.repositories.supabase_material_repository import SupabaseMaterialRepository
from ......domain.constants.material_constants import MaterialConstants as M
from ......use_cases.interactor.material_interactor import MaterialInteractor

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import request_token
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from shared.authz.domain.entities.authz_error import AuthzError
    from shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import request_token
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from backend.shared.authz.domain.entities.authz_error import AuthzError
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

# 라우터는 요청 검증, 유스케이스 호출, 예외 → HTTP 상태 변환만 한다. 권한 판정은 MaterialInteractor가 한다.
router = APIRouter(prefix="/hq/materials")
MATERIAL_ID = Path(pattern=UUID_PATTERN)


def interactor() -> MaterialInteractor:
    return MaterialInteractor(SupabaseMaterialRepository(), AuthzInteractor(SupabaseAuthzRepository()))


def http_error(error: AuthzError) -> HTTPException:
    return HTTPException(status_code=error.status_code, detail=str(error))


async def read_capped_body(request: Request) -> bytes:
    """본문을 MAX_BYTES까지만 읽는다. 넘으면 413 (끝까지 받지 않는다)."""
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > M.MAX_BYTES:
        raise HTTPException(status_code=413, detail="파일은 4MB까지 올릴 수 있습니다.")
    chunks, size = [], 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > M.MAX_BYTES:
            raise HTTPException(status_code=413, detail="파일은 4MB까지 올릴 수 있습니다.")
        chunks.append(chunk)
    return b"".join(chunks)


@router.get("", response_model=MaterialListResponse)
def list_materials(access_token: str = Depends(request_token)):
    try:
        return interactor().list_materials(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/recipients", response_model=MaterialRecipientListResponse)
def list_recipients(access_token: str = Depends(request_token)):
    try:
        return interactor().list_recipients(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("", response_model=MaterialItem, status_code=201)
def create_material(request: MaterialCreateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().create_material(access_token, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.patch("/{material_id}", response_model=MaterialItem)
def update_material(request: MaterialUpdateRequest, material_id: str = MATERIAL_ID, access_token: str = Depends(request_token)):
    try:
        return interactor().update_material(access_token, material_id, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/{material_id}/file", response_model=MaterialItem)
async def attach_file(
    request: Request,
    material_id: str = MATERIAL_ID,
    filename: str = Query(min_length=1, max_length=M.MAX_FILENAME),
    access_token: str = Depends(request_token),
):
    """파일 한 개를 원본 바이트(application/octet-stream)로 받는다. 오너인지 먼저 확인한 뒤에 본문을 읽는다."""
    if request.headers.get("content-type", "").split(";")[0].strip() != "application/octet-stream":
        raise HTTPException(status_code=415, detail="파일은 application/octet-stream으로 보내 주세요.")
    use_case = interactor()
    try:
        principal = await run_in_threadpool(use_case.authorize_upload, access_token, material_id)
        content = await read_capped_body(request)
        return await run_in_threadpool(use_case.attach_file, principal, material_id, filename, content)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/{material_id}/download")
def download_material(material_id: str = MATERIAL_ID, access_token: str = Depends(request_token)):
    try:
        result = interactor().download(access_token, material_id)
    except AuthzError as error:
        raise http_error(error) from error
    quoted = urllib.parse.quote(result["file_name"], safe="")
    return Response(
        content=result["content"],
        media_type=result["mime"],
        headers={
            # 항상 내려받기로만 준다 (브라우저 안에서 열지 않는다). 캐시에 남기지 않는다
            "Content-Disposition": f"attachment; filename=\"material\"; filename*=UTF-8''{quoted}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
            "Content-Security-Policy": "sandbox",
        },
    )
