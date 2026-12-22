from pathlib import Path
import csv

import pandas as pd
from sklearn.dummy import DummyClassifier

from ..ports.input.titanic_use_case import TitanicUseCase

from ...domain.entities.titanic_model import TitanicModel
from ...domain.strategies.decision_tree_strategy import DecisionTreeStrategy
from ...domain.strategies.learning_strategy import LearningStrategy, cross_validate_scores
from ...domain.strategies.logistic_regression_strategy import LogisticRegressionStrategy
from ...domain.strategies.naive_bayes_strategy import NaiveBayesStrategy
from ...domain.strategies.random_forest_strategy import RandomForestStrategy
from ...domain.strategies.svm_strategy import SVMStrategy
from ...domain.strategies.xgboost_strategy import XGBoostStrategy
from .extract_interactor import read_csv, read_train


class TitanicInteractor(TitanicUseCase):
    """Context: organizes the workflow and delegates algorithms to strategies."""

    FEATURE_COLUMNS = [
        "Pclass", "Gender", "Title", "AgeGroup", "FareBand", "Embarked",
    ]

    def __init__(self):
        self.train: pd.DataFrame | None = None
        self.label: pd.Series | None = None
        self.test: pd.DataFrame | None = None
        self.test_ids: list[int] = []

        self.strategy: LearningStrategy | None = None
        self.estimator = None
        self.predictions: list[int] | None = None

        self.strategies = [
            DecisionTreeStrategy(),
            RandomForestStrategy(),
            LogisticRegressionStrategy(),
            NaiveBayesStrategy(),
            SVMStrategy(),
            XGBoostStrategy(),
        ]

    @staticmethod
    def encode_row(row: dict[str, str]) -> dict[str, int]:
        return TitanicModel.from_row(row).to_features()

    def preprocess(self) -> None:
        """Load CSV files and encode each passenger."""
        train_rows = read_train()
        test_rows = read_csv("test.csv")

        train = pd.DataFrame(
            [self.encode_row(row) for row in train_rows],
            columns=self.FEATURE_COLUMNS,
        )
        test = pd.DataFrame(
            [self.encode_row(row) for row in test_rows],
            columns=self.FEATURE_COLUMNS,
        )
        label = pd.Series(
            [int(row["Survived"]) for row in train_rows],
            name="Survived",
        )
        test_ids = [int(row["PassengerId"]) for row in test_rows]

        self.train, self.test, self.label, self.test_ids = (
            train, test, label, test_ids
        )
        self.estimator = None
        self.predictions = None

    def modeling(self, strategy: LearningStrategy) -> None:
        """Select or replace the learning strategy."""
        self.strategy = strategy
        self.estimator = None
        self.predictions = None

    def learning(
        self, strategy: LearningStrategy | None = None
    ) -> dict[str, float]:
        """Evaluate one strategy, or all six if none has been selected."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        strategies = [selected] if selected is not None else self.strategies

        return {
            strategy.name: float(strategy.execute(self.train, self.label))
            for strategy in strategies
        }

    def postprocessing(
        self, strategy: LearningStrategy | None = None
    ) -> list[int]:
        """Fit the selected strategy on the full train set and predict."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        if selected is None:
            raise RuntimeError("modeling()으로 학습 전략을 먼저 선택하세요.")

        estimator = selected.create_pipeline()
        estimator.fit(self.train, self.label)
        predictions = [int(value) for value in estimator.predict(self.test)]

        self.strategy = selected
        self.estimator = estimator
        self.predictions = predictions

        return predictions

    def submit(
        self, output_path: str | Path | None = None
    ) -> list[dict[str, int]]:
        """Return Kaggle submission data; optionally save it to a local CSV."""
        if self.predictions is None:
            raise RuntimeError("postprocessing()을 먼저 실행하세요.")

        rows = [
            {"PassengerId": passenger_id, "Survived": survived}
            for passenger_id, survived in zip(self.test_ids, self.predictions)
        ]

        if output_path is not None:
            with Path(output_path).open(
                "w", encoding="utf-8", newline=""
            ) as file:
                writer = csv.DictWriter(
                    file, fieldnames=["PassengerId", "Survived"]
                )
                writer.writeheader()
                writer.writerows(rows)

        return rows

    def score_strategies(self) -> dict:
        """API: baseline table — data size, CV scores, baselines, test predictions."""
        self.preprocess()

        scores = sorted(
            (
                {
                    "name": strategy.name,
                    **{
                        key: round(value, 4)
                        for key, value in strategy.evaluate(self.train, self.label).items()
                    },
                }
                for strategy in self.strategies
            ),
            key=lambda item: item["accuracy"],
            reverse=True,
        )

        majority = cross_validate_scores(
            DummyClassifier(strategy="most_frequent"), self.train, self.label
        )
        female_rule = (self.train["Gender"] == 2).astype(int)
        baselines = [
            {
                "name": "다수 클래스",
                "accuracy": round(majority["accuracy"], 4),
                "f1": round(majority["f1"], 4),
                "roc_auc": round(majority["roc_auc"], 4),
            },
            {
                "name": "여성=생존",
                "accuracy": round(float((female_rule == self.label).mean()), 4),
                "f1": None,
                "roc_auc": None,
            },
        ]

        prediction_counts = []
        for strategy in (SVMStrategy(), DecisionTreeStrategy()):
            predictions = self.postprocessing(strategy)
            survivor_count = sum(predictions)
            prediction_counts.append({
                "strategy_name": strategy.name,
                "survivor_count": survivor_count,
                "death_count": len(predictions) - survivor_count,
            })

        survivor_count = int(self.label.sum())
        return {
            "train_count": len(self.train),
            "test_count": len(self.test),
            "feature_count": len(self.FEATURE_COLUMNS),
            "survivor_count": survivor_count,
            "death_count": len(self.label) - survivor_count,
            "scores": scores,
            "baselines": baselines,
            "prediction_counts": prediction_counts,
        }

    def predict_test(
        self, strategy: LearningStrategy | None = None, preview_count: int = 10
    ) -> dict:
        """API: predict test.csv (SVM by default) and summarize the result."""
        self.preprocess()
        self.modeling(strategy if strategy is not None else SVMStrategy())
        self.postprocessing()
        rows = self.submit()

        names = {
            int(row["PassengerId"]): row["Name"] for row in read_csv("test.csv")
        }
        total_count = len(rows)
        survivor_count = sum(row["Survived"] for row in rows)
        return {
            "strategy_name": self.strategy.name,
            "total_count": total_count,
            "survivor_count": survivor_count,
            "death_count": total_count - survivor_count,
            "survival_rate": round(survivor_count / total_count * 100, 2),
            "preview_rows": [
                {
                    "passenger_id": row["PassengerId"],
                    "name": names[row["PassengerId"]],
                    "survived": row["Survived"],
                }
                for row in rows[:preview_count]
            ],
        }

    def _require_preprocessed(self) -> None:
        if self.train is None or self.test is None or self.label is None:
            raise RuntimeError("preprocess()를 먼저 실행하세요.")