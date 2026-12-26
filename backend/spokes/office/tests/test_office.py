import time
from contextlib import ExitStack
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from backend.shared.authz.domain.entities.authz_error import AuthzAuthError, AuthzStoreError
from backend.spokes.office.adapter.inbound.api.v1.router import office_router as module
from backend.spokes.office.adapter.outbound.messaging.memory_office_broadcast import MemoryOfficeBroadcast
from backend.spokes.office.adapter.outbound.repositories.memory_office_state_repository import MemoryOfficeStateRepository
from backend.spokes.office.domain.constants.office_constants import OfficeConstants
from backend.spokes.office.use_cases.interactor.office_interactor import OfficeInteractor
from backend.spokes.office.use_cases.ports.office_repository_port import OfficeRepositoryPort

ORIGIN = "http://localhost:5173"
OFFICE = "/ws/office/3"

# 3층 방 번호 n = office_key가 hq3_room_n인 사무실. 5번 방은 사무실이 없다 (오너만 들어간다)
OFFICES = [{"id": f"office-{n}", "name": f"{n}번 사무실", "office_key": f"hq3_room_{n}"} for n in range(1, 5)]
ROOM_KEYS = tuple(f"hq3_room_{n}" for n in range(1, 6))
# 연결 중 권한 회수·확인 실패를 흉내 낸다 (fixture가 테스트마다 비운다)
REVOKED: set[str] = set()
AUTH_DOWN: list[bool] = []
EXPIRED: set[str] = set()  # 토큰이 만료된 사용자 (Supabase가 401을 돌려준 것과 같다)
STORE_DOWN: list[bool] = []  # 데이터 서버에 연결하지 못함 (네트워크 오류: AuthzStoreError)
# user-1은 오너, user-2~4는 자기 방(2~4번 사무실)에 배정, user-5~9는 배정이 없다
SCOPES = {"user-2": "office-2", "user-3": "office-3", "user-4": "office-4"}
OWNER = "token-1"
CORRIDORS = [[1112.0, 680.0, 2232.0, 770.0], [1112.0, 680.0, 1250.0, 1170.0],
             [2094.0, 680.0, 2232.0, 1170.0], [1112.0, 1090.0, 2232.0, 1170.0]]
MEETING_AREA = [1250.0, 770.0, 2094.0, 1090.0]
ROOM = {1: [1112.0, 446.0, 2232.0, 680.0], 2: [60.0, 446.0, 1112.0, 790.0], 3: [2232.0, 446.0, 3284.0, 790.0],
        4: [60.0, 870.0, 1112.0, 1170.0], 5: [2232.0, 870.0, 3284.0, 1170.0]}
IN_ROOM = {1: (1672, 600), 2: (586, 700), 3: (2758, 700), 4: (586, 1000), 5: (2758, 1000)}
IN_CORRIDOR = (1672, 1130)
IN_MEETING = (1672, 1000)
MEETING_SEAT = 5  # 0~4는 사무실 1~5의 책상 의자, 5~12는 회의실 의자


def headers(token: str | None = None, origin: str = ORIGIN) -> dict:
    result = {"origin": origin}
    if token:
        result["cookie"] = f"hq_session={token}"
    return result


class FakeAuthz:
    """token-1 … token-9 만 통과 (user-1 …). 3층만 들어갈 수 있다. user-1은 오너."""

    def authenticate(self, token):
        if AUTH_DOWN:
            raise RuntimeError("Supabase 연결 실패")
        if STORE_DOWN:
            raise AuthzStoreError("데이터 서버에 연결할 수 없습니다.")
        if not token.startswith("token-") or token.replace("token", "user") in EXPIRED:
            raise AuthzAuthError("로그인이 만료되었거나 유효하지 않습니다.")
        user_id = token.replace("token", "user")
        scope = SCOPES.get(user_id)
        assignments = [SimpleNamespace(scope_office_id=scope)] if scope else []
        return SimpleNamespace(principal_type="user", principal_id=user_id, status="active",
                               active_assignments=lambda now: assignments)

    def require_active(self, principal):
        return None

    def can_enter_floor(self, principal, floor_number, now):
        return floor_number == 3 and principal.principal_id not in REVOKED

    def is_owner(self, principal, now):
        return principal.principal_id == "user-1"

    def can_act(self, principal, action, office, now):
        return action == "enter" and (self.is_owner(principal, now) or SCOPES.get(principal.principal_id) == office.id)


class FakeRepository(OfficeRepositoryPort):
    def get_profile(self, user_id):
        return {"character_name": f"회원{user_id[-1]}", "job_title": None, "status": "active"}

    def get_character(self, user_id):
        return None

    def __init__(self):
        self.audits: list[dict] = []
        self.offices = OFFICES

    def list_team_offices(self, floor_number, office_type, office_keys):
        assert (floor_number, office_type, office_keys) == (3, "department", ROOM_KEYS)
        return [office for office in self.offices if office["office_key"] in office_keys]

    def list_office_occupants(self, office_ids, role_keys, now):
        assert role_keys == ("department_manager", "team_leader", "team_member")
        return {office_id: f"회원{office_id[-1]}" for user_id, office_id in SCOPES.items() if office_id in office_ids}

    def write_audit(self, row):
        self.audits.append(row)


@pytest.fixture
def repository():
    for flags in (REVOKED, AUTH_DOWN, EXPIRED, STORE_DOWN):
        flags.clear()
    yield FakeRepository()
    for flags in (REVOKED, AUTH_DOWN, EXPIRED, STORE_DOWN):
        flags.clear()


@pytest.fixture
def client(monkeypatch, repository):
    state, broadcast = MemoryOfficeStateRepository(), MemoryOfficeBroadcast()
    ticks = iter(range(100_000))  # 시계가 매번 1초씩 가서 초당 횟수 제한에 걸리지 않는다
    monkeypatch.setattr(module, "interactor", lambda: OfficeInteractor(
        repository, state, broadcast, FakeAuthz(), monotonic=lambda: float(next(ticks))))
    app = FastAPI()
    app.include_router(module.router)
    # 모든 소켓이 한 이벤트 루프를 쓰게 한다 (운영 uvicorn과 같다). with 없이 쓰면 소켓마다 루프가 따로 생겨
    # 메모리 알림이 다른 루프의 큐를 깨우지 못하는 경우가 생긴다
    with TestClient(app) as test_client:
        yield test_client


