from fastapi import APIRouter, Depends, HTTPException

from ......domain.model.admin_model import (
    AdminRowsRequest,
    AdminRowsResponse,
    AdminSummaryResponse,
)
from ......use_cases.interactors.admin_service import AdminDataError, AdminService

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session

# 오너만 쓴다: 토큰 없음 401, 오너가 아니면 403 (서비스는 확인을 통과한 뒤에만 실행된다)
router = APIRouter(dependencies=[Depends(require_owner_session)])


@router.get("/admin", response_model=AdminSummaryResponse)
def get_admin_summary():
    try:
        return AdminService().get_summary()
    except AdminDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.post("/admin/rows", response_model=AdminRowsResponse)
def get_admin_rows(request: AdminRowsRequest):
    try:
        return AdminService().get_rows(request.columns, request.limit)
    except AdminDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
