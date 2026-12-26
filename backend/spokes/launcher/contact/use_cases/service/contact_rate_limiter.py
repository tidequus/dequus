import threading
import time
from collections import deque
from collections.abc import Callable


class ContactRateLimiter:
    """문의 메일 요청 제한. 키(IP, 회신 주소, 전체)마다 최근 window_seconds 안의 요청 시각을 프로세스 메모리에 둔다.

    서버 인스턴스마다 따로 센다. 여러 인스턴스가 함께 세려면 공유 저장소가 필요하다 (승인 대기,
    design/hq/access-policy-security-review-2026-12-25.md 10장).
    """

    def __init__(self, limit: int, window_seconds: float, clock: Callable[[], float] = time.monotonic, max_keys: int = 10_000):
        self.limit = limit
        self.window_seconds = window_seconds
        self.clock = clock
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> float | None:
        """요청 하나를 센다. 허용이면 None, 제한에 걸리면 기록하지 않고 다시 시도할 수 있을 때까지의 초를 돌려준다."""
        with self._lock:
            now = self.clock()
            hits = self._hits.get(key)
            if hits is None:
                self._make_room(now)
                hits = self._hits[key] = deque()
            while hits and hits[0] <= now - self.window_seconds:
                hits.popleft()
            if len(hits) >= self.limit:
                return max(hits[0] + self.window_seconds - now, 1.0)
            hits.append(now)
            return None

    def _make_room(self, now: float) -> None:
        """키가 너무 많으면 기간이 지난 키부터, 그래도 많으면 가장 오래된 키부터 지운다 (메모리 상한)."""
        if len(self._hits) < self.max_keys:
            return
        for key in [key for key, hits in self._hits.items() if not hits or hits[-1] <= now - self.window_seconds]:
            del self._hits[key]
        while len(self._hits) >= self.max_keys:
            del self._hits[next(iter(self._hits))]
