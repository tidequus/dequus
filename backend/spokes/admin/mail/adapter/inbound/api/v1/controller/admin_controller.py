from fastapi import APIRouter, HTTPException

from ......domain.model.admin_model import (
    AdminRowsRequest,
    AdminRowsResponse,
    AdminSummaryResponse,
)
from ......use_cases.service.admin_service import AdminDataError, AdminService

router = APIRouter()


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
