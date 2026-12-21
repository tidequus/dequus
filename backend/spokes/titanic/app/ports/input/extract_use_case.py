from abc import ABC, abstractmethod


class ExtractUseCase(ABC):
    @abstractmethod
    def extract_train_data(self) -> dict[str, int | float]:
        """학습/테스트 데이터 요약 통계를 반환한다."""

    @abstractmethod
    def extract_feature_profile(self) -> dict[str, list[dict]]:
        """원본 및 파생 피처 메타데이터와 결측/이상치 통계를 반환한다."""

    @abstractmethod
    def preprocess_train_data(
        self, columns: list[dict[str, str]], pclass_scale: str
    ) -> dict:
        """선택한 컬럼과 처리 방법을 적용해 전처리 결과를 반환한다."""
