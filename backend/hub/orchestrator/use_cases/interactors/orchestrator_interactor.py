from ..ports.agent_port import AgentPort
from ..ports.agent_registry_port import AgentRegistryPort
from .orchestrator_error import NoAgentMatchedError


class OrchestratorInteractor:
    """요청을 맡을 에이전트를 고르고, 받은 요청을 그대로 넘긴 뒤 결과를 모은다. 상태(속성)를 두지 않는다."""

    def __init__(self):
        pass

    def handle(self, request: dict, registry: AgentRegistryPort) -> dict:
        agents = [agent for agent in registry.list_agents() if agent.can_handle(request)]
        if not agents:
            raise NoAgentMatchedError("요청을 맡을 에이전트가 없습니다.")
        return {
            "agent_names": [agent.name for agent in agents],
            "results": [self._run(agent, request) for agent in agents],
        }

    @staticmethod
    def _run(agent: AgentPort, request: dict) -> dict:
        try:
            output = agent.run(request)
        except Exception as error:
            # 한 에이전트의 실패로 나머지 결과를 버리지 않는다. 실패는 결과에 그대로 남긴다.
            return {"agent_name": agent.name, "succeeded": False, "output": None, "error": f"{type(error).__name__}: {error}"}
        return {"agent_name": agent.name, "succeeded": True, "output": output, "error": None}
