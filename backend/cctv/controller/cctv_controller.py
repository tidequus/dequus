from fastapi import APIRouter, HTTPException

from ..model.cctv_model import (
    CctvRowsRequest,
    CctvRowsResponse,
    CctvSummaryResponse,
)
from ..service.cctv_service import CctvDataError, CctvService

router = APIRouter()


@router.get("/cctv", response_model=CctvSummaryResponse)
def get_cctv_summary():
    try:
        return CctvService().get_summary()
    except CctvDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.post("/cctv/rows", response_model=CctvRowsResponse)
def get_cctv_rows(request: CctvRowsRequest):
    try:
        return CctvService().get_rows(request.columns, request.limit)
    except CctvDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
