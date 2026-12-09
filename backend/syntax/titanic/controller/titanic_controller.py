from fastapi import APIRouter

from ..service.titanic_service import TitanicService

router = APIRouter()


@router.get("/titanic")
async def get_titanic():
    result = TitanicService().extract_trrain_data()

    return [
        {"label": "학습 데이터", "value": result["train_count"]},
        {"label": "테스트 데이터", "value": result["test_count"]},
        {"label": "학습 데이터 생존자", "value": result["survived_count"]},
        {"label": "학습 데이터 생존율", "value": result["survival_rate"]},
    ]
