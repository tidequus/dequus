import asyncio
import math
import time
import uuid
from collections.abc import Callable
from datetime import datetime, timezone

from ...domain.constants.office_constants import OfficeConstants as O
from ...domain.vos.chat_body import ChatBody
from ..ports.office_broadcast_port import OfficeBroadcastPort
from ..ports.office_repository_port import OfficeRepositoryPort
from ..ports.office_state_port import OfficeStatePort

try:
    from shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef
    from shared.authz.domain.entities.authz_error import (
        AuthzAuthError,
        AuthzConfigError,
        AuthzConflictError,
        AuthzError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzStoreError,
        AuthzValidationError,
    )
    from shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
except ImportError:
    from backend.shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef
    from backend.shared.authz.domain.entities.authz_error import (
        AuthzAuthError,
        AuthzConfigError,
        AuthzConflictError,
        AuthzError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzStoreError,
        AuthzValidationError,
    )
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

NOT_FOUND = "요청한 공간을 찾을 수 없습니다."


class OfficeAccessRevokedError(AuthzForbiddenError):
    """연결 중 다시 확인한 권한이 없거나 확인할 수 없음. 라우터는 이 오류를 받으면 소켓을 닫는다 (fail-closed).
    이 클래스 자체는 권한 회수. 아래 두 하위 클래스로 세션 만료와 확인 실패를 구분한다 (닫을 때 이유만 다르다)."""


class OfficeSessionExpiredError(OfficeAccessRevokedError):
    """로그인(토큰)이 만료되었거나 유효하지 않음. 권한 회수가 아니므로 다시 로그인하라고 안내한다."""


class OfficeAccessCheckFailedError(OfficeAccessRevokedError):
    """네트워크·데이터 서버·내부 오류로 권한을 확인하지 못함. 허용하지 않고 닫되 권한 회수로 표시하지 않는다."""


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def channel(floor_number: int) -> str:
    return f"{floor_number}:office"


def inside(box: tuple, x: float, y: float) -> bool:
    left, top, right, bottom = box
    return left <= x <= right and top <= y <= bottom


def passable(previous: str, current: str) -> bool:
    """두 위치 구역 사이를 바로 오갈 수 있는가. 방·회의실과 복도 사이는 그 문 구역을 거쳐야 한다 (벽 통과 금지)."""
    if previous == current:
        return True
    for zone, other in ((previous, current), (current, previous)):
        if zone.startswith("door:"):
            return other in ("corridor", zone[len("door:"):])
    return False


