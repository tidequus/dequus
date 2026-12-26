import asyncio
import contextlib
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from ..presenter.office_presenter import OfficePresenter
from ..schema.office_schema import (
    OfficeChatMessage,
    OfficeClientMessage,
    OfficeKickMessage,
    OfficeMeetingLockMessage,
    OfficeMoveMessage,
    OfficeReleaseSeatMessage,
    OfficeSitMessage,
)
from ....websocket.office_connection_manager import OfficeConnectionManager
from ......adapter.outbound.messaging.memory_office_broadcast import MemoryOfficeBroadcast
from ......adapter.outbound.repositories.memory_office_state_repository import MemoryOfficeStateRepository
from ......adapter.outbound.repositories.supabase_office_repository import SupabaseOfficeRepository
from ......use_cases.interactor.office_interactor import (
    OfficeAccessCheckFailedError,
    OfficeAccessRevokedError,
    OfficeInteractor,
    OfficeSessionExpiredError,
)

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import SESSION_COOKIE, TRUSTED_ORIGINS
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from shared.authz.domain.entities.authz_error import AuthzError
    from shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import SESSION_COOKIE, TRUSTED_ORIGINS
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from backend.shared.authz.domain.entities.authz_error import AuthzError
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

# 라우터는 연결 수락·거절, 입력 검증, 유스케이스 호출, 결과 전달만 한다.
router = APIRouter()
REJECT = 1008  # 수락 전에 닫으면 브라우저에는 연결 실패(HTTP 403)로 보인다
REVOKED_REASON = "access_revoked"  # 연결 중 권한이 회수되어 닫을 때의 이유 (화면은 다시 연결하지 않는다)
EXPIRED_REASON = "session_expired"  # 로그인이 만료되어 닫을 때 (화면은 다시 연결하지 않고 다시 로그인하라고 안내한다)
CHECK_FAILED = 1011  # 권한을 확인하지 못해 닫을 때 (서버 쪽 문제: 정책 위반 1008이 아니다)
CHECK_FAILED_REASON = "access_check_failed"  # 화면은 평소처럼 다시 연결하고, 다시 연결할 때 권한을 처음부터 확인한다
KICKED_REASON = "removed_by_owner"  # 오너가 3층에서 내보냈을 때 (화면은 다시 연결하지 않는다)


def closing_for(error: BaseException | None) -> tuple[int, str]:
    """연결 중 확인이 실패한 이유를 닫는 코드·이유로 바꾼다. 알 수 없는 실패는 확인 실패로 닫는다 (허용하지 않음)."""
    if isinstance(error, OfficeSessionExpiredError):
        return REJECT, EXPIRED_REASON
    if isinstance(error, OfficeAccessRevokedError) and not isinstance(error, OfficeAccessCheckFailedError):
        return REJECT, REVOKED_REASON
    return CHECK_FAILED, CHECK_FAILED_REASON

# 서버 하나 기준 상태와 알림 (Redis로 바꿀 때는 이 두 줄의 어댑터만 바꾼다)
state = MemoryOfficeStateRepository()
broadcast = MemoryOfficeBroadcast()


def interactor() -> OfficeInteractor:
    return OfficeInteractor(SupabaseOfficeRepository(), state, broadcast, AuthzInteractor(SupabaseAuthzRepository()))


