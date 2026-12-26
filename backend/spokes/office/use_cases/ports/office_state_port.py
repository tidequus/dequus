from abc import ABC, abstractmethod


class OfficeStatePort(ABC):
    """층별 접속자·의자·회의실 참석자·채팅 상태 저장소. 지금은 서버 메모리, 서버가 여러 개가 되면 Redis 어댑터로 바꾼다.
    한 회원이 창을 여러 개 열면 연결 수만 늘고 접속자는 한 명으로 센다. 여러 서버에서도 맞도록
    의자 차지는 저장소가 한 번에(원자적으로) 판정한다."""

    @abstractmethod
    async def add_connection(self, floor_number: int, member: dict) -> dict:
        """연결을 더하고 이 회원의 대표 정보(층 안에서 같은 presence_id)를 돌려준다."""

    @abstractmethod
    async def remove_connection(self, floor_number: int, user_id: str) -> dict | None:
        """연결을 하나 빼고, 마지막 연결이었으면 지운 회원 정보를 돌려준다(앉은 의자와 회의실 참석도 비운다)."""

    @abstractmethod
    async def update_position(self, floor_number: int, user_id: str, x: float, y: float) -> tuple[dict, bool] | None:
        """위치를 저장하고 (회원 정보, 처음 자리를 잡았는가)를 돌려준다. 연결이 없는 회원이면 None."""

    @abstractmethod
    async def set_in_meeting(self, floor_number: int, user_id: str, inside: bool) -> bool:
        """회의실 안에 있는지 기록한다. 바뀌었으면 True."""

    @abstractmethod
    async def meeting_members(self, floor_number: int) -> list[str]:
        """회의실 안에 있는 접속자의 presence_id (들어온 순서)."""

    @abstractmethod
    async def take_seat(self, floor_number: int, user_id: str, seat: int) -> bool:
        """의자를 차지한다. 다른 사람이 앉아 있으면 False. 원래 앉아 있던 의자는 비운다."""

    @abstractmethod
    async def release_seat(self, floor_number: int, user_id: str) -> int | None:
        """앉아 있던 의자를 비우고 그 번호를 돌려준다. 앉아 있지 않았으면 None."""

    @abstractmethod
    async def release_seat_number(self, floor_number: int, seat: int) -> dict | None:
        """그 의자를 비우고 앉아 있던 회원 정보를 돌려준다 (오너 관리). 비어 있었으면 None."""

    @abstractmethod
    async def find_member(self, floor_number: int, presence_id: str) -> dict | None:
        """presence_id로 접속 중인 회원 정보를 찾는다 (오너 관리). 없으면 None."""

    @abstractmethod
    async def set_meeting_locked(self, floor_number: int, locked: bool) -> bool:
        """오너가 회의실을 잠그거나 연다. 바뀌었으면 True."""

    @abstractmethod
    async def meeting_locked(self, floor_number: int) -> bool:
        """회의실이 잠겨 있는가 (잠겨 있으면 오너가 아닌 사람은 새로 들어갈 수 없다)."""

    @abstractmethod
    async def snapshot(self, floor_number: int) -> list[dict]:
        """그 층에서 자리를 잡은(위치를 한 번이라도 보낸) 접속자 전체."""

    @abstractmethod
    async def append_chat(self, floor_number: int, channel: str, message: dict, limit: int) -> None:
        """채널(team·meeting)에 채팅을 더하고 최근 limit개만 남긴다."""

    @abstractmethod
    async def recent_chats(self, floor_number: int, channel: str) -> list[dict]:
        """채널의 최근 채팅 (오래된 것부터)."""
