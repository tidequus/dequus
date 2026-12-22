from fastapi import APIRouter, HTTPException

from ......domain.builder.allocation_builder import AllocationBuildError
from ......domain.model.seoul_session_model import SeoulSessionRequest, SeoulSessionResponse
from ......use_cases.service.seoul_service import SeoulDataError, SeoulOptimizationError, SeoulService

router = APIRouter()


@router.post("/seoul/session", response_model=SeoulSessionResponse)
def submit_session(session: SeoulSessionRequest):
    try:
        return SeoulService.from_session(session).allocate()
    except AllocationBuildError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except (SeoulDataError, SeoulOptimizationError) as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