@router.websocket("/ws/office/{floor_number}")
async def office_socket(websocket: WebSocket, floor_number: int):
    """층별 가상 사무실 싱크 (3층은 개인 사무실·회의실·팀 채팅까지).
    공통 세션 쿠키(hq_session)로 인증하고, 허용된 출처에서 온 연결만 받는다."""
    token = websocket.cookies.get(SESSION_COOKIE, "")
    if websocket.headers.get("origin") not in TRUSTED_ORIGINS or not token:
        await websocket.close(code=REJECT)
        return
    use_case = interactor()
    try:
        member = await run_in_threadpool(use_case.authorize, token, floor_number)
    except AuthzError:
        await websocket.close(code=REJECT)
        return

    await websocket.accept()
    connection = OfficeConnectionManager(websocket)
    subscription_id = use_case.subscribe(floor_number, connection.push_event)
    entered = await use_case.enter(floor_number, member)
    member = entered["member"]
    connection.push(OfficePresenter.snapshot(entered))
    writer = asyncio.create_task(connection.run_writer())
    # 메시지가 없어도 권한을 주기적으로 다시 확인한다 (R-56). 회수·확인 실패면 이 작업이 오류로 끝나고 연결을 닫는다
    watcher = asyncio.create_task(use_case.watch_access(floor_number, member))
    # 오너가 이 회원을 내보내면 끝난다
    kicked = asyncio.create_task(use_case.kicked.wait())
    receiver: asyncio.Task | None = None
    closing: tuple[int, str] | None = None
    try:
        while True:
            # 메시지 받기·보내기 끝남·권한 회수 중 먼저 일어난 것을 처리한다 (받기에 시간 제한을 두지 않아 가만히 있는 정상 연결은 끊지 않는다)
            receiver = asyncio.create_task(websocket.receive_text())
            done, _ = await asyncio.wait({receiver, writer, watcher, kicked}, return_when=asyncio.FIRST_COMPLETED)
            if kicked in done:
                closing = (REJECT, KICKED_REASON)
                break
            if watcher in done:
                # 끝났다는 것 자체가 회수·만료·확인 실패다 (fail-closed). 오류 종류로 닫는 이유만 고른다
                closing = closing_for(watcher.exception())
                break
            if receiver not in done:
                break
            raw = receiver.result()
            receiver = None
            try:
                message = OfficeClientMessage.validate_python(json.loads(raw))
                if isinstance(message, OfficeMoveMessage):
                    for event in await use_case.move(floor_number, member, message.x, message.y):
                        connection.push(OfficePresenter.private(event))
                elif isinstance(message, OfficeSitMessage):
                    await use_case.sit(floor_number, member, message.seat)
                elif isinstance(message, OfficeChatMessage):
                    await use_case.chat(floor_number, member, message.channel, message.body)
                elif isinstance(message, OfficeKickMessage):
                    await use_case.owner_kick(floor_number, member, message.presence_id)
                elif isinstance(message, OfficeReleaseSeatMessage):
                    await use_case.owner_release_seat(floor_number, member, message.seat)
                elif isinstance(message, OfficeMeetingLockMessage):
                    await use_case.owner_lock_meeting(floor_number, member, message.locked)
                else:
                    await use_case.stand(floor_number, member)
            except (ValueError, ValidationError):
                connection.push(OfficePresenter.error("잘못된 메시지 형식입니다."))
            except OfficeAccessRevokedError as error:
                closing = closing_for(error)
                break
            except AuthzError as error:
                connection.push(OfficePresenter.error(str(error)))
                # 거부된 이동이면 화면의 캐릭터를 서버가 마지막으로 받아들인 자리로 되돌린다
                correction = use_case.position_correction() if isinstance(message, OfficeMoveMessage) else None
                if correction is not None:
                    connection.push(OfficePresenter.private(correction))
    except WebSocketDisconnect:
        pass
    finally:
        use_case.unsubscribe(subscription_id)
        await use_case.leave(floor_number, member)
        # 주기 재확인·받기·보내기 작업을 모두 멈춘다: 연결이 끝난 뒤 남아 도는 작업이 없게 한다
        for task in (watcher, kicked, receiver, writer):
            if task is not None:
                task.cancel()
        # 연결이 이미 끊겨 writer가 보내다 실패한 경우도 여기서 정리만 한다 (상태는 위에서 이미 비웠다)
        for task in (watcher, kicked, receiver, writer):
            if task is not None:
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await task
        if closing is not None:
            with contextlib.suppress(Exception):
                await websocket.close(code=closing[0], reason=closing[1])
