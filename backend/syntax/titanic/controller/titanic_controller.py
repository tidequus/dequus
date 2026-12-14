from fastapi import APIRouter, HTTPException

from ..model.titanic_model import FeatureProfileResponse, PreprocessRequest, PreprocessResponse
from ..service.titanic_service import TitanicService

router = APIRouter()


@router.get("/titanic")
def get_titanic():
    return TitanicService().extract_train_data()


@router.get("/titanic/features", response_model=FeatureProfileResponse)
def get_feature_profile():
    return TitanicService().extract_feature_profile()


@router.post("/titanic/preprocess", response_model=PreprocessResponse)
def preprocess_titanic(request: PreprocessRequest):
    try:
        return TitanicService().preprocess_train_data(
            [column.model_dump() for column in request.columns], request.pclass_scale
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

@router.get("/titanic/train")
def get_train_passengers():
    return None


@router.get("/titanic/test")
def get_test_passengers():
    return None


@router.get("/titanic/survivors")
def get_survivors():
    return None