def receive_until(socket, kind: str, **match) -> dict:
    for _ in range(60):
        event = socket.receive_json()
        if event["type"] == kind and all(event.get(key) == value for key, value in match.items()):
            return event
    raise AssertionError(f"{kind} 이벤트가 오지 않았습니다")


def go(socket, point) -> None:
    socket.send_json({"type": "move", "x": point[0], "y": point[1]})


# 3층 동선: 방·회의실과 복도 사이는 문 구역(서버 DOOR_ZONES)을 거쳐야 한다. 방 n 문 가운데 → 문 밖 복도
DOOR = {1: (1672, 680), 2: (1112, 730), 3: (2232, 730), 4: (1112, 950), 5: (2232, 950)}
OUTSIDE_DOOR = {1: (1672, 740), 2: (1180, 730), 3: (2164, 730), 4: (1180, 950), 5: (2164, 950)}
FRONT_DOOR = (1672, 1110)
SEAT_FROM = OfficeConstants.SEAT_POINTS


def walk(socket, *points) -> None:
    for point in points:
        go(socket, point)


def walk_to_meeting(socket, home: int | None) -> None:
    """내 방(없으면 복도)에서 문을 지나 앞문으로 회의실에 들어간다."""
    if home:
        walk(socket, DOOR[home], OUTSIDE_DOOR[home], (OUTSIDE_DOOR[home][0], 1130))
    walk(socket, FRONT_DOOR, IN_MEETING)


def sit_at(socket, seat: int) -> None:
    """의자에 다가가는 곳까지 걸어간 뒤 앉는다 (서버 착석 거리 검증)."""
    go(socket, SEAT_FROM[seat])
    socket.send_json({"type": "sit", "seat": seat})


@pytest.mark.parametrize("path, request_headers", [
    (OFFICE, headers()),
    (OFFICE, headers("bad-token")),
    (OFFICE, headers("token-1", origin="https://evil.example")),
    ("/ws/office/2", headers("token-1")),
    ("/ws/office/9", headers("token-1")),
], ids=["no-token", "invalid-token", "untrusted-origin", "no-floor-access", "unknown-floor"])
def test_socket_rejects_entry(client, path, request_headers):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(path, headers=request_headers):
            pass


