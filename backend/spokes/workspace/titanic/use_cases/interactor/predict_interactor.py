import pandas as pd

from ..ports.input.predict_use_case import PredictUseCase
from .titanic_interactor import TitanicInteractor

from ...domain.entities.titanic_model import TitanicModel
from ...domain.strategies.svm_strategy import SVMStrategy


class PredictInteractor(PredictUseCase):
    """API: predict whether one passenger survives from gender, age and class."""

    def __init__(self, learning_service: TitanicInteractor | None = None):
        self.learning_service = learning_service or TitanicInteractor()

    def predict(self, gender: str, age: float, pclass: int) -> dict:
        """Train SVM on train.csv and predict the passenger entered on the form.

        Features the form does not ask for are derived from the inputs:
        Title from gender and age (Master/Mr, Miss/Mrs), FareBand from class
        (1st high, 2nd middle, 3rd low), Embarked fixed to S (most frequent).
        """
        if gender == "male":
            title = "Master" if age < 13 else "Mr"
        else:
            title = "Miss" if age < 18 else "Mrs"

        passenger = TitanicModel(
            passenger_id=0,
            survived=None,
            pclass=pclass,
            name=f"Passenger, {title}.",
            gender=gender,
            age=age,
            sib_sp=0,
            parch=0,
            ticket="",
            fare=None,
            cabin=None,
            embarked="S",
        )
        features = passenger.to_features()
        features["FareBand"] = {1: 1, 2: 2, 3: 3}[pclass]

        service = self.learning_service
        service.preprocess()
        service.modeling(SVMStrategy())
        service.postprocessing()
        row = pd.DataFrame([features], columns=service.FEATURE_COLUMNS)
        survived = int(service.estimator.predict(row)[0])

        return {"strategy_name": service.strategy.name, "survived": survived}