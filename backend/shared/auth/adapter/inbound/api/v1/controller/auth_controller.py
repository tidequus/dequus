from fastapi import APIRouter, Depends, HTTPException

from ......domain.model.auth_model import (
    AuthRowsRequest,
    AuthRowsResponse,
    AuthSummaryResponse,
)
from ......use_cases.service.auth_service import AuthDataError, AuthService

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session

# 오너만 쓴다: 토큰 없음 401, 오너가 아니면 403 (서비스는 확인을 통과한 뒤에만 실행된다)
router = APIRouter(dependencies=[Depends(require_owner_session)])


@router.get("/auth", response_model=AuthSummaryResponse)
def get_auth_summary():
    try:
        return AuthService().get_summary()
    except AuthDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.post("/auth/rows", response_model=AuthRowsResponse)
def get_auth_rows(request: AuthRowsRequest):
    try:
        return AuthService().get_rows(request.columns, request.limit)
    except AuthDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
