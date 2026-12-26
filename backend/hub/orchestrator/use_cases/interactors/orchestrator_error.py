class OrchestratorError(Exception):
    """오케스트레이터 예외의 공통 부모."""


class NoAgentMatchedError(OrchestratorError):
    """요청을 맡겠다는 에이전트가 하나도 없음. 라우터가 404로 바꾼다."""
