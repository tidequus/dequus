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

    def __init__(self):
        pass
