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
    # 회원·팀원이 고르는 공식 캐릭터 그림 (장식 없음). 회원 캐릭터 layers의 "figure"에 저장하고, 없으면 마리다.
    # 오너(서버가 확인한 owner)는 저장값과 상관없이 왕관 쓴 용이, 에이전트·NPC는 금메달 마리로 고정이다.
    FIGURE_KEY = "figure"
    FIGURES: tuple[str, ...] = ("mari", "dragon")
    DEFAULT_FIGURE = "mari"
    # 캐릭터가 아직 없는 회원이 그림만 고를 때 함께 저장하는 이름표 값 (화면의 기본 이름표 색과 같은 라벤더)
    DEFAULT_MEMBER_BASE = "horse"
    DEFAULT_MEMBER_LAYERS: dict[str, str] = {"color_variant": "lavender", "expression": "smile", "accessory": "none", "prop": "none"}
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

    # 업무 역할(profiles.job_title): 이름표 아래 작은 글씨. 다섯 가지 중 하나이며 고르지 않으면 미지정(null).
    # 시스템 권한(role_assignments.role_key)과는 완전히 별개다. 어떤 역할을 골라도 권한이 생기거나 오르지 않는다.
    JOB_ROLES = ("Architect", "DBA", "Developer", "Operator", "Publisher")

    def __init__(self):
        pass
