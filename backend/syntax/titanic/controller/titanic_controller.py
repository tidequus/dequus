from fastapi import APIRouter, HTTPException

from ..model.processing_model import (
    FeatureProfileResponse,
    ModelScoresResponse,
    PredictionResponse,
    PreprocessRequest,
    PreprocessResponse,
)
from ..service.extract_service import TitanicDataError, TitanicService
from ..service.titanic_service import TitanicService as TitanicLearningService

router = APIRouter()


@router.get("/titanic")
def get_titanic():
    try:
        return TitanicService().extract_train_data()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.get("/titanic/features", response_model=FeatureProfileResponse)
def get_feature_profile():
    try:
        return TitanicService().extract_feature_profile()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.post("/titanic/preprocess", response_model=PreprocessResponse)
def preprocess_titanic(request: PreprocessRequest):
    try:
        return TitanicService().preprocess_train_data(
            [column.model_dump() for column in request.columns], request.pclass_scale
        )
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/titanic/model-scores", response_model=ModelScoresResponse)
def get_model_scores():
    try:
        return TitanicLearningService().score_strategies()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.get("/titanic/predictions", response_model=PredictionResponse)
def get_test_predictions():
    try:
        return TitanicLearningService().predict_test()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error

@router.get("/titanic/train")
def get_train_passengers():
    return None


@router.get("/titanic/test")
def get_test_passengers():
    return None


@router.get("/titanic/survivors")
def get_survivors():
    return None