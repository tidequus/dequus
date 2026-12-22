from fastapi import APIRouter, HTTPException

from ......domain.model.auth_model import (
    AuthRowsRequest,
    AuthRowsResponse,
    AuthSummaryResponse,
)
from ......use_cases.service.auth_service import AuthDataError, AuthService

router = APIRouter()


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
