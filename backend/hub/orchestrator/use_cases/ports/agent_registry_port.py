from abc import ABC, abstractmethod

from .agent_port import AgentPort


class AgentRegistryPort(ABC):
    """등록된 에이전트 목록을 알려 주는 약속."""

    @abstractmethod
    def list_agents(self) -> list[AgentPort]:
        """등록 순서대로 에이전트 목록을 반환한다."""
