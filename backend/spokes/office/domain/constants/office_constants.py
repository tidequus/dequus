class OfficeConstants:
    """가상 사무실 실시간 싱크 고정값. 좌표·의자 수는 프론트 office-floors.ts와 같아야 한다."""

    FLOOR_NUMBERS = (1, 2, 3, 4, 5)
    ROOM_WIDTH = 3344
    ROOM_HEIGHT = 1200
    # 이동은 화면이 초당 10번 보낸다. 그보다 훨씬 잦은 요청(초당 20번 초과)은 버린다.
    MIN_MOVE_INTERVAL_SECONDS = 0.05
    # 연결 중 권한 주기 재확인 (R-56): 메시지가 없는 연결도 이 간격마다 토큰·계정 상태·층 권한을 다시 읽는다.
    # 3층(최대 5명, 민감)은 30초, 다른 층은 DB 조회를 줄이려고 60초. 그 사이 다른 동작으로 이미 확인했으면 건너뛴다
    REVALIDATE_SECONDS_TEAM_FLOOR = 30
    REVALIDATE_SECONDS = 60
    OWNER_TAG_NAME = "용이"
    UNNAMED = "회원"

    # ---- 3층 Team Headquarters: 뒤 가운데 오너 사무실(1), 네 모서리 개인 사무실(2~5), 가운데 유리 회의실, 그 둘레 복도와 앞 입구
    ZONED_FLOOR = 3
    # 방 번호 n = office_key가 hq3_room_n인 3층 활성 department 사무실 (오너가 4F 관리 화면에서 그 키로 만든다).
    # 목록 순서·이름·sort_order로는 정하지 않는다: 키가 없는 방은 빈 방이고 다른 방을 밀지 않는다
    TEAM_OFFICE_TYPE = "department"
    TEAM_ROOM_COUNT = 5
    ROOM_OFFICE_KEYS = {1: "hq3_room_1", 2: "hq3_room_2", 3: "hq3_room_3", 4: "hq3_room_4", 5: "hq3_room_5"}
    # 오너는 모든 방에 들어가고, 1번 방이 오너의 개인 사무실이다
    OWNER_HOME_ROOM = 1
    MEETING_ROOM = "meeting"
    # 방 명패에 이름을 올리는 역할 (자기 사무실 범위로 배정된 사람)
    NAMEPLATE_ROLES = ("department_manager", "team_leader", "team_member")
    # 걸을 수 있는 칸 [왼쪽, 위, 오른쪽, 아래] (방 좌표). 벽·문턱에서 서로 맞닿는다. 프론트 office-floors.ts TEAM_* 값과 같아야 한다
    CORRIDORS = (
        (1112, 680, 2232, 770),
        (1112, 680, 1250, 1170),
        (2094, 680, 2232, 1170),
        (1112, 1090, 2232, 1170),
    )
    ROOMS = {
        1: (1112, 446, 2232, 680),
        2: (60, 446, 1112, 790),
        3: (2232, 446, 3284, 790),
        4: (60, 870, 1112, 1170),
        5: (2232, 870, 3284, 1170),
    }
    MEETING_AREA = (1250, 770, 2094, 1090)
    # 처음 서는 곳: 내 사무실 문 안쪽, 사무실이 없으면 앞 입구
    ROOM_STARTS = {1: (1672, 650), 2: (1050, 730), 3: (2294, 730), 4: (1050, 950), 5: (2294, 950)}
    CORRIDOR_START = (1672, 1130)
    # 의자 번호 → 그 의자가 있는 방 (프론트 3층 배치의 seats 순서: 사무실 1~5 책상 의자, 회의실 의자 8개)
    SEAT_ROOMS = (1, 2, 3, 4, 5) + (MEETING_ROOM,) * 8
    # 의자에 다가가는 곳 (프론트 office-floors.ts 3층 seats[i].from 값). 앉으려면 마지막 위치가 여기서 SIT_RADIUS 안이어야 한다
    SEAT_POINTS = (
        (1433.3, 550.48), (348.25, 607.2), (2995.75, 607.2), (348.25, 1057.2), (2995.75, 1057.2),
        (1447, 832), (1597, 832), (1747, 832), (1897, 832),
        (1447, 1026), (1597, 1026), (1747, 1026), (1897, 1026),
    )
    SIT_RADIUS = 90
    # 문 구역 [왼쪽, 위, 오른쪽, 아래] → 그 문으로 드나드는 곳 ("room:n" / "meeting"). 문 가운데에서 벽 양쪽으로 40씩.
    # 방·회의실과 복도 사이는 이 구역을 거쳐야만 오갈 수 있다 (벽을 뚫고 지나가지 못한다).
    # 프론트 office-floors.ts TEAM_ROOMS[].door·TEAM_MEETING.door·TEAM_MEETING.sides와 같아야 한다
    DOOR_ZONES = (
        ((1562, 640, 1782, 720), "room:1"),
        ((1072, 690, 1152, 770), "room:2"),
        ((2192, 690, 2272, 770), "room:3"),
        ((1072, 910, 1152, 990), "room:4"),
        ((2192, 910, 2272, 990), "room:5"),
        ((1542, 1050, 1802, 1130), MEETING_ROOM),  # 회의실 앞문
        ((1210, 1005, 1290, 1085), MEETING_ROOM),  # 회의실 왼쪽 문
        ((2054, 1005, 2134, 1085), MEETING_ROOM),  # 회의실 오른쪽 문
    )

    # ---- 채팅 (DB에 저장하지 않는다): team은 3층 전체, meeting은 회의실 안에 있는 사람만
    TEAM_CHANNEL = "team"
    MEETING_CHANNEL = "meeting"
    CHAT_CHANNELS = (TEAM_CHANNEL, MEETING_CHANNEL)
    CHAT_MAX_LENGTH = 300
    CHAT_HISTORY_LIMIT = 50
    MIN_CHAT_INTERVAL_SECONDS = 0.3

    def __init__(self):
        pass
