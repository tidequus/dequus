from ....use_cases.ports.office_state_port import OfficeStatePort


class MemoryOfficeStateRepository(OfficeStatePort):
    """서버 프로세스 메모리에 둔 층별 상태. 서버가 하나일 때만 모든 팀원이 서로를 본다."""

    def __init__(self):
        # 층 단위 접속자: {층: {user_id: {"member": {...}, "connections": n}}}
        self.rooms: dict[int, dict[str, dict]] = {}
        # 의자: {층: {의자 번호: user_id}}
        self.seats: dict[int, dict[int, str]] = {}
        # 회의실 안에 있는 회원: {층: [user_id, ...]} (들어온 순서)
        self.meeting: dict[int, list[str]] = {}
        # 채팅: {(층, 채널): [message, ...]}
        self.chats: dict[tuple[int, str], list[dict]] = {}
        # 오너가 회의실을 잠근 층
        self.locked_meetings: set[int] = set()

    async def add_connection(self, floor_number: int, member: dict) -> dict:
        room = self.rooms.setdefault(floor_number, {})
        entry = room.get(member["user_id"])
        if entry is None:
            entry = {"member": {**member, "x": None, "y": None, "seat": None}, "connections": 0}
            room[member["user_id"]] = entry
        entry["connections"] += 1
        return dict(entry["member"])

    async def remove_connection(self, floor_number: int, user_id: str) -> dict | None:
        room = self.rooms.get(floor_number, {})
        entry = room.get(user_id)
        if entry is None:
            return None
        entry["connections"] -= 1
        if entry["connections"] > 0:
            return None
        del room[user_id]
        await self.release_seat(floor_number, user_id)
        await self.set_in_meeting(floor_number, user_id, False)
        return dict(entry["member"])

    async def update_position(self, floor_number: int, user_id: str, x: float, y: float) -> tuple[dict, bool] | None:
        entry = self.rooms.get(floor_number, {}).get(user_id)
        if entry is None:
            return None
        is_new = entry["member"]["x"] is None
        entry["member"]["x"] = x
        entry["member"]["y"] = y
        return dict(entry["member"]), is_new

    async def set_in_meeting(self, floor_number: int, user_id: str, inside: bool) -> bool:
        inside_now = self.meeting.setdefault(floor_number, [])
        if inside == (user_id in inside_now):
            return False
        if inside:
            inside_now.append(user_id)
        else:
            inside_now.remove(user_id)
        return True

    async def meeting_members(self, floor_number: int) -> list[str]:
        room = self.rooms.get(floor_number, {})
        return [room[user_id]["member"]["presence_id"] for user_id in self.meeting.get(floor_number, []) if user_id in room]

    def _set_member_seat(self, floor_number: int, user_id: str, seat: int | None) -> None:
        entry = self.rooms.get(floor_number, {}).get(user_id)
        if entry is not None:
            entry["member"]["seat"] = seat

    async def take_seat(self, floor_number: int, user_id: str, seat: int) -> bool:
        seats = self.seats.setdefault(floor_number, {})
        owner = seats.get(seat)
        if owner is not None and owner != user_id:
            return False
        for number, holder in list(seats.items()):
            if holder == user_id:
                del seats[number]
        seats[seat] = user_id
        self._set_member_seat(floor_number, user_id, seat)
        return True

    async def release_seat(self, floor_number: int, user_id: str) -> int | None:
        seats = self.seats.get(floor_number, {})
        for number, holder in list(seats.items()):
            if holder == user_id:
                del seats[number]
                self._set_member_seat(floor_number, user_id, None)
                return number
        return None

    async def release_seat_number(self, floor_number: int, seat: int) -> dict | None:
        user_id = self.seats.get(floor_number, {}).pop(seat, None)
        if user_id is None:
            return None
        self._set_member_seat(floor_number, user_id, None)
        entry = self.rooms.get(floor_number, {}).get(user_id)
        return dict(entry["member"]) if entry is not None else None

    async def find_member(self, floor_number: int, presence_id: str) -> dict | None:
        for entry in self.rooms.get(floor_number, {}).values():
            if entry["member"]["presence_id"] == presence_id:
                return dict(entry["member"])
        return None

    async def set_meeting_locked(self, floor_number: int, locked: bool) -> bool:
        if locked == (floor_number in self.locked_meetings):
            return False
        if locked:
            self.locked_meetings.add(floor_number)
        else:
            self.locked_meetings.discard(floor_number)
        return True

    async def meeting_locked(self, floor_number: int) -> bool:
        return floor_number in self.locked_meetings

    async def snapshot(self, floor_number: int) -> list[dict]:
        return [dict(e["member"]) for e in self.rooms.get(floor_number, {}).values() if e["member"]["x"] is not None]

    async def append_chat(self, floor_number: int, channel: str, message: dict, limit: int) -> None:
        chats = self.chats.setdefault((floor_number, channel), [])
        chats.append(dict(message))
        del chats[:-limit]

    async def recent_chats(self, floor_number: int, channel: str) -> list[dict]:
        return [dict(message) for message in self.chats.get((floor_number, channel), [])]
