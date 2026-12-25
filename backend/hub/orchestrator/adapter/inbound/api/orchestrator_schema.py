from typing import Annotated

from pydantic import BaseModel, StringConstraints


class OrchestratorRequest(BaseModel):
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class AgentResultItem(BaseModel):
    agent_name: str
    succeeded: bool
    output: dict | None
    error: str | None


class OrchestratorResponse(BaseModel):
    agent_names: list[str]
    results: list[AgentResultItem]
