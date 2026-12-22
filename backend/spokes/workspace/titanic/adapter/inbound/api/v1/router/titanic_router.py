from fastapi import APIRouter, HTTPException

from ..schema.titanic_schema import (
    FeatureProfileResponse,
    ModelScoresResponse,
    PassengerPredictionRequest,
    PassengerPredictionResponse,
    PredictionResponse,
    PreprocessRequest,
    PreprocessResponse,
)
from ......use_cases.interactor.extract_interactor import ExtractInteractor, TitanicDataError
from ......use_cases.interactor.predict_interactor import PredictInteractor
from ......use_cases.interactor.titanic_interactor import TitanicInteractor

router = APIRouter()


@router.get("/titanic")
def get_titanic():
    try:
        return ExtractInteractor().extract_train_data()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.get("/titanic/features", response_model=FeatureProfileResponse)
def get_feature_profile():
    try:
        return ExtractInteractor().extract_feature_profile()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.post("/titanic/preprocess", response_model=PreprocessResponse)
def preprocess_titanic(request: PreprocessRequest):
    try:
        return ExtractInteractor().preprocess_train_data(
            [column.model_dump() for column in request.columns], request.pclass_scale
        )
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/titanic/model-scores", response_model=ModelScoresResponse)
def get_model_scores():
    try:
        return TitanicInteractor().score_strategies()
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error


@router.get("/titanic/predictions", response_model=PredictionResponse)
def get_test_predictions():
    try:
        return TitanicInteractor().predict_test()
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

@router.post("/titanic/predict", response_model=PassengerPredictionResponse)
def predict(request: PassengerPredictionRequest):
    try:
        return PredictInteractor().predict(request.gender, request.age, request.pclass)
    except TitanicDataError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error