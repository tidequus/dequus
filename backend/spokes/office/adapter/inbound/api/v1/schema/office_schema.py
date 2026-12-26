from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter


class OfficeMoveMessage(BaseModel):
    """{"type": "move", "x", "y"}: 방 좌표, 초당 10번 정도."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["move"]
    x: float = Field(ge=0, le=3344)
    y: float = Field(ge=0, le=1200)


class OfficeSitMessage(BaseModel):
    """{"type": "sit", "seat"}: 3층 의자 번호 (프론트 3층 배치의 seats 순서)."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["sit"]
    seat: int = Field(ge=0, le=99)


class OfficeStandMessage(BaseModel):
    """{"type": "stand"}: 앉아 있던 의자에서 일어난다."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["stand"]


class OfficeChatMessage(BaseModel):
    """{"type": "chat", "channel", "body"}: channel은 team(3층 전체)·meeting(회의실 안).
    길이·공백 규칙은 ChatBody가 판정한다 (터무니없이 긴 글만 여기서 막는다)."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["chat"]
    channel: Literal["team", "meeting"]
    body: str = Field(max_length=2000)


class OfficeKickMessage(BaseModel):
    """{"type": "kick", "presence_id"}: 오너 전용. 접속 중인 회원을 3층에서 내보낸다 (서버가 오너인지 다시 확인한다)."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["kick"]
    presence_id: str = Field(pattern=r"^[0-9a-f-]{36}$")


class OfficeReleaseSeatMessage(BaseModel):
    """{"type": "release_seat", "seat"}: 오너 전용. 다른 사람이 앉아 있는 의자를 비운다."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["release_seat"]
    seat: int = Field(ge=0, le=99)


class OfficeMeetingLockMessage(BaseModel):
    """{"type": "meeting_lock", "locked"}: 오너 전용. 회의실을 잠그거나 연다."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["meeting_lock"]
    locked: bool


OfficeClientMessage = TypeAdapter(
    Annotated[
        OfficeMoveMessage | OfficeSitMessage | OfficeStandMessage | OfficeChatMessage
        | OfficeKickMessage | OfficeReleaseSeatMessage | OfficeMeetingLockMessage,
        Field(discriminator="type"),
    ]
)
