"""POST /contact 요청 제한·본문 크기·입력 검증. 메일은 실제로 보내지 않는다 (ContactService.send를 바꿔 끼운다)."""

import base64
import threading

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from ..adapter.inbound.api.v1.controller import contact_controller as module
from ..domain.model.contact_model import MAX_CONTACT_BODY_BYTES
from ..use_cases.service.contact_rate_limiter import ContactRateLimiter


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def sent():
    return []


@pytest.fixture
def client(monkeypatch, clock, sent):
    monkeypatch.setattr(module, "ip_limiter", ContactRateLimiter(5, 600, clock=clock))
    monkeypatch.setattr(module, "email_limiter", ContactRateLimiter(5, 600, clock=clock))
    monkeypatch.setattr(module, "global_limiter", ContactRateLimiter(30, 600, clock=clock))

    def fake_send(self, reply_email, message, attachments):
        sent.append(reply_email)
        return {"ok": True, "message_id": f"m{len(sent)}"}

    monkeypatch.setattr(module.ContactService, "send", fake_send)
    app = FastAPI()
    app.include_router(module.router)
    return TestClient(app)


def post(client, email="visitor@example.com", message="안녕하세요", ip="203.0.113.1", **extra):
    return client.post("/contact", json={"reply_email": email, "message": message, **extra}, headers={"x-forwarded-for": ip})


def test_normal_request_is_sent(client, sent):
    response = post(client)
    assert response.status_code == 200 and response.json() == {"ok": True, "message_id": "m1"}
    assert sent == ["visitor@example.com"]


def test_same_ip_is_limited_after_five_and_recovers_after_window(client, clock, sent):
    for n in range(5):
        assert post(client, email=f"user{n}@example.com").status_code == 200
    blocked = post(client, email="user9@example.com")
    assert blocked.status_code == 429
    assert blocked.json()["detail"] == module.TOO_MANY
    assert 1 <= int(blocked.headers["retry-after"]) <= 600
    assert len(sent) == 5
    assert post(client, email="other@example.com", ip="198.51.100.7").status_code == 200  # 다른 IP는 영향 없음
    clock.now += 601
    assert post(client, email="user9@example.com").status_code == 200


def test_same_reply_email_is_limited_across_ips(client, sent):
    for n in range(5):
        assert post(client, email="Spam@Example.com", ip=f"203.0.113.{n + 10}").status_code == 200
    assert post(client, email="spam@example.com", ip="203.0.113.99").status_code == 429
    assert len(sent) == 5


def test_whole_server_limit_bounds_rotating_ips_and_emails(client, sent):
    for n in range(30):
        assert post(client, email=f"u{n}@example.com", ip=f"10.0.{n}.1").status_code == 200
    assert post(client, email="u99@example.com", ip="10.9.9.9").status_code == 429
    assert len(sent) == 30


def test_invalid_requests_count_against_the_ip(client, sent):
    for _ in range(5):
        assert post(client, email="not-an-email").status_code == 422
    assert post(client).status_code == 429
    assert sent == []


@pytest.mark.parametrize("payload", [
    {"reply_email": "", "message": "내용"},
    {"reply_email": "a@b.co", "message": "   "},
    {"reply_email": "a@b.co", "message": "x" * 5001},
    {"reply_email": "a@b.co", "message": "내용", "attachments": [{"file_name": "run.exe", "content_base64": "QQ=="}]},
    {"reply_email": "a@b.co", "message": "내용", "attachments": [{"file_name": "a.txt", "content_base64": "%%%"}]},
    {"message": "내용"},
])
def test_bad_input_is_422_with_readable_detail(client, sent, payload):
    response = client.post("/contact", json=payload)
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list) and detail and "msg" in detail[0]
    assert sent == []


def test_broken_json_is_422(client, sent):
    response = client.post("/contact", content=b"{not json", headers={"content-type": "application/json"})
    assert response.status_code == 422 and sent == []


def test_non_json_content_type_is_415(client, sent):
    response = client.post("/contact", content=b"reply_email=a@b.co", headers={"content-type": "application/x-www-form-urlencoded"})
    assert response.status_code == 415 and sent == []


def test_declared_oversize_body_is_413(client, sent):
    response = client.post("/contact", content=b"{}", headers={"content-type": "application/json", "content-length": str(MAX_CONTACT_BODY_BYTES + 1)})
    assert response.status_code == 413 and sent == []


def test_streamed_oversize_body_is_413(client, sent):
    def chunks():
        for _ in range(5):
            yield b" " * 1_000_000

    response = client.post("/contact", content=chunks(), headers={"content-type": "application/json"})
    assert response.status_code == 413 and sent == []


def test_largest_allowed_attachments_still_go_through(client, sent):
    content = base64.b64encode(b"a" * (3 * 1024 * 1024)).decode()
    response = post(client, attachments=[{"file_name": "big.txt", "content_base64": content}])
    assert response.status_code == 200 and len(sent) == 1


def test_limiter_is_exact_under_concurrent_requests():
    limiter = ContactRateLimiter(limit=5, window_seconds=600, clock=lambda: 0.0)
    results: list[float | None] = []
    lock = threading.Lock()

    def worker():
        outcome = limiter.hit("same-ip")
        with lock:
            results.append(outcome)

    threads = [threading.Thread(target=worker) for _ in range(50)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sum(outcome is None for outcome in results) == 5


def test_limiter_memory_is_bounded():
    clock = Clock()
    limiter = ContactRateLimiter(limit=5, window_seconds=600, clock=clock, max_keys=100)
    for n in range(1000):
        limiter.hit(f"ip-{n}")
    assert len(limiter._hits) <= 100
