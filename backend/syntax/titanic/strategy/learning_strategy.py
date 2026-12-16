from abc import ABC, abstractmethod

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.model_selection import StratifiedKFold, cross_val_score, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

class LearningStrategy(ABC):
    name: str

    @abstractmethod
    def create_model(self):
        """Return a new scikit-learn estimator."""

    def create_pipeline(self) -> Pipeline:
        preprocessing = ColumnTransformer(
            [
                ("nominal", OneHotEncoder(handle_unknown="ignore"),
                 ["Gender", "Title", "Embarked"]),
                ("ordinal", StandardScaler(),
                 ["Pclass", "AgeGroup", "FareBand"]),
            ],
            sparse_threshold=0.0,  # GaussianNB needs dense input.
        )
        return Pipeline([
            ("preprocessing", preprocessing),
            ("model", self.create_model()),
        ])

    @staticmethod
    def create_cv() -> StratifiedKFold:
        return StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    def execute(self, train: pd.DataFrame, label: pd.Series) -> float:
        scores = cross_val_score(
            self.create_pipeline(), train, label,
            cv=self.create_cv(), scoring="accuracy", error_score="raise",
        )
        return float(scores.mean())

    def evaluate(self, train: pd.DataFrame, label: pd.Series) -> dict[str, float]:
        """Same folds as execute(), with fold std, F1 and ROC-AUC."""
        return cross_validate_scores(self.create_pipeline(), train, label)


def cross_validate_scores(
    estimator, train: pd.DataFrame, label: pd.Series
) -> dict[str, float]:
    result = cross_validate(
        estimator, train, label,
        cv=LearningStrategy.create_cv(),
        scoring=["accuracy", "f1", "roc_auc"],
        error_score="raise",
    )
    return {
        "accuracy": float(result["test_accuracy"].mean()),
        "accuracy_std": float(result["test_accuracy"].std()),
        "f1": float(result["test_f1"].mean()),
        "roc_auc": float(result["test_roc_auc"].mean()),
    }