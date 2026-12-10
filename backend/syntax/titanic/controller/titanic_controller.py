from fastapi import APIRouter

from ..service.titanic_service import TitanicService

router = APIRouter()


@router.get("/titanic")
async def get_titanic():
    return TitanicService().extract_train_data()
