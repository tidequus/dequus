from abc import ABC, abstractmethod
from pathlib import Path

from ....domain.strategies.learning_strategy import LearningStrategy


class TitanicUseCase(ABC):
    @abstractmethod
    def preprocess(self) -> None:
        """CSV 파일을 읽고 학습/테스트 데이터를 인코딩한다."""

    @abstractmethod
    def modeling(self, strategy: LearningStrategy) -> None:
        """학습 전략을 선택하거나 교체한다."""

    @abstractmethod
    def learning(self, strategy: LearningStrategy | None = None) -> dict[str, float]:
        """선택된 전략(또는 전체 전략)의 평가 점수를 반환한다."""

    @abstractmethod
    def postprocessing(self, strategy: LearningStrategy | None = None) -> list[int]:
        """전체 학습 데이터로 모델을 적합하고 테스트 예측 결과를 반환한다."""

    @abstractmethod
    def submit(self, output_path: str | Path | None = None) -> list[dict[str, int]]:
        """제출용 행 목록을 반환하고, 필요하면 CSV로 저장한다."""

    @abstractmethod
    def score_strategies(self) -> dict:
        """전략별 교차검증 점수, 베이스라인, 예측 집계를 반환한다."""

    @abstractmethod
    def predict_test(
        self, strategy: LearningStrategy | None = None, preview_count: int = 10
    ) -> dict:
        """테스트셋 예측을 수행하고 요약 및 미리보기 행을 반환한다."""
         
