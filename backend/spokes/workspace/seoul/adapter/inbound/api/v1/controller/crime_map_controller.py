from fastapi import APIRouter, HTTPException

from ......domain.model.crime_map_model import CrimeMapResponse
from ......use_cases.service.crime_map_service import CrimeMapDataError, CrimeMapService

router = APIRouter()


@router.get("/seoul/crime-map", response_model=CrimeMapResponse)
def get_crime_map():
    try:
        return CrimeMapService().build_crime_map()
    except CrimeMapDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
