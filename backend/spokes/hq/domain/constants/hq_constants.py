class HqConstants:
    """가상 본사 고정값. 근거: design/hq/phase1-design.md 2·6장."""

    FLOORS: tuple[dict, ...] = (
        {"floor_number": 1, "floor_key": "lounge", "name": "웰컴 라운지"},
        {"floor_number": 2, "floor_key": "education", "name": "교육 및 협업"},
        {"floor_number": 3, "floor_key": "department", "name": "부서 및 프로젝트"},
        {"floor_number": 4, "floor_key": "management", "name": "경영 및 관리자"},
        {"floor_number": 5, "floor_key": "owner", "name": "오너 프라이빗룸"},
    )

    OFFICE_TYPES_BY_FLOOR: dict[int, tuple[str, ...]] = {
        1: ("lounge",),
        2: ("lecture_room", "project_room", "collaboration_room", "archive"),
        3: ("department", "project"),
        4: ("management",),
        5: ("owner_room",),
    }

    # 단순화 캐릭터 레이어 옵션 (frontend components/hq/simplified-character.tsx와 같은 값)
    SIMPLIFIED_BASES: tuple[str, ...] = ("dragon", "horse")
    OFFICIAL_BASES: tuple[str, ...] = ("yongi", "mari")
    LAYER_OPTIONS: dict[str, tuple[str, ...]] = {
        "color_variant": ("sky", "mint", "lavender", "peach", "cream"),
        "expression": ("smile", "joy", "wink", "calm"),
        "accessory": ("none", "glasses", "ribbon", "headset", "cap"),
        "prop": ("none", "laptop", "book", "coffee"),
    }

    # 가상 본사 세션 쿠키 유지 시간 (토큰에 만료 시각이 없을 때 기본값, 최대값)
    SESSION_DEFAULT_SECONDS = 3600
    SESSION_MAX_SECONDS = 86400

    MEMBER_PREVIEW_COUNT = 4
    AUDIT_LOG_LIMIT_MAX = 200

    # 캐릭터 이름(이름표): 다른 회원에게 실명·이메일 대신 보이는 이름
    CHARACTER_NAME_MIN = 2
    CHARACTER_NAME_MAX = 12
    CHARACTER_NAME_PATTERN = r"[가-힣A-Za-z0-9]+"
    CHARACTER_NAME_MAX_DIGIT_RUN = 6
    # 운영자·공식 캐릭터 사칭 방지 (이름 어디에 들어 있어도 거부). "회원"은 이름이 없을 때 보이는 "회원 1"과 헷갈리지 않게 막는다.
    CHARACTER_NAME_RESERVED = (
        "오너", "관리자", "운영자", "운영진", "매니저", "회원", "공식",
        "용이", "마리", "나래", "파수", "용마",
        "owner", "admin", "manager", "official", "tidequus",
    )
    CHARACTER_NAME_BANNED = (
        "시발", "씨발", "씨빨", "ㅅㅂ", "병신", "븅신", "개새", "새끼", "좆", "존나", "지랄", "닥쳐", "꺼져", "미친", "섹스",
        "fuck", "shit", "bitch", "sex",
    )

    # 접속자 위치(presence): 방 크기(frontend office-floors.ts의 ROOM_WIDTH·ROOM_HEIGHT)와 표시 기준 시간
    ROOM_WIDTH = 3344
    ROOM_HEIGHT = 1200
    PRESENCE_TTL_SECONDS = 10
    PRESENCE_UNNAMED = "회원"
    OWNER_TAG_NAME = "용이"

    # 담당 역할(profiles.job_title): 이름표 아래 작은 글씨. 층 권한(role_assignments.role_key)과는 관계없다.
    JOB_TITLE_MIN = 2
    JOB_TITLE_MAX = 12
    JOB_TITLE_PATTERN = r"[가-힣A-Za-z0-9 ]+"
    # 권한으로 오해할 수 있는 말 (띄어쓰기를 빼고 어디에 들어 있어도 거부)
    JOB_TITLE_RESERVED = ("오너", "관리자", "대표", "운영자", "admin", "owner")

    def __init__(self):
        pass
