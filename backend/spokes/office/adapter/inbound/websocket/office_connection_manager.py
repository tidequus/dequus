import asyncio

from fastapi import WebSocket

from ..api.v1.presenter.office_presenter import OfficePresenter


class OfficeConnectionManager:
    """소켓 하나의 보낼 순서를 지킨다. 알림은 큐에 넣기만 하고(기다리지 않음) 따로 도는 writer가 보낸다.
    느린 연결 하나가 다른 사람에게 가는 알림을 막지 않게 하고, 큐가 넘치면 그 연결만 끊는다."""

    QUEUE_LIMIT = 1000
    OVERFLOW = 1013  # try again later

    def __init__(self, websocket: WebSocket):
        self.websocket = websocket
        self.queue: asyncio.Queue[dict | None] = asyncio.Queue(self.QUEUE_LIMIT)
        self.overflowed = False

    def push(self, payload: dict) -> None:
        if self.overflowed:
            return
        try:
            self.queue.put_nowait(payload)
        except asyncio.QueueFull:
            self.overflowed = True
            self.queue = asyncio.Queue(1)
            self.queue.put_nowait(None)

    def push_event(self, event: dict) -> None:
        """OfficeBroadcastPort 구독 handler: 이벤트를 화면용 모양으로 바꿔 큐에 넣는다."""
        self.push(OfficePresenter.event(event))

    async def run_writer(self) -> None:
        while True:
            payload = await self.queue.get()
            if payload is None:
                await self.websocket.close(code=self.OVERFLOW)
                return
            await self.websocket.send_json(payload)
