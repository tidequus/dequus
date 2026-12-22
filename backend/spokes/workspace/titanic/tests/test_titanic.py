import pytest

from backend.spokes.workspace.titanic.use_cases.interactor.titanic_interactor import TitanicInteractor
from backend.spokes.workspace.titanic.domain.strategies.decision_tree_strategy import DecisionTreeStrategy


@pytest.fixture(scope="module")
def service():
    """Shared read-only state. Tests that call modeling() must use fresh_service."""
    service = TitanicInteractor()
    service.preprocess()
    return service


@pytest.fixture
def fresh_service():
    service = TitanicInteractor()
    service.preprocess()
    return service


class TestTitanic:
    def test_titsnic(self):
        assert True

    def test_preprocess(self, service):
        assert list(service.train.columns) == TitanicInteractor.FEATURE_COLUMNS
        assert list(service.test.columns) == TitanicInteractor.FEATURE_COLUMNS
        assert len(service.train) == len(service.label)
        assert set(service.label.unique()) <= {0, 1}
        assert len(service.test_ids) == len(service.test)

    def test_learning_before_preprocess_raises(self):
        with pytest.raises(RuntimeError):
            TitanicInteractor().learning()

    def test_learning_selected_strategy(self, service):
        scores = service.learning(DecisionTreeStrategy())
        assert list(scores) == ["DecisionTree"]
        assert 0.0 <= scores["DecisionTree"] <= 1.0

    def test_learning_all_strategies(self, service):
        scores = service.learning()
        assert list(scores) == [strategy.name for strategy in service.strategies]
        assert all(0.0 <= score <= 1.0 for score in scores.values())

    def test_postprocessing_without_strategy_raises(self, fresh_service):
        with pytest.raises(RuntimeError):
            fresh_service.postprocessing()

    def test_postprocessing(self, fresh_service):
        fresh_service.modeling(DecisionTreeStrategy())
        predictions = fresh_service.postprocessing()
        assert len(predictions) == len(fresh_service.test_ids)
        assert set(predictions) <= {0, 1}
        assert fresh_service.estimator is not None
        assert fresh_service.predictions == predictions

    def test_score_strategies(self):
        service = TitanicInteractor()
        result = service.score_strategies()
        scores = result["scores"]
        assert {score["name"] for score in scores} == {
            strategy.name for strategy in service.strategies
        }
        accuracies = [score["accuracy"] for score in scores]
        assert accuracies == sorted(accuracies, reverse=True)
        assert all(
            0.0 <= score[key] <= 1.0
            for score in scores
            for key in ("accuracy", "accuracy_std", "f1", "roc_auc")
        )
        assert (result["train_count"], result["test_count"]) == (891, 418)
        assert result["survivor_count"] + result["death_count"] == 891
        assert [baseline["name"] for baseline in result["baselines"]] == ["다수 클래스", "여성=생존"]
        assert [count["strategy_name"] for count in result["prediction_counts"]] == ["SVM", "DecisionTree"]

    def test_predict_test(self):
        result = TitanicInteractor().predict_test()
        assert result["strategy_name"] == "SVM"
        assert result["total_count"] == 418
        assert result["survivor_count"] + result["death_count"] == 418
        assert len(result["preview_rows"]) == 10
        assert result["preview_rows"][0]["passenger_id"] == 892
        assert {row["survived"] for row in result["preview_rows"]} <= {0, 1}
