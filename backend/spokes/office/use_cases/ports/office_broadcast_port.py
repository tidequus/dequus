from abc import ABC, abstractmethod
from collections.abc import Callable


class OfficeBroadcastPort(ABC):
    """채널별 이벤트 알림. 채널은 "층:공간"(예: "3:meeting"). 지금은 같은 서버 안의 구독자에게만,
    나중에는 Redis pub/sub으로 다른 서버에도 보낸다.
    이벤트는 보는 사람과 무관한 dict이며, user_id는 들어 있어도 화면으로 나가기 전에 presenter가 뺀다."""

    @abstractmethod
    async def publish(self, channel: str, event: dict) -> None:
        """같은 채널 구독자 모두에게 보낸다."""

    @abstractmethod
    def subscribe(self, channel: str, handler: Callable[[dict], None]) -> str:
        """구독을 등록하고 해지용 키를 돌려준다. handler는 기다리지 않고 바로 끝나야 한다."""

    @abstractmethod
    def unsubscribe(self, subscription_id: str) -> None:
        """구독을 해지한다. 없는 키는 무시한다."""
