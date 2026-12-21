from fastapi import APIRouter

from ..model.office_model import OfficeResponse
from ..service.office_service import OfficeService

router = APIRouter(prefix="/office")


@router.get("", response_model=OfficeResponse)
def get_office():
    return OfficeService().get_office()
