from fastapi import APIRouter, Depends, HTTPException

from ....use_cases.interactors.orchestrator_error import NoAgentMatchedError
from ....use_cases.interactors.orchestrator_interactor import OrchestratorInteractor
from ..agent.agent_registry import agent_registry
from .orchestrator_schema import OrchestratorRequest, OrchestratorResponse

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import require_owner_session

# 허브 오케스트레이터 (얼굴: 총괄 용마, 프론트 agents.ts의 code "orchestrator"). 오너 전용.
# 라우터는 요청 검증, 유스케이스 호출, 예외 → HTTP 상태 변환만 한다.
router = APIRouter(prefix="/hub/orchestrator", dependencies=[Depends(require_owner_session)])


@router.post("/requests", response_model=OrchestratorResponse)
def create_request(request: OrchestratorRequest):
    try:
        return OrchestratorInteractor().handle(request.model_dump(), agent_registry)
    except NoAgentMatchedError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
