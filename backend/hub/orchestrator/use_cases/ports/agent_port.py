from abc import ABC, abstractmethod


class AgentPort(ABC):
    """스포크 에이전트가 각자 어댑터로 구현하는 약속. 오케스트레이터(얼굴: 총괄 용마)는 이 인터페이스로만 에이전트를 부른다."""

    @property
    @abstractmethod
    def name(self) -> str:
        """레지스트리 안에서 에이전트를 구분하는 고유 이름."""

    @abstractmethod
    def can_handle(self, request: dict) -> bool:
        """받은 요청을 이 에이전트가 맡을 수 있는지 스스로 판단한다."""

    @abstractmethod
    def run(self, request: dict) -> dict:
        """받은 요청을 그대로 실행하고 결과를 반환한다."""