def test_member_gets_only_own_office(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        first = a.receive_json()
        assert (first["type"], first["home_room"], first["members"], first["chats"]) == ("snapshot", 2, [], [])
        assert first["areas"] == [*CORRIDORS, MEETING_AREA, ROOM[2]]
        assert first["start"] == {"x": 1050.0, "y": 730.0}
        assert [(r["room"], r["name"], r["allowed"]) for r in first["rooms"]] == [
            (1, "1번 사무실", False), (2, "2번 사무실", True), (3, "3번 사무실", False), (4, "4번 사무실", False), (5, None, False)]
        # 명패: 1번은 오너(용이), 2~4번은 그 사무실에 배정된 사람의 닉네임, 사무실이 없는 5번은 비운다
        assert [r["occupant"] for r in first["rooms"]] == ["용이", "회원2", "회원3", "회원4", None]
        go(a, IN_ROOM[2])
        joined = a.receive_json()
        assert joined["type"] == "joined" and joined["member"]["presence_id"] == first["me"]
        assert set(joined["member"]) == {"presence_id", "character_name", "job_title", "character", "is_owner", "seat", "x", "y"}


def test_owner_enters_every_office(client):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner:
        first = owner.receive_json()
        assert first["home_room"] == 1 and first["start"] == {"x": 1672.0, "y": 650.0}
        assert first["areas"] == [*CORRIDORS, MEETING_AREA] + [ROOM[n] for n in range(1, 6)]
        assert all(r["allowed"] for r in first["rooms"])
        walk(owner, IN_ROOM[3], DOOR[3], OUTSIDE_DOOR[3], OUTSIDE_DOOR[5], DOOR[5], IN_ROOM[5])
        assert receive_until(owner, "moved", x=IN_ROOM[5][0])["y"] == IN_ROOM[5][1]


def test_cannot_enter_other_office_and_denial_is_audited(client, repository):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        for _ in range(2):
            go(a, IN_ROOM[3])
            assert a.receive_json() == {"type": "error", "detail": "다른 사람의 사무실에는 들어갈 수 없습니다."}
        go(a, IN_ROOM[5])
        assert a.receive_json()["type"] == "error"
    assert [(row["actor_id"], row["action"], row["result"], row["resource_id"], row["detail"]) for row in repository.audits] == [
        ("user-2", "office.enter", "denied", "office-3", {"room": 3}),
        ("user-2", "office.enter", "denied", None, {"room": 5}),
    ]


def test_member_without_office_uses_corridor_and_meeting_room(client):
    with client.websocket_connect(OFFICE, headers=headers("token-6")) as a:
        first = a.receive_json()
        assert first["home_room"] is None and first["start"] == {"x": 1672.0, "y": 1130.0}
        assert first["areas"] == [*CORRIDORS, MEETING_AREA]
        go(a, IN_CORRIDOR)
        assert a.receive_json()["type"] == "joined"
        go(a, IN_MEETING)
        assert receive_until(a, "meeting") == {"type": "meeting", "inside": True, "chats": []}
        go(a, IN_ROOM[2])
        assert receive_until(a, "error")["detail"] == "다른 사람의 사무실에는 들어갈 수 없습니다."


def test_seats_follow_office_access_and_one_person_per_seat(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as b:
        a_id, b_id = a.receive_json()["me"], b.receive_json()["me"]
        go(a, IN_ROOM[2])
        go(b, IN_ROOM[3])
        sit_at(a, 1)  # 2번 방 책상 의자
        assert receive_until(b, "seated") == {"type": "seated", "presence_id": a_id, "seat": 1}
        b.send_json({"type": "sit", "seat": 1})
        assert receive_until(b, "error")["detail"] == "다른 사람의 사무실 의자에는 앉을 수 없습니다."
        b.send_json({"type": "sit", "seat": 99})
        assert receive_until(b, "error")["detail"] == "없는 의자입니다."

        walk(a, IN_ROOM[2])
        walk_to_meeting(a, 2)
        sit_at(a, MEETING_SEAT)
        assert receive_until(b, "seated") == {"type": "seated", "presence_id": a_id, "seat": MEETING_SEAT}
        walk_to_meeting(b, 3)
        sit_at(b, MEETING_SEAT)
        assert receive_until(b, "error")["detail"] == "이미 다른 사람이 앉아 있는 의자입니다."
        a.send_json({"type": "stand"})
        assert receive_until(b, "stood") == {"type": "stood", "presence_id": a_id}
        b.send_json({"type": "sit", "seat": MEETING_SEAT})
        assert receive_until(a, "seated", presence_id=b_id) == {"type": "seated", "presence_id": b_id, "seat": MEETING_SEAT}


def test_team_chat_reaches_whole_floor(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as b:
        a.receive_json()
        b.receive_json()
        a.send_json({"type": "chat", "channel": "team", "body": "  <b>안녕</b>  "})
        event = receive_until(b, "chat")
        assert (event["channel"], event["message"]["character_name"], event["message"]["body"]) == ("team", "회원2", "<b>안녕</b>")
        a.send_json({"type": "chat", "channel": "team", "body": "가" * 301})
        assert receive_until(a, "error")["detail"] == "메시지는 300자까지 보낼 수 있습니다."
        a.send_json({"type": "chat", "channel": "lobby", "body": "x"})
        assert receive_until(a, "error")["detail"] == "잘못된 메시지 형식입니다."

    with client.websocket_connect(OFFICE, headers=headers("token-4")) as late:
        assert [m["body"] for m in late.receive_json()["chats"]] == ["<b>안녕</b>"]


def test_meeting_chat_only_for_people_inside(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as outside:
        a_id = a.receive_json()["me"]
        outside.receive_json()
        go(a, IN_CORRIDOR)
        go(outside, IN_CORRIDOR)
        a.send_json({"type": "chat", "channel": "meeting", "body": "밖에서"})
        assert receive_until(a, "error")["detail"] == "회의실 안에서만 회의실 채팅을 할 수 있습니다."

        go(a, IN_MEETING)
        assert receive_until(a, "meeting") == {"type": "meeting", "inside": True, "chats": []}
        assert receive_until(outside, "meeting_members") == {"type": "meeting_members", "presence_ids": [a_id]}
        a.send_json({"type": "chat", "channel": "meeting", "body": "회의 시작"})
        assert receive_until(a, "chat")["channel"] == "meeting"
        a.send_json({"type": "chat", "channel": "team", "body": "모두에게"})
        # 밖에 있는 사람에게는 회의실 채팅이 오지 않고 팀 채팅만 온다
        assert receive_until(outside, "chat")["message"]["body"] == "모두에게"

        go(outside, IN_MEETING)
        entered = receive_until(outside, "meeting")
        assert entered["inside"] is True and [m["body"] for m in entered["chats"]] == ["회의 시작"]
        go(a, IN_CORRIDOR)
        assert receive_until(a, "meeting") == {"type": "meeting", "inside": False, "chats": []}
        outside.send_json({"type": "chat", "channel": "meeting", "body": "나간 뒤"})
        assert receive_until(outside, "chat")["message"]["body"] == "나간 뒤"
        a.send_json({"type": "chat", "channel": "team", "body": "끝"})
        # a는 회의실을 나갔으므로 "나간 뒤"를 받지 않고 자기 팀 채팅만 받는다
        assert receive_until(a, "chat")["message"]["body"] == "끝"


def test_five_people_share_floor_and_meeting_room(client):
    tokens = ["token-1", "token-2", "token-3", "token-4", "token-6"]
    homes = [1, 2, 3, 4, None]
    with ExitStack() as stack:
        sockets = [stack.enter_context(client.websocket_connect(OFFICE, headers=headers(t))) for t in tokens]
        ids = []
        for socket, home in zip(sockets, homes):
            snapshot = socket.receive_json()
            assert snapshot["home_room"] == home
            ids.append(snapshot["me"])
        for socket, home in zip(sockets, homes):
            go(socket, IN_ROOM[home] if home else IN_CORRIDOR)
        for socket in sockets:
            seen = set()
            while len(seen) < 5:
                event = socket.receive_json()
                if event["type"] == "joined":
                    seen.add(event["member"]["presence_id"])
            assert seen == set(ids)

        for socket, home in zip(sockets, homes):
            walk_to_meeting(socket, home)
            assert receive_until(socket, "meeting")["inside"] is True
        for index, socket in enumerate(sockets):
            sit_at(socket, MEETING_SEAT + index)
        # 다섯 명이 서로 다른 회의실 의자에 앉고, 새로 들어온 사람에게는 회의실 참석자 다섯 명이 보인다
        seated = {}
        while len(seated) < 5:
            event = receive_until(sockets[0], "seated")
            seated[event["presence_id"]] = event["seat"]
        assert sorted(seated) == sorted(ids) and sorted(seated.values()) == list(range(MEETING_SEAT, MEETING_SEAT + 5))
        with client.websocket_connect(OFFICE, headers=headers("token-7")) as observer:
            assert sorted(observer.receive_json()["meeting_members"]) == sorted(ids)

        sockets[0].send_json({"type": "chat", "channel": "meeting", "body": "다섯 명 회의"})
        for socket in sockets:
            assert receive_until(socket, "chat")["message"]["body"] == "다섯 명 회의"


# ---------------------------------------------------------------- 실제 권한 판정기로 층 출입 (확정 정책 2026-12-25)
class PolicyAuthzRepository:
    """실제 AuthzInteractor에 붙이는 가짜 저장소: 토큰 → 사용자, 상태, 배정 행."""

    ROWS = {
        "user-owner": [{"id": "a-o", "role_key": "owner", "scope_type": "global"}],
        "user-admin": [{"id": "a-a", "role_key": "administrator", "scope_type": "global"}],
        "user-admin4": [{"id": "a-a4", "role_key": "administrator", "scope_type": "floor", "scope_floor": 4}],
        "user-dm": [{"id": "a-d", "role_key": "department_manager", "scope_type": "office", "scope_office_id": "office-2",
                     "offices": {"floor_number": 3, "office_type": "department"}}],
        "user-member": [{"id": "a-m", "role_key": "team_member", "scope_type": "office", "scope_office_id": "office-3",
                         "offices": {"floor_number": 3, "office_type": "department"}}],
        "user-plain": [],
    }

    def verify_token(self, token):
        if not token.startswith("token-"):
            raise AuthzAuthError("로그인이 만료되었거나 유효하지 않습니다.")
        return {"user_id": token.replace("token", "user"), "email": None}

    def get_user_status(self, user_id):
        return "active" if user_id in self.ROWS else None

    def list_assignments(self, principal_type, principal_id):
        return self.ROWS.get(principal_id, [])


@pytest.fixture
def policy_client(monkeypatch, repository):
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

    state, broadcast = MemoryOfficeStateRepository(), MemoryOfficeBroadcast()
    monkeypatch.setattr(module, "interactor", lambda: OfficeInteractor(
        repository, state, broadcast, AuthzInteractor(PolicyAuthzRepository())))
    app = FastAPI()
    app.include_router(module.router)
    # 모든 소켓이 한 이벤트 루프를 쓰게 한다 (운영 uvicorn과 같다). with 없이 쓰면 소켓마다 루프가 따로 생겨
    # 메모리 알림이 다른 루프의 큐를 깨우지 못하는 경우가 생긴다
    with TestClient(app) as test_client:
        yield test_client


def socket_opens(client, floor_number: int, token: str) -> bool:
    try:
        with client.websocket_connect(f"/ws/office/{floor_number}", headers=headers(token)) as socket:
            return socket.receive_json()["type"] == "snapshot"
    except WebSocketDisconnect:
        return False


@pytest.mark.parametrize(("token", "floors"), [
    ("token-owner", {1, 2, 3, 4, 5}),
    ("token-admin", {1, 2}),  # 전역 관리자: 3·4·5F 불가 (3F 5인 정책 P2, 2026-12-25)
    ("token-admin4", {1, 2}),  # 예전 4F 층 관리자 배정이 있어도 4F 불가
    ("token-dm", {1, 2, 3}),  # 부서 책임자: 4·5F 불가
    ("token-member", {1, 2, 3}),
    ("token-plain", {1, 2}),  # 배정이 없는 등록 회원: 공용 층만
    ("token-stranger", set()),  # 프로필이 없는 로그인 사용자: 실시간 접속은 등록 회원만 (기존 규칙)
], ids=["owner", "global-admin", "floor4-admin", "department-manager", "team-member", "no-assignment", "no-profile"])
def test_socket_floor_access_follows_confirmed_policy(policy_client, token, floors):
    assert {n for n in range(1, 6) if socket_opens(policy_client, n, token)} == floors


def test_socket_rejects_forged_or_expired_token_on_owner_floors(policy_client):
    for floor_number in (4, 5):
        assert not socket_opens(policy_client, floor_number, "forged-owner-id")
        with pytest.raises(WebSocketDisconnect):
            with policy_client.websocket_connect(f"/ws/office/{floor_number}", headers=headers()):
                pass



# ---------------------------------------------------------------- 방 키 매핑 (plan 2.2 S-O3)
def test_rooms_follow_office_keys_not_list_order(client, repository):
    # 목록 순서가 뒤섞이고 2번 방 키가 없어도 다른 방이 밀리지 않는다. 키가 없는 방은 빈 방(오너만)이다
    repository.offices = [
        {"id": "office-3", "name": "3번 사무실", "office_key": "hq3_room_3"},
        {"id": "office-1", "name": "1번 사무실", "office_key": "hq3_room_1"},
        {"id": "office-4", "name": "4번 사무실", "office_key": "hq3_room_4"},
    ]
    with client.websocket_connect(OFFICE, headers=headers("token-3")) as a:
        first = a.receive_json()
        assert first["home_room"] == 3
        assert [(r["room"], r["name"], r["allowed"]) for r in first["rooms"]] == [
            (1, "1번 사무실", False), (2, None, False), (3, "3번 사무실", True), (4, "4번 사무실", False), (5, None, False)]
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as b:
        # 2번 사무실 배정이 있어도 hq3_room_2 사무실이 없으면 2번 방은 열리지 않는다
        first = b.receive_json()
        assert first["home_room"] is None and first["areas"] == [*CORRIDORS, MEETING_AREA]


# ---------------------------------------------------------------- 연결 중 권한 회수 (plan 9.5 R1b·R2·R5)
def assert_closed_for_revocation(socket):
    with pytest.raises(WebSocketDisconnect) as closed:
        for _ in range(60):
            socket.receive_json()
    assert (closed.value.code, closed.value.reason) == (1008, "access_revoked")


def assert_closed(socket, code: int, reason: str):
    with pytest.raises(WebSocketDisconnect) as closed:
        for _ in range(60):
            socket.receive_json()
    assert (closed.value.code, closed.value.reason) == (code, reason)


def test_chat_after_revocation_closes_socket_and_reconnect_is_refused(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        go(a, IN_ROOM[2])
        assert a.receive_json()["type"] == "joined"
        REVOKED.add("user-2")
        a.send_json({"type": "chat", "channel": "team", "body": "회수 후 메시지"})
        assert_closed_for_revocation(a)
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(OFFICE, headers=headers("token-2")):
            pass


def test_revoked_chat_is_never_delivered(client):
    with client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            REVOKED.add("user-2")
            a.send_json({"type": "chat", "channel": "team", "body": "보내지면 안 됨"})
            assert_closed_for_revocation(a)
        watcher.send_json({"type": "chat", "channel": "team", "body": "확인"})
        assert receive_until(watcher, "chat")["message"]["body"] == "확인"


def test_sit_after_revocation_closes_socket(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        go(a, IN_MEETING)
        receive_until(a, "meeting")
        REVOKED.add("user-2")
        a.send_json({"type": "sit", "seat": MEETING_SEAT})
        assert_closed_for_revocation(a)


def test_entering_meeting_room_after_revocation_closes_socket(client):
    """구역이 바뀔 때(방·회의실로 들어갈 때)는 다시 확인한다. 같은 구역 안 이동과 복도는 다시 확인하지 않는다
    (알려진 한계: 그 사이 이미 열린 연결은 다른 사람의 위치·팀 채팅을 계속 받을 수 있다. plan 9.5)."""
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        go(a, IN_CORRIDOR)
        assert a.receive_json()["type"] == "joined"
        REVOKED.add("user-2")
        go(a, (IN_CORRIDOR[0] + 40, IN_CORRIDOR[1]))  # 같은 구역: 다시 확인하지 않는다
        assert receive_until(a, "moved")["x"] == IN_CORRIDOR[0] + 40
        go(a, IN_MEETING)
        assert_closed_for_revocation(a)


def test_authorization_check_failure_closes_socket(client):
    # 권한을 확인할 수 없으면(저장소 오류) 허용하지 않고 닫는다 (fail-closed)
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        AUTH_DOWN.append(True)
        a.send_json({"type": "chat", "channel": "team", "body": "x"})
        assert_closed(a, 1011, "access_check_failed")


def test_losing_own_office_keeps_floor_but_blocks_that_room(client, monkeypatch):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        go(a, IN_CORRIDOR)
        assert a.receive_json()["type"] == "joined"
        monkeypatch.delitem(SCOPES, "user-2")
        go(a, IN_ROOM[2])
        assert receive_until(a, "error")["detail"] == "다른 사람의 사무실에는 들어갈 수 없습니다."
        go(a, IN_MEETING)  # 층 권한은 남아 있어 회의실은 그대로 쓴다
        assert receive_until(a, "meeting")["inside"] is True


# ---- R-56: 연결 중 주기 재확인 (메시지가 없는 연결도 회수되면 닫힌다)
CHECKS: list[str] = []  # 권한 확인(authenticate)이 일어날 때마다 user_id를 남긴다
WATCH_SECONDS = 0.05  # 시험용 짧은 재확인 간격 (운영은 3층 30초, 다른 층 60초)


class CountingAuthz(FakeAuthz):
    def authenticate(self, token):
        CHECKS.append(token.replace("token", "user"))
        return super().authenticate(token)


@pytest.fixture
def watch_client(monkeypatch, repository):
    """재확인 간격이 짧은 클라이언트. 상태·알림 저장소를 함께 돌려줘 정리 여부를 확인한다."""
    CHECKS.clear()
    state, broadcast = MemoryOfficeStateRepository(), MemoryOfficeBroadcast()
    ticks = iter(range(100_000))
    monkeypatch.setattr(module, "interactor", lambda: OfficeInteractor(
        repository, state, broadcast, CountingAuthz(), monotonic=lambda: float(next(ticks)),
        revalidate_seconds=WATCH_SECONDS))
    app = FastAPI()
    app.include_router(module.router)
    with TestClient(app) as test_client:
        yield SimpleNamespace(client=test_client, state=state, broadcast=broadcast)
    CHECKS.clear()


def test_production_intervals_are_within_policy():
    from backend.spokes.office.domain.constants.office_constants import OfficeConstants as O
    interactor = OfficeInteractor(FakeRepository(), MemoryOfficeStateRepository(), MemoryOfficeBroadcast(), FakeAuthz())
    assert interactor.revalidate_interval(3) == O.REVALIDATE_SECONDS_TEAM_FLOOR == 30
    assert interactor.revalidate_interval(1) == O.REVALIDATE_SECONDS == 60


def test_idle_member_with_access_stays_connected(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        time.sleep(WATCH_SECONDS * 8)  # 메시지 없이 여러 번 재확인되는 동안
        assert CHECKS.count("user-2") >= 3  # 입장 1번 + 주기 재확인 여러 번
        a.send_json({"type": "chat", "channel": "team", "body": "아직 연결됨"})
        assert receive_until(a, "chat")["message"]["body"] == "아직 연결됨"


def test_idle_revoked_member_is_disconnected(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        REVOKED.add("user-2")  # 이 연결은 아무 메시지도 보내지 않는다
        assert_closed_for_revocation(a)


def test_idle_revoked_member_stops_receiving_positions(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            go(watcher, IN_CORRIDOR)
            assert receive_until(a, "joined")["member"]["character_name"] == "회원3"  # 회수 전에는 받는다
            REVOKED.add("user-2")
            assert_closed_for_revocation(a)
        assert len(watch_client.broadcast.subscribers) == 1  # 회수된 연결의 구독이 사라졌다
        go(watcher, (IN_CORRIDOR[0] + 40, IN_CORRIDOR[1]))
        assert receive_until(watcher, "moved")["x"] == IN_CORRIDOR[0] + 40


def test_idle_revoked_member_gets_no_more_chat_broadcasts(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            watcher.send_json({"type": "chat", "channel": "team", "body": "회수 전"})
            assert receive_until(a, "chat")["message"]["body"] == "회수 전"
            REVOKED.add("user-2")
            assert_closed_for_revocation(a)
        assert len(watch_client.broadcast.subscribers) == 1
        watcher.send_json({"type": "chat", "channel": "team", "body": "회수 후"})
        assert receive_until(watcher, "chat")["message"]["body"] == "회수 전"  # 자기 앞 메시지
        assert receive_until(watcher, "chat")["message"]["body"] == "회수 후"


def test_idle_check_failure_closes_socket(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        AUTH_DOWN.append(True)  # 권한을 확인할 수 없음 (내부 오류): fail-closed, 회수로 표시하지 않는다
        assert_closed(a, 1011, "access_check_failed")


def test_revoked_member_seat_and_meeting_state_are_released(watch_client):
    state = watch_client.state
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            go(a, IN_MEETING)
            receive_until(a, "meeting", inside=True)
            sit_at(a, MEETING_SEAT)
            seated = receive_until(watcher, "seated")
            assert state.seats[3] == {MEETING_SEAT: "user-2"} and state.meeting[3] == ["user-2"]
            REVOKED.add("user-2")
            assert_closed_for_revocation(a)
        assert receive_until(watcher, "left")["presence_id"] == seated["presence_id"]
        assert receive_until(watcher, "meeting_members")["presence_ids"] == []
        assert state.seats[3] == {} and state.meeting[3] == [] and "user-2" not in state.rooms[3]


def test_revocation_closes_only_that_connection(watch_client):
    client = watch_client.client
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as member, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as revoked:
        for socket in (owner, member, revoked):
            socket.receive_json()
        REVOKED.add("user-2")
        assert_closed_for_revocation(revoked)
        time.sleep(WATCH_SECONDS * 4)  # 남은 두 연결도 그동안 여러 번 재확인된다
        assert len(watch_client.broadcast.subscribers) == 2
        owner.send_json({"type": "chat", "channel": "team", "body": "남은 사람에게"})
        assert receive_until(member, "chat")["message"]["body"] == "남은 사람에게"
        assert receive_until(owner, "chat")["message"]["body"] == "남은 사람에게"


@pytest.mark.parametrize("revoke", [False, True], ids=["client-left", "revoked"])
def test_no_periodic_check_remains_after_connection_ends(watch_client, revoke):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        time.sleep(WATCH_SECONDS * 3)
        if revoke:
            REVOKED.add("user-2")
            assert_closed_for_revocation(a)
    time.sleep(WATCH_SECONDS * 2)  # 닫히는 중이던 확인이 끝나기를 기다린다
    count = CHECKS.count("user-2")
    time.sleep(WATCH_SECONDS * 8)
    assert CHECKS.count("user-2") == count  # 연결이 끝난 뒤에는 재확인이 더 일어나지 않는다
    assert watch_client.broadcast.subscribers == {} and watch_client.state.rooms.get(3, {}) == {}


# ---------------------------------------------------------------- 세션 만료와 권한 회수 구분 (W1)
def test_expired_session_closes_idle_connection_as_session_expired(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        EXPIRED.add("user-2")  # 메시지를 보내지 않는 연결: 주기 재확인이 만료를 찾는다
        assert_closed(a, 1008, "session_expired")
    assert watch_client.broadcast.subscribers == {} and watch_client.state.rooms.get(3, {}) == {}


def test_expired_session_on_action_closes_as_session_expired_and_message_is_not_delivered(client):
    with client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            EXPIRED.add("user-2")
            a.send_json({"type": "chat", "channel": "team", "body": "만료 후 메시지"})
            assert_closed(a, 1008, "session_expired")
        watcher.send_json({"type": "chat", "channel": "team", "body": "확인"})
        assert receive_until(watcher, "chat")["message"]["body"] == "확인"  # 만료 후 메시지는 전달되지 않았다


def test_expired_session_gets_no_protected_data(watch_client):
    """만료되면 닫히고, 같은 만료 토큰으로는 다시 들어와도 첫 상태(보호된 데이터)를 받지 못한다."""
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-3")) as watcher:
        watcher.receive_json()
        with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            a.receive_json()
            EXPIRED.add("user-2")
            assert_closed(a, 1008, "session_expired")
        assert len(watch_client.broadcast.subscribers) == 1  # 만료된 연결의 구독이 사라졌다
        watcher.send_json({"type": "chat", "channel": "team", "body": "만료 후"})
        assert receive_until(watcher, "chat")["message"]["body"] == "만료 후"
    with pytest.raises(WebSocketDisconnect):
        with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as again:
            again.receive_json()


def test_revocation_is_still_access_revoked(watch_client):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        REVOKED.add("user-2")
        assert_closed(a, 1008, "access_revoked")


def test_new_login_does_not_restore_revoked_access(client):
    """재연결 차단은 서버가 한다: 회수된 사람은 새로 로그인(만료되지 않은 토큰)해도 연결할 때 다시 거부된다."""
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        REVOKED.add("user-2")
        EXPIRED.add("user-2")  # 회수와 만료가 함께 있어도
        a.send_json({"type": "chat", "channel": "team", "body": "x"})
        assert_closed(a, 1008, "session_expired")
    EXPIRED.discard("user-2")  # 다시 로그인했다
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(OFFICE, headers=headers("token-2")) as again:
            again.receive_json()


@pytest.mark.parametrize("failure", [STORE_DOWN, AUTH_DOWN], ids=["network", "internal"])
def test_check_failure_is_not_reported_as_revocation_or_expiry(watch_client, failure):
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        failure.append(True)
        assert_closed(a, 1011, "access_check_failed")
    assert watch_client.broadcast.subscribers == {} and watch_client.state.rooms.get(3, {}) == {}
    failure.clear()  # 서버가 회복되면 권한이 그대로인 사람은 다시 들어올 수 있다 (처음부터 다시 확인)
    with watch_client.client.websocket_connect(OFFICE, headers=headers("token-2")) as again:
        assert again.receive_json()["type"] == "snapshot"


def test_member_with_valid_session_stays_connected_while_others_expire(watch_client):
    client = watch_client.client
    with client.websocket_connect(OFFICE, headers=headers("token-3")) as member, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as expired:
        member.receive_json()
        expired.receive_json()
        EXPIRED.add("user-2")
        assert_closed(expired, 1008, "session_expired")
        time.sleep(WATCH_SECONDS * 4)
        member.send_json({"type": "chat", "channel": "team", "body": "아직 연결됨"})
        assert receive_until(member, "chat")["message"]["body"] == "아직 연결됨"


@pytest.mark.parametrize(("error", "expected"), [
    ("expired", (1008, "session_expired")),
    ("revoked", (1008, "access_revoked")),
    ("check_failed", (1011, "access_check_failed")),
    ("unknown", (1011, "access_check_failed")),
    ("none", (1011, "access_check_failed")),
])
def test_close_reason_mapping(error, expected):
    from backend.spokes.office.use_cases.interactor import office_interactor as oi
    errors = {"expired": oi.OfficeSessionExpiredError("x"), "revoked": oi.OfficeAccessRevokedError("x"),
              "check_failed": oi.OfficeAccessCheckFailedError("x"), "unknown": RuntimeError("x"), "none": None}
    assert module.closing_for(errors[error]) == expected


# ---------------------------------------------------------------- 3층 오너 전체 통제 / 팀원 최소 권한
OWNER_ONLY = "오너만 사용할 수 있는 관리 기능입니다."


def test_snapshot_tells_owner_controls_and_meeting_lock(client):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as member:
        first_owner, first_member = owner.receive_json(), member.receive_json()
        assert (first_owner["is_owner"], first_member["is_owner"]) == (True, False)
        assert first_owner["meeting_locked"] is False and first_member["meeting_locked"] is False


@pytest.mark.parametrize("message", [
    {"type": "kick", "presence_id": "00000000-0000-4000-8000-000000000000"},
    {"type": "release_seat", "seat": MEETING_SEAT},
    {"type": "meeting_lock", "locked": True},
], ids=["kick", "release-seat", "meeting-lock"])
def test_member_cannot_use_owner_controls_and_attempt_is_audited(client, repository, message):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as member:
        member.receive_json()
        for _ in range(2):
            member.send_json(message)
            assert receive_until(member, "error")["detail"] == OWNER_ONLY
    action = {"kick": "office.kick", "release_seat": "office.seat_release", "meeting_lock": "office.meeting_lock"}[message["type"]]
    assert [(r["actor_id"], r["action"], r["result"]) for r in repository.audits] == [("user-2", action, "denied")]  # 한 번만


@pytest.mark.parametrize("forged", [
    {"type": "kick", "presence_id": "00000000-0000-4000-8000-000000000000", "is_owner": True},
    {"type": "meeting_lock", "locked": True, "user_id": "user-1"},
    {"type": "sit", "seat": 1, "user_id": "user-2", "floor_id": 3},
    {"type": "move", "x": 586, "y": 700, "room_id": 2},
], ids=["is-owner-flag", "owner-user-id", "seat-as-other", "room-id"])
def test_client_supplied_identity_fields_are_rejected(client, forged):
    # 화면이 보낸 user_id·is_owner·room_id 등은 받지 않는다 (모든 메시지는 extra 금지). 권한은 서버가 확인한 값으로만 정한다
    with client.websocket_connect(OFFICE, headers=headers("token-3")) as member:
        member.receive_json()
        member.send_json(forged)
        assert receive_until(member, "error")["detail"] == "잘못된 메시지 형식입니다."


def test_owner_kick_closes_every_tab_of_that_member_and_is_audited(client, repository):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as tab1, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as tab2, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as other:
        owner.receive_json()
        target = tab1.receive_json()["me"]
        assert tab2.receive_json()["me"] == target  # 같은 회원의 두 창은 한 사람
        other.receive_json()
        go(tab1, IN_ROOM[2])
        go(other, IN_ROOM[3])
        owner.send_json({"type": "kick", "presence_id": target})
        assert_closed(tab1, 1008, "removed_by_owner")
        assert_closed(tab2, 1008, "removed_by_owner")
        assert receive_until(owner, "left")["presence_id"] == target
        # 다른 팀원은 그대로 연결되어 있다
        other.send_json({"type": "chat", "channel": "team", "body": "남음"})
        assert receive_until(other, "chat")["message"]["body"] == "남음"
    assert [(r["actor_id"], r["action"], r["result"], r["resource_type"], r["resource_id"]) for r in repository.audits] == [
        ("user-1", "office.kick", "allowed", "user", "user-2")]


def test_kick_with_revocation_refuses_reconnect_and_kick_alone_does_not_change_access(client):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner:
        owner.receive_json()
        with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
            owner.send_json({"type": "kick", "presence_id": a.receive_json()["me"]})
            assert_closed(a, 1008, "removed_by_owner")
        # 내보내기만으로는 권한이 바뀌지 않는다 (페이지를 새로 열면 다시 들어온다)
        with client.websocket_connect(OFFICE, headers=headers("token-2")) as again:
            again_id = again.receive_json()["me"]
            REVOKED.add("user-2")  # 오너가 기존 권한 회수(3층에서 내보내기)를 함께 쓴 경우
            owner.send_json({"type": "kick", "presence_id": again_id})
            assert_closed(again, 1008, "removed_by_owner")
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(OFFICE, headers=headers("token-2")):
                pass


def test_owner_cannot_be_kicked_and_unknown_presence_is_reported(client):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner:
        me = owner.receive_json()["me"]
        owner.send_json({"type": "kick", "presence_id": me})
        assert receive_until(owner, "error")["detail"] == "오너는 내보낼 수 없습니다."
        owner.send_json({"type": "kick", "presence_id": "00000000-0000-4000-8000-000000000000"})
        assert receive_until(owner, "error")["detail"] == "지금 접속 중인 사람을 찾을 수 없습니다."


def test_owner_releases_member_seat(client, repository):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        owner.receive_json()
        a_id = a.receive_json()["me"]
        go(a, IN_ROOM[2])
        sit_at(a, 1)
        receive_until(owner, "seated", presence_id=a_id)
        owner.send_json({"type": "release_seat", "seat": 1})
        assert receive_until(a, "stood") == {"type": "stood", "presence_id": a_id}
        owner.send_json({"type": "release_seat", "seat": 1})
        assert receive_until(owner, "error")["detail"] == "비어 있는 의자입니다."
    assert [(r["action"], r["resource_id"], r["detail"]) for r in repository.audits] == [("office.seat_release", "user-2", {"seat": 1})]


def test_member_cannot_take_or_move_another_members_seat(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as b:
        a_id = a.receive_json()["me"]
        b.receive_json()
        walk(a, IN_CORRIDOR)
        walk_to_meeting(a, None)
        sit_at(a, MEETING_SEAT)
        receive_until(b, "seated", presence_id=a_id)
        walk(b, IN_CORRIDOR)
        walk_to_meeting(b, None)
        sit_at(b, MEETING_SEAT)
        assert receive_until(b, "error")["detail"] == "이미 다른 사람이 앉아 있는 의자입니다."
        b.send_json({"type": "release_seat", "seat": MEETING_SEAT})
        assert receive_until(b, "error")["detail"] == OWNER_ONLY
        b.send_json({"type": "stand"})  # 일어나기는 자기 의자만: a는 그대로 앉아 있다
        a.send_json({"type": "chat", "channel": "meeting", "body": "아직 앉아 있음"})
        assert receive_until(a, "chat")["message"]["body"] == "아직 앉아 있음"


def test_moving_away_in_another_tab_releases_the_seat(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as tab1, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as tab2, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as viewer:
        me = tab1.receive_json()["me"]
        tab2.receive_json()
        viewer.receive_json()
        walk(tab1, IN_CORRIDOR)
        walk_to_meeting(tab1, None)
        sit_at(tab1, MEETING_SEAT)
        receive_until(viewer, "seated", presence_id=me)
        go(tab2, SEAT_FROM[MEETING_SEAT])  # 의자 곁에서 움직이면 그대로 앉아 있다
        go(tab2, IN_MEETING)  # 의자에서 멀어지면 일어난 것으로 알린다
        assert receive_until(viewer, "stood") == {"type": "stood", "presence_id": me}
        with client.websocket_connect(OFFICE, headers=headers("token-3")) as late:
            snapshot = late.receive_json()
            assert all(m["seat"] is None for m in snapshot["members"] if m["presence_id"] == me)


def test_owner_locks_meeting_room_for_new_entries_only(client, repository):
    with client.websocket_connect(OFFICE, headers=headers(OWNER)) as owner, \
            client.websocket_connect(OFFICE, headers=headers("token-2")) as inside_member, \
            client.websocket_connect(OFFICE, headers=headers("token-3")) as outside_member:
        owner.receive_json()
        inside_member.receive_json()
        outside_member.receive_json()
        walk(inside_member, IN_CORRIDOR)
        walk_to_meeting(inside_member, None)
        receive_until(inside_member, "meeting", inside=True)
        owner.send_json({"type": "meeting_lock", "locked": True})
        assert receive_until(outside_member, "meeting_lock") == {"type": "meeting_lock", "locked": True}
        walk(outside_member, IN_CORRIDOR, FRONT_DOOR, IN_MEETING)
        assert receive_until(outside_member, "error")["detail"] == "오너가 회의실을 잠가 지금은 들어갈 수 없습니다."
        assert receive_until(outside_member, "correction") == {"type": "correction", "x": 1672.0, "y": 1110.0}
        # 이미 안에 있던 사람은 회의를 계속하고 나갈 수 있다
        inside_member.send_json({"type": "chat", "channel": "meeting", "body": "계속"})
        assert receive_until(inside_member, "chat")["message"]["body"] == "계속"
        # 오너는 잠긴 회의실에도 들어간다
        walk(owner, IN_ROOM[1])
        walk_to_meeting(owner, 1)
        assert receive_until(owner, "meeting")["inside"] is True
        owner.send_json({"type": "meeting_lock", "locked": False})
        receive_until(outside_member, "meeting_lock", locked=False)
        go(outside_member, IN_MEETING)
        assert receive_until(outside_member, "meeting")["inside"] is True
    with client.websocket_connect(OFFICE, headers=headers("token-4")) as late:
        assert late.receive_json()["meeting_locked"] is False
    assert [(r["action"], r["detail"]) for r in repository.audits] == [
        ("office.meeting_lock", {"locked": True}), ("office.meeting_lock", {"locked": False})]


# ---------------------------------------------------------------- 동선: 문으로만 드나들고 의자 가까이에서만 앉는다
def test_walls_cannot_be_crossed_and_position_is_corrected(client):
    with client.websocket_connect(OFFICE, headers=headers("token-2")) as a:
        a.receive_json()
        go(a, IN_ROOM[2])
        go(a, (1180, 1000))  # 2번 방에서 벽을 뚫고 왼쪽 복도로
        assert receive_until(a, "error")["detail"] == "벽을 지나갈 수 없습니다. 문으로 드나들어 주세요."
        assert receive_until(a, "correction") == {"type": "correction", "x": 586.0, "y": 700.0}
        go(a, IN_MEETING)  # 방에서 회의실로 바로
        assert receive_until(a, "error")["detail"] == "벽을 지나갈 수 없습니다. 문으로 드나들어 주세요."
        walk(a, DOOR[2], OUTSIDE_DOOR[2])
        go(a, (1300, 900))  # 복도에서 회의실 옆 유리벽을 뚫고
        assert receive_until(a, "error")["detail"] == "벽을 지나갈 수 없습니다. 문으로 드나들어 주세요."


@pytest.mark.parametrize("door", [(1250, 1045), (2094, 1045), FRONT_DOOR], ids=["left-door", "right-door", "front-door"])
def test_meeting_room_has_left_right_and_front_doors(client, door):
    corridor = {(1250, 1045): (1180, 1045), (2094, 1045): (2164, 1045), FRONT_DOOR: IN_CORRIDOR}[door]
    with client.websocket_connect(OFFICE, headers=headers("token-6")) as a:
        a.receive_json()
        walk(a, corridor, door, IN_MEETING)
        assert receive_until(a, "meeting")["inside"] is True


def test_sitting_requires_being_next_to_the_chair(client):
    with client.websocket_connect(OFFICE, headers=headers("token-6")) as a:
        a.receive_json()
        a.send_json({"type": "sit", "seat": MEETING_SEAT})  # 아직 자리를 잡지 않았다
        assert receive_until(a, "error")["detail"] == "의자 가까이 가서 앉아 주세요."
        walk(a, IN_CORRIDOR)
        walk_to_meeting(a, None)
        a.send_json({"type": "sit", "seat": MEETING_SEAT})  # 회의실 안이지만 그 의자에서 멀다
        assert receive_until(a, "error")["detail"] == "의자 가까이 가서 앉아 주세요."
        sit_at(a, MEETING_SEAT)
        assert receive_until(a, "seated")["seat"] == MEETING_SEAT


def test_seat_points_match_seat_rooms():
    O = OfficeConstants
    assert len(O.SEAT_POINTS) == len(O.SEAT_ROOMS) == 13 and O.SEAT_ROOMS.count(O.MEETING_ROOM) == 8
    for point, room in zip(O.SEAT_POINTS, O.SEAT_ROOMS):
        box = O.MEETING_AREA if room == O.MEETING_ROOM else O.ROOMS[room]
        assert box[0] <= point[0] <= box[2] and box[1] <= point[1] <= box[3]


# ---------------------------------------------------------------- 실제 권한 판정기로 오너 통제 / 팀원 거부
def test_real_policy_owner_controls_and_member_is_denied(policy_client):
    with policy_client.websocket_connect(OFFICE, headers=headers("token-owner")) as owner, \
            policy_client.websocket_connect(OFFICE, headers=headers("token-member")) as member, \
            policy_client.websocket_connect(OFFICE, headers=headers("token-dm")) as manager:
        owner_first = owner.receive_json()
        member_first = member.receive_json()
        manager.receive_json()
        assert owner_first["is_owner"] is True and all(r["allowed"] for r in owner_first["rooms"])
        assert member_first["is_owner"] is False and [r["room"] for r in member_first["rooms"] if r["allowed"]] == [3]
        # 부서 책임자·팀원 역할명으로는 오너 기능을 쓰지 못한다
        for socket in (member, manager):
            socket.send_json({"type": "kick", "presence_id": owner_first["me"]})
            assert receive_until(socket, "error")["detail"] == OWNER_ONLY
        owner.send_json({"type": "kick", "presence_id": member_first["me"]})
        assert_closed(member, 1008, "removed_by_owner")