class OfficeInteractor:
    """가상 사무실 실시간 싱크 유스케이스 (연결 하나당 하나).

    입장 판정(3층은 들어갈 수 있는 방 계산) → 접속 등록 → 이동·앉기·채팅(규칙은 모두 여기서 검사) → 퇴장.
    상태 저장과 알림은 포트로만 한다. 이벤트 종류:
    joined / moved / left / seated / stood / chat / meeting_members (모양은 presenter 참고)
    """

    def __init__(
        self,
        repository: OfficeRepositoryPort,
        state: OfficeStatePort,
        broadcast: OfficeBroadcastPort,
        authz: AuthzInteractor,
        clock: Callable[[], datetime] = utc_now,
        monotonic: Callable[[], float] = time.monotonic,
        revalidate_seconds: float | None = None,
    ):
        self.repository = repository
        self.state = state
        self.broadcast = broadcast
        self.authz = authz
        self.clock = clock
        self.monotonic = monotonic
        self.last_move_at: float | None = None
        self.last_chat_at: float | None = None
        # 이 연결의 캐릭터가 회의실 안에 있는가 (회의실 채팅을 받을 수 있는가)
        self.in_meeting = False
        # 이미 감사 로그를 남긴 거부 (같은 방을 계속 두드려도 한 번만 남긴다)
        self.denied_rooms: set[int] = set()
        # 민감한 동작(앉기·채팅·다른 구역 들어가기) 전에 권한을 다시 확인할 때 쓰는 이 연결의 토큰
        self.access_token = ""
        # 마지막으로 받아들인 위치의 구역 ("room:n" / "meeting" / "corridor"). 구역이 바뀔 때 권한을 다시 확인한다
        self.zone: str | None = None
        # 주기 재확인 간격 (None이면 층별 기본값). 재확인은 한 번에 하나만 돌고, 마지막으로 확인한 시각(이벤트 루프 시계)을 남긴다
        self.revalidate_seconds = revalidate_seconds
        self.revalidate_lock = asyncio.Lock()
        self.last_revalidated_at: float | None = None
        # 이 연결의 회원 (입장 판정 때 서버가 확인한 값)과 마지막으로 받아들인 위치 (착석 거리·동선 판정에 쓴다)
        self.user_id: str | None = None
        self.position: tuple[float, float] | None = None
        # 오너가 이 회원을 내보냈다 (라우터가 기다리다가 연결을 닫는다)
        self.kicked = asyncio.Event()
        # 이미 감사 로그를 남긴 오너 전용 기능 거부 (같은 기능을 계속 눌러도 한 번만 남긴다)
        self.denied_owner_actions: set[str] = set()

    # ------------------------------------------------------------ 입장
    def authorize(self, access_token: str, floor_number: int) -> dict:
        """토큰 확인 → 등록된 회원인지 → 층 권한 → (3층) 들어갈 수 있는 방. 저장소를 부르므로 동기 함수다."""
        if floor_number not in O.FLOOR_NUMBERS:
            raise AuthzNotFoundError(NOT_FOUND)
        principal = self.authz.authenticate(access_token)
        self.authz.require_active(principal)
        if principal.principal_type != "user" or principal.status != "active":
            raise AuthzForbiddenError("가상 본사에 등록되지 않은 계정입니다. 초대를 먼저 수락해 주세요.")
        now = self.clock()
        if not self.authz.can_enter_floor(principal, floor_number, now):
            raise AuthzNotFoundError(NOT_FOUND)
        self.access_token = access_token
        self.user_id = principal.principal_id
        is_owner = self.authz.is_owner(principal, now)
        profile = self.repository.get_profile(principal.principal_id) or {}
        character = None if is_owner else self.repository.get_character(principal.principal_id)
        member = {
            "user_id": principal.principal_id,
            "presence_id": str(uuid.uuid4()),
            "character_name": O.OWNER_TAG_NAME if is_owner else (profile.get("character_name") or O.UNNAMED),
            "job_title": profile.get("job_title"),
            "character": {"line": character["line"], "base_key": character["base_key"], "layers": dict(character.get("layers") or {})}
            if character and character.get("line") else None,
            "is_owner": is_owner,
        }
        if floor_number == O.ZONED_FLOOR:
            member.update(self._team_rooms(principal, is_owner, now))
        return member

    def _team_rooms(self, principal: AuthzEntity, is_owner: bool, now: datetime) -> dict:
        """3층 방 번호(1~5) = office_key가 hq3_room_n인 활성 department 사무실. 들어갈 수 있는 방은 can_act(enter)로 정한다.
        내 방(home_room)은 내 역할이 배정된 사무실의 방 (오너는 1번). 사무실이 없는 방은 오너만 들어간다."""
        by_key = {office["office_key"]: office for office in self.repository.list_team_offices(
            O.ZONED_FLOOR, O.TEAM_OFFICE_TYPE, tuple(O.ROOM_OFFICE_KEYS.values()))}
        offices = [by_key[key] for key in O.ROOM_OFFICE_KEYS.values() if key in by_key]
        scoped = {assignment.scope_office_id for assignment in principal.active_assignments(now) if assignment.scope_office_id}
        rooms, allowed, home = [], [], None
        office_ids: dict[int, str] = {}
        occupants = self.repository.list_office_occupants([office["id"] for office in offices], O.NAMEPLATE_ROLES, now) if offices else {}
        for number in sorted(O.ROOMS):
            office = by_key.get(O.ROOM_OFFICE_KEYS[number])
            if office is not None:
                office_ids[number] = office["id"]
                ref = OfficeRef(id=office["id"], floor_number=O.ZONED_FLOOR, office_type=O.TEAM_OFFICE_TYPE, is_active=True)
                can_enter = self.authz.can_act(principal, "enter", ref, now)
            else:
                can_enter = is_owner
            if can_enter:
                allowed.append(number)
                if home is None and not is_owner and office is not None and office["id"] in scoped:
                    home = number
            # 명패: 1번 방은 오너(용이), 나머지는 그 사무실에 배정된 사람의 닉네임 (없으면 비움)
            occupant = O.OWNER_TAG_NAME if number == O.OWNER_HOME_ROOM else (occupants.get(office["id"]) if office else None)
            rooms.append({"room": number, "name": office["name"] if office else None, "allowed": can_enter, "occupant": occupant})
        if is_owner:
            home = O.OWNER_HOME_ROOM
        return {"home_room": home, "allowed_rooms": allowed, "rooms": rooms, "room_office_ids": office_ids}

    def revalidate(self, floor_number: int, member: dict) -> None:
        """연결 중 권한 다시 확인 (저장소를 부르므로 동기 함수). 토큰·계정 상태·층 권한을 매번 새로 읽는다.
        권한이 없으면 OfficeAccessRevokedError, 토큰이 만료됐으면 OfficeSessionExpiredError,
        확인 자체가 실패하면 OfficeAccessCheckFailedError (모두 fail-closed: 연결을 닫는다).
        3층은 들어갈 수 있는 방을 새로 계산해 member에 반영한다."""
        try:
            principal = self.authz.authenticate(self.access_token)
            self.authz.require_active(principal)
            now = self.clock()
            allowed = (
                principal.principal_type == "user"
                and principal.status == "active"
                and principal.principal_id == member["user_id"]
                and self.authz.can_enter_floor(principal, floor_number, now)
            )
            is_owner = bool(allowed) and self.authz.is_owner(principal, now)
            rooms = self._team_rooms(principal, is_owner, now) if allowed and floor_number == O.ZONED_FLOOR else None
        except AuthzAuthError as error:  # 토큰 만료·무효: 권한이 바뀐 것이 아니라 다시 로그인해야 한다
            raise OfficeSessionExpiredError("로그인이 만료되어 연결을 끊습니다. 다시 로그인해 주세요.") from error
        except (AuthzStoreError, AuthzConfigError) as error:  # 데이터 서버 연결·응답·설정 문제: 확인 실패
            raise OfficeAccessCheckFailedError("권한을 확인하지 못해 연결을 끊습니다. 잠시 후 다시 들어와 주세요.") from error
        except AuthzError as error:
            raise OfficeAccessRevokedError("권한이 바뀌어 연결을 끊습니다. 다시 들어와 주세요.") from error
        except Exception as error:  # 권한을 확인할 수 없으면 허용하지 않는다
            raise OfficeAccessCheckFailedError("권한을 확인하지 못해 연결을 끊습니다. 잠시 후 다시 들어와 주세요.") from error
        if not allowed:
            raise OfficeAccessRevokedError("이 층에 들어올 권한이 없어져 연결을 끊습니다.")
        # 오너 여부도 매번 DB에서 새로 읽은 값으로 바꾼다 (오너 관리 기능은 이 값으로만 허용한다)
        member["is_owner"] = is_owner
        if rooms is not None:
            member.update(rooms)

    def revalidate_interval(self, floor_number: int) -> float:
        if self.revalidate_seconds is not None:
            return self.revalidate_seconds
        return O.REVALIDATE_SECONDS_TEAM_FLOOR if floor_number == O.ZONED_FLOOR else O.REVALIDATE_SECONDS

    async def _recheck(self, floor_number: int, member: dict) -> None:
        """revalidate를 이벤트 루프 밖에서 실행한다. 동작 때 확인과 주기 확인이 겹쳐 돌지 않게 한 번에 하나만."""
        async with self.revalidate_lock:
            await asyncio.to_thread(self.revalidate, floor_number, member)
            self.last_revalidated_at = asyncio.get_running_loop().time()

    async def watch_access(self, floor_number: int, member: dict) -> None:
        """연결이 살아 있는 동안 권한을 주기적으로 다시 확인한다 (R-56: 메시지가 없는 연결도 포함).
        끝나지 않고, 권한이 없거나 확인할 수 없으면 OfficeAccessRevokedError로 끝난다. 라우터가 연결을 닫으며 취소한다.
        그 사이 채팅·앉기·구역 이동으로 이미 확인했으면 그 시각부터 다시 센다 (불필요한 DB 조회를 줄인다)."""
        loop = asyncio.get_running_loop()
        while True:
            interval = self.revalidate_interval(floor_number)
            last = self.last_revalidated_at if self.last_revalidated_at is not None else loop.time()
            self.last_revalidated_at = last
            remaining = interval - (loop.time() - last)
            if remaining > 0:
                await asyncio.sleep(remaining)
                continue
            await self._recheck(floor_number, member)

    def subscribe(self, floor_number: int, handler: Callable[[dict], None]) -> str:
        """이 연결이 받을 알림을 구독한다. 회의실 채팅은 회의실 안에 있을 때만 넘긴다.
        오너의 내보내기(kicked)는 화면으로 넘기지 않고, 대상 회원의 연결이면 닫으라고 표시만 한다 (user_id는 밖으로 나가지 않는다)."""
        def deliver(event: dict) -> None:
            if event["type"] == "kicked":
                if self.user_id is not None and event["user_id"] == self.user_id:
                    self.kicked.set()
                return
            if event["type"] == "chat" and event["channel"] == O.MEETING_CHANNEL and not self.in_meeting:
                return
            handler(event)
        return self.broadcast.subscribe(channel(floor_number), deliver)

    def unsubscribe(self, subscription_id: str) -> None:
        self.broadcast.unsubscribe(subscription_id)

    def areas(self, floor_number: int, member: dict) -> list[tuple]:
        """걸을 수 있는 칸. 3층은 복도·회의실·들어갈 수 있는 방, 다른 층은 빈 목록(제한 없음)."""
        if floor_number != O.ZONED_FLOOR:
            return []
        return [*O.CORRIDORS, O.MEETING_AREA] + [O.ROOMS[number] for number in member.get("allowed_rooms", [])]

    async def enter(self, floor_number: int, member: dict) -> dict:
        """접속을 등록하고 처음 보낼 전체 상태를 돌려준다.
        {"member", "members", "home_room", "areas", "start", "rooms", "chats", "meeting_members", "is_owner", "meeting_locked"}
        — 자리는 첫 위치를 받을 때 알린다."""
        member = await self.state.add_connection(floor_number, member)
        # authorize가 방금 권한을 확인했다: 주기 재확인은 여기서부터 센다
        self.last_revalidated_at = asyncio.get_running_loop().time()
        zoned = floor_number == O.ZONED_FLOOR
        home = member.get("home_room")
        start = (O.ROOM_STARTS[home] if home else O.CORRIDOR_START) if zoned else None
        return {
            "member": member,
            "members": await self.state.snapshot(floor_number),
            "home_room": home,
            "areas": self.areas(floor_number, member),
            "start": start,
            "rooms": [{"room": r["room"], "name": r["name"], "allowed": r["allowed"], "occupant": r["occupant"]} for r in member.get("rooms", [])],
            "chats": await self.state.recent_chats(floor_number, O.TEAM_CHANNEL) if zoned else [],
            "meeting_members": await self.state.meeting_members(floor_number) if zoned else [],
            "is_owner": bool(member.get("is_owner")),
            "meeting_locked": await self.state.meeting_locked(floor_number) if zoned else False,
        }

    # ------------------------------------------------------------ 이동
    async def _check_position(self, floor_number: int, member: dict, x: float, y: float) -> None:
        if not (0 <= x <= O.ROOM_WIDTH and 0 <= y <= O.ROOM_HEIGHT):
            raise AuthzValidationError("방 밖의 위치입니다.")
        if floor_number != O.ZONED_FLOOR or any(inside(box, x, y) for box in self.areas(floor_number, member)):
            return
        room = next((number for number, box in O.ROOMS.items() if inside(box, x, y)), None)
        if room is not None and room not in self.denied_rooms:
            self.denied_rooms.add(room)
            await asyncio.to_thread(self.repository.write_audit, {
                "actor_type": "user",
                "actor_id": member["user_id"],
                "action": "office.enter",
                "resource_type": "office",
                "resource_id": member.get("room_office_ids", {}).get(room),
                "floor_number": floor_number,
                "result": "denied",
                "detail": {"room": room},
            })
        raise AuthzForbiddenError("다른 사람의 사무실에는 들어갈 수 없습니다.")

    @staticmethod
    def _zone(x: float, y: float) -> str:
        if inside(O.MEETING_AREA, x, y):
            return "meeting"
        room = next((number for number, box in O.ROOMS.items() if inside(box, x, y)), None)
        return f"room:{room}" if room is not None else "corridor"

    @staticmethod
    def _path_zone(x: float, y: float) -> str:
        """동선 판정용 구역: 문 구역("door:room:n" / "door:meeting")을 먼저 보고, 아니면 회의실·방·복도."""
        door = next((target for box, target in O.DOOR_ZONES if inside(box, x, y)), None)
        if door is not None:
            return f"door:{door}"
        if inside(O.MEETING_AREA, x, y):
            return O.MEETING_ROOM
        room = next((number for number, box in O.ROOMS.items() if inside(box, x, y)), None)
        return f"room:{room}" if room is not None else "corridor"

    async def _check_route(self, floor_number: int, member: dict, x: float, y: float) -> None:
        """3층 동선: 지난 위치에서 문을 거치지 않고 벽 너머로 옮기지 못한다. 회의실이 잠겼으면 오너만 새로 들어간다."""
        previous = self.position
        if previous is not None and not passable(self._path_zone(*previous), self._path_zone(x, y)):
            raise AuthzForbiddenError("벽을 지나갈 수 없습니다. 문으로 드나들어 주세요.")
        entering_meeting = inside(O.MEETING_AREA, x, y) and (previous is None or not inside(O.MEETING_AREA, *previous))
        if entering_meeting and not member.get("is_owner") and await self.state.meeting_locked(floor_number):
            raise AuthzForbiddenError("오너가 회의실을 잠가 지금은 들어갈 수 없습니다.")

    def position_correction(self) -> dict | None:
        """이동이 거부된 뒤 이 연결에만 보낼 마지막으로 받아들인 위치 (화면이 캐릭터를 그 자리로 되돌린다)."""
        if self.position is None:
            return None
        return {"type": "correction", "x": self.position[0], "y": self.position[1]}

    async def move(self, floor_number: int, member: dict, x: float, y: float) -> list[dict]:
        """위치를 알리고, 이 연결에만 보낼 이벤트(회의실 들어감·나감)를 돌려준다.
        3층에서 첫 위치가 아니고 방이나 회의실로 구역이 바뀌면 받아들이기 전에 권한을 다시 확인한다."""
        if floor_number == O.ZONED_FLOOR:
            zone = self._zone(x, y)
            if self.zone is not None and zone != self.zone and zone != "corridor":
                await self._recheck(floor_number, member)
        await self._check_position(floor_number, member, x, y)
        if floor_number == O.ZONED_FLOOR:
            await self._check_route(floor_number, member, x, y)
            self.zone = zone
        # 받아들인 위치 (아래 초당 횟수 제한으로 알리지 않는 이동도 위치는 맞다)
        self.position = (x, y)
        now = self.monotonic()
        if self.last_move_at is not None and now - self.last_move_at < O.MIN_MOVE_INTERVAL_SECONDS:
            return []
        self.last_move_at = now
        result = await self.state.update_position(floor_number, member["user_id"], x, y)
        if result is None:
            return []
        stored, is_new = result
        if is_new:
            event = {"type": "joined", "member": stored}
        else:
            event = {"type": "moved", "presence_id": stored["presence_id"], "x": x, "y": y}
        await self.broadcast.publish(channel(floor_number), event)
        # 같은 계정의 다른 연결(탭)이 의자에서 멀어지면 의자를 비운다: 서버 좌석과 다른 사람 화면이 어긋나지 않게
        seat = stored.get("seat")
        if seat is not None and math.dist((x, y), O.SEAT_POINTS[seat]) > O.SIT_RADIUS:
            await self.stand(floor_number, member)
        if floor_number != O.ZONED_FLOOR:
            return []
        return await self._update_meeting(floor_number, member, inside(O.MEETING_AREA, x, y))

    async def _update_meeting(self, floor_number: int, member: dict, now_inside: bool) -> list[dict]:
        if now_inside == self.in_meeting:
            return []
        self.in_meeting = now_inside
        if await self.state.set_in_meeting(floor_number, member["user_id"], now_inside):
            await self._publish_meeting_members(floor_number)
        chats = await self.state.recent_chats(floor_number, O.MEETING_CHANNEL) if now_inside else []
        return [{"type": "meeting", "inside": now_inside, "chats": chats}]

    async def _publish_meeting_members(self, floor_number: int) -> None:
        members = await self.state.meeting_members(floor_number)
        await self.broadcast.publish(channel(floor_number), {"type": "meeting_members", "presence_ids": members})

    # ------------------------------------------------------------ 의자
    async def sit(self, floor_number: int, member: dict, seat: int) -> None:
        if floor_number != O.ZONED_FLOOR:
            raise AuthzValidationError("의자는 3층에서만 함께 씁니다.")
        if not 0 <= seat < len(O.SEAT_ROOMS):
            raise AuthzValidationError("없는 의자입니다.")
        room = O.SEAT_ROOMS[seat]
        await self._recheck(floor_number, member)
        if room != O.MEETING_ROOM and room not in member.get("allowed_rooms", []):
            raise AuthzForbiddenError("다른 사람의 사무실 의자에는 앉을 수 없습니다.")
        # 착석 거리: 서버가 받아들인 마지막 위치가 그 의자에 다가가는 곳 가까이여야 한다 (멀리서 의자를 차지하지 못한다)
        if self.position is None or math.dist(self.position, O.SEAT_POINTS[seat]) > O.SIT_RADIUS:
            raise AuthzValidationError("의자 가까이 가서 앉아 주세요.")
        if not await self.state.take_seat(floor_number, member["user_id"], seat):
            raise AuthzConflictError("이미 다른 사람이 앉아 있는 의자입니다.")
        await self.broadcast.publish(channel(floor_number), {"type": "seated", "presence_id": member["presence_id"], "seat": seat})

    async def stand(self, floor_number: int, member: dict) -> None:
        if await self.state.release_seat(floor_number, member["user_id"]) is not None:
            await self.broadcast.publish(channel(floor_number), {"type": "stood", "presence_id": member["presence_id"]})

    # ------------------------------------------------------------ 채팅 (team: 3층 전체, meeting: 회의실 안)
    async def chat(self, floor_number: int, member: dict, chat_channel: str, raw_body: str) -> None:
        if floor_number != O.ZONED_FLOOR or chat_channel not in O.CHAT_CHANNELS:
            raise AuthzValidationError("채팅은 3층에서만 할 수 있습니다.")
        if chat_channel == O.MEETING_CHANNEL and not self.in_meeting:
            raise AuthzForbiddenError("회의실 안에서만 회의실 채팅을 할 수 있습니다.")
        try:
            body = ChatBody(raw_body).value
        except ValueError as error:
            raise AuthzValidationError(str(error)) from error
        now = self.monotonic()
        if self.last_chat_at is not None and now - self.last_chat_at < O.MIN_CHAT_INTERVAL_SECONDS:
            raise AuthzValidationError("메시지를 너무 빨리 보내고 있습니다. 잠시 후 다시 보내 주세요.")
        self.last_chat_at = now
        await self._recheck(floor_number, member)
        message = {
            "message_id": uuid.uuid4().hex,
            "presence_id": member["presence_id"],
            "character_name": member["character_name"],
            "body": body,
            "created_at": self.clock().isoformat(),
        }
        await self.state.append_chat(floor_number, chat_channel, message, O.CHAT_HISTORY_LIMIT)
        await self.broadcast.publish(channel(floor_number), {"type": "chat", "channel": chat_channel, "message": message})

    # ------------------------------------------------------------ 오너 관리 (3층 운영 통제)
    async def _require_owner(self, floor_number: int, member: dict, action: str) -> None:
        """오너만 쓰는 관리 기능. 오너 여부는 화면이 보낸 값이 아니라 지금 DB에서 다시 읽은 권한으로 정한다.
        오너가 아니면 거부하고 (연결마다 기능당 한 번) 감사 로그를 남긴다."""
        if floor_number != O.ZONED_FLOOR:
            raise AuthzValidationError("관리 기능은 3층에서만 쓸 수 있습니다.")
        await self._recheck(floor_number, member)
        if member.get("is_owner"):
            return
        if action not in self.denied_owner_actions:
            self.denied_owner_actions.add(action)
            await asyncio.to_thread(self.repository.write_audit, self._audit_row(member, floor_number, action, "denied", None, {}))
        raise AuthzForbiddenError("오너만 사용할 수 있는 관리 기능입니다.")

    @staticmethod
    def _audit_row(member: dict, floor_number: int, action: str, result: str, target_user_id: str | None, detail: dict) -> dict:
        return {
            "actor_type": "user",
            "actor_id": member["user_id"],
            "action": action,
            "resource_type": "user" if target_user_id else "floor",
            "resource_id": target_user_id,
            "floor_number": floor_number,
            "result": result,
            "detail": detail,
        }

    async def _audit_owner_action(self, member: dict, floor_number: int, action: str, target_user_id: str | None, detail: dict) -> None:
        """처리한 오너 관리 작업을 남긴다. 기록이 실패해도 이미 한 조치(퇴장·좌석 해제·잠금)는 되돌리지 않고 오너에게 알린다."""
        try:
            await asyncio.to_thread(self.repository.write_audit, self._audit_row(member, floor_number, action, "allowed", target_user_id, detail))
        except AuthzError as error:
            raise AuthzStoreError("처리했지만 감사 기록을 남기지 못했습니다.") from error

    async def owner_kick(self, floor_number: int, member: dict, presence_id: str) -> None:
        """오너가 접속 중인 회원을 3층에서 내보낸다 (그 회원의 모든 창 연결을 닫는다). 권한은 바꾸지 않는다:
        다시 못 들어오게 하려면 기존 권한 회수(3층에서 내보내기)를 함께 쓴다."""
        await self._require_owner(floor_number, member, "office.kick")
        target = await self.state.find_member(floor_number, presence_id)
        if target is None:
            raise AuthzNotFoundError("지금 접속 중인 사람을 찾을 수 없습니다.")
        if target.get("is_owner") or target["user_id"] == member["user_id"]:
            raise AuthzForbiddenError("오너는 내보낼 수 없습니다.")
        await self.broadcast.publish(channel(floor_number), {"type": "kicked", "user_id": target["user_id"]})
        await self._audit_owner_action(member, floor_number, "office.kick", target["user_id"], {})

    async def owner_release_seat(self, floor_number: int, member: dict, seat: int) -> None:
        """오너가 다른 사람이 앉아 있는 의자를 비운다."""
        await self._require_owner(floor_number, member, "office.seat_release")
        if not 0 <= seat < len(O.SEAT_ROOMS):
            raise AuthzValidationError("없는 의자입니다.")
        holder = await self.state.release_seat_number(floor_number, seat)
        if holder is None:
            raise AuthzNotFoundError("비어 있는 의자입니다.")
        await self.broadcast.publish(channel(floor_number), {"type": "stood", "presence_id": holder["presence_id"]})
        await self._audit_owner_action(member, floor_number, "office.seat_release", holder["user_id"], {"seat": seat})

    async def owner_lock_meeting(self, floor_number: int, member: dict, locked: bool) -> None:
        """오너가 회의실을 잠그거나 연다. 잠그면 오너가 아닌 사람은 새로 들어가지 못한다 (이미 안에 있는 사람은 나갈 수 있다)."""
        await self._require_owner(floor_number, member, "office.meeting_lock")
        if not await self.state.set_meeting_locked(floor_number, locked):
            return
        await self.broadcast.publish(channel(floor_number), {"type": "meeting_lock", "locked": locked})
        await self._audit_owner_action(member, floor_number, "office.meeting_lock", None, {"locked": locked})

    # ------------------------------------------------------------ 퇴장
    async def leave(self, floor_number: int, member: dict) -> None:
        was_inside = self.in_meeting
        self.in_meeting = False
        removed = await self.state.remove_connection(floor_number, member["user_id"])
        if removed is not None and removed.get("x") is not None:
            await self.broadcast.publish(channel(floor_number), {"type": "left", "presence_id": removed["presence_id"]})
        if was_inside and removed is not None:
            await self._publish_meeting_members(floor_number)
