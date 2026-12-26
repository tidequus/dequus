from ....use_cases.ports.agent_port import AgentPort
from ....use_cases.ports.agent_registry_port import AgentRegistryPort


class AgentRegistry(AgentRegistryPort):
    """스포크 에이전트(AgentPort 구현)를 메모리에 등록 순서대로 보관한다."""

    def __init__(self):
        self._agents: dict[str, AgentPort] = {}

    def register(self, agent: AgentPort) -> None:
        if agent.name in self._agents:
            raise ValueError(f"이미 등록된 에이전트입니다: {agent.name}")
        self._agents[agent.name] = agent

    def list_agents(self) -> list[AgentPort]:
        return list(self._agents.values())


# 앱 전체가 함께 쓰는 레지스트리. 아직 등록된 스포크 에이전트가 없다.
agent_registry = AgentRegistry()
