class OfficePresenter:
    """서버 → 브라우저 이벤트 모양. user_id는 절대 내보내지 않는다.

    {"type": "snapshot", "me", "home_room", "areas", "start", "rooms", "members", "chats", "meeting_members",
     "is_owner", "meeting_locked"}                                                               연결 직후 한 번
    {"type": "joined", "member"} / {"type": "moved", "presence_id", "x", "y"} / {"type": "left", "presence_id"}
    {"type": "seated", "presence_id", "seat"} / {"type": "stood", "presence_id"}
    {"type": "chat", "channel": "team"|"meeting", "message": {"message_id", "presence_id", "character_name", "body", "created_at"}}
    {"type": "meeting_members", "presence_ids"}                                       회의실 안에 있는 사람이 바뀔 때
    {"type": "meeting", "inside", "chats"}                         보낸 사람에게만: 회의실에 들어감(최근 회의실 채팅)·나감
    {"type": "meeting_lock", "locked"}                                                오너가 회의실을 잠그거나 열 때
    {"type": "correction", "x", "y"}                     보낸 사람에게만: 이동이 거부되어 마지막으로 받아들인 위치로 되돌림
    {"type": "error", "detail"}                                                                    보낸 사람에게만
    """

    def __init__(self):
        pass

    @staticmethod
    def member(member: dict) -> dict:
        return {
            "presence_id": member["presence_id"],
            "character_name": member["character_name"],
            "job_title": member.get("job_title"),
            "character": member.get("character"),
            "is_owner": bool(member.get("is_owner")),
            "seat": member.get("seat"),
            "x": float(member["x"]),
            "y": float(member["y"]),
        }

    @staticmethod
    def chat(message: dict) -> dict:
        return {key: message[key] for key in ("message_id", "presence_id", "character_name", "body", "created_at")}

    @staticmethod
    def point(value: tuple | None) -> dict | None:
        return {"x": float(value[0]), "y": float(value[1])} if value else None

    @classmethod
    def snapshot(cls, state: dict) -> dict:
        return {
            "type": "snapshot",
            "me": state["member"]["presence_id"],
            "home_room": state["home_room"],
            "areas": [[float(v) for v in box] for box in state["areas"]],
            "start": cls.point(state["start"]),
            "rooms": [{"room": int(r["room"]), "name": r["name"], "allowed": bool(r["allowed"]), "occupant": r["occupant"]} for r in state["rooms"]],
            "members": [cls.member(m) for m in state["members"]],
            "chats": [cls.chat(m) for m in state["chats"]],
            "meeting_members": list(state["meeting_members"]),
            "is_owner": bool(state["is_owner"]),
            "meeting_locked": bool(state["meeting_locked"]),
        }

    @classmethod
    def private(cls, event: dict) -> dict:
        """이 연결에만 보내는 이벤트 (회의실 들어감·나감, 위치 되돌림)."""
        if event["type"] == "correction":
            return {"type": "correction", "x": float(event["x"]), "y": float(event["y"])}
        return {"type": "meeting", "inside": bool(event["inside"]), "chats": [cls.chat(m) for m in event["chats"]]}

    @classmethod
    def event(cls, event: dict) -> dict:
        kind = event["type"]
        if kind == "joined":
            return {"type": "joined", "member": cls.member(event["member"])}
        if kind == "moved":
            return {"type": "moved", "presence_id": event["presence_id"], "x": float(event["x"]), "y": float(event["y"])}
        if kind == "seated":
            return {"type": "seated", "presence_id": event["presence_id"], "seat": int(event["seat"])}
        if kind == "stood":
            return {"type": "stood", "presence_id": event["presence_id"]}
        if kind == "chat":
            return {"type": "chat", "channel": event["channel"], "message": cls.chat(event["message"])}
        if kind == "meeting_members":
            return {"type": "meeting_members", "presence_ids": list(event["presence_ids"])}
        if kind == "meeting_lock":
            return {"type": "meeting_lock", "locked": bool(event["locked"])}
        return {"type": "left", "presence_id": event["presence_id"]}

    @staticmethod
    def error(detail: str) -> dict:
        return {"type": "error", "detail": detail}
