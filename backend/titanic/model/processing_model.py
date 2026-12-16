from typing import Literal

from pydantic import BaseModel, Field


class TitanicModel:
    def __init__(self):
        pass
                   
 
    


class MethodOption(BaseModel):
    value: str
    label: str


class FeatureProfile(BaseModel):
    key: str
    column_name: str
    korean_name: str
    data_type: Literal["integer", "float", "string"]
    scale: Literal["nominal", "ordinal", "interval", "ratio"]
    is_target: bool
    recommended: bool
    missing_count: int | None
    missing_rate: float | None
    outlier_count: int | None
    outlier_lower: float | None
    outlier_upper: float | None
    default_method: str | None
    method_options: list[MethodOption]


class FeatureProfileResponse(BaseModel):
    original_features: list[FeatureProfile]
    derived_features: list[FeatureProfile]


class PreprocessColumn(BaseModel):
    key: str
    method: str


class PreprocessRequest(BaseModel):
    columns: list[PreprocessColumn] = Field(min_length=1)
    pclass_scale: Literal["ordinal", "nominal"]


class PreprocessedColumn(BaseModel):
    key: str
    column_name: str
    korean_name: str
    missing_count: int


class PreprocessResponse(BaseModel):
    row_count: int
    dropped_row_count: int
    columns: list[PreprocessedColumn]
    preview_rows: list[dict[str, str | int | float | None]]


class ModelScore(BaseModel):
    name: str
    accuracy: float
    accuracy_std: float
    f1: float
    roc_auc: float


class BaselineScore(BaseModel):
    name: str
    accuracy: float
    f1: float | None
    roc_auc: float | None


class PredictionCount(BaseModel):
    strategy_name: str
    survivor_count: int
    death_count: int


class ModelScoresResponse(BaseModel):
    train_count: int
    test_count: int
    feature_count: int
    survivor_count: int
    death_count: int
    scores: list[ModelScore]
    baselines: list[BaselineScore]
    prediction_counts: list[PredictionCount]


class PredictedPassenger(BaseModel):
    passenger_id: int
    name: str
    survived: Literal[0, 1]


class PredictionResponse(BaseModel):
    strategy_name: str
    total_count: int
    survivor_count: int
    death_count: int
    survival_rate: float
    preview_rows: list[PredictedPassenger]


class PassengerPredictionRequest(BaseModel):
    gender: Literal["male", "female"]
    age: float = Field(ge=0, le=100)
    pclass: Literal[1, 2, 3]


class PassengerPredictionResponse(BaseModel):
    strategy_name: str
    survived: Literal[0, 1]
