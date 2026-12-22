from abc import ABC, abstractmethod


class PredictUseCase(ABC):
    @abstractmethod
    def predict(self, gender: str, age: float, pclass: int) -> dict:
        """성별, 나이, 객실 등급을 바탕으로 승객 생존 여부를 예측한다."""