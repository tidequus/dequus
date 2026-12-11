from fastapi import APIRouter

from ..service.titanic_service import TitanicService

router = APIRouter()


@router.get("/titanic")
def get_titanic():
    return TitanicService().extract_train_data()

@router.get("/titanic/train")
def get_train_passengers():
    return None


@router.get("/titanic/test")
def get_test_passengers():
    return None


@router.get("/titanic/survivors")
def get_survivors():
    return None