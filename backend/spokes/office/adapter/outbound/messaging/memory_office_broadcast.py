import uuid
from collections.abc import Callable

from ....use_cases.ports.office_broadcast_port import OfficeBroadcastPort


class MemoryOfficeBroadcast(OfficeBroadcastPort):
    """같은 서버 프로세스 안의 구독자에게만 이벤트를 넘긴다 (Redis pub/sub 자리)."""

    def __init__(self):
        self.subscribers: dict[str, tuple[str, Callable[[dict], None]]] = {}

    async def publish(self, channel: str, event: dict) -> None:
        for subscribed, handler in list(self.subscribers.values()):
            if subscribed == channel:
                handler(event)

    def subscribe(self, channel: str, handler: Callable[[dict], None]) -> str:
        subscription_id = uuid.uuid4().hex
        self.subscribers[subscription_id] = (channel, handler)
        return subscription_id

    def unsubscribe(self, subscription_id: str) -> None:
        self.subscribers.pop(subscription_id, None)
