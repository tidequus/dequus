"""POST /login: 이메일·비밀번호·토큰·키가 서버 로그(표준 출력·오류·logging)에 남지 않는다."""

import io
import json
import logging
import urllib.error

import pytest
from fastapi.testclient import TestClient

from backend import main

EMAIL = "private.person@example.com"
PASSWORD = "Sup3r-Secret-Pa55"
ACCESS_TOKEN = "eyJ-fake-access-token-value"
API_KEY = "fake-service-key-value"


class FakeResponse:
    status = 200

    def __init__(self, payload: dict):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "SUPABASE_URL", "https://auth.invalid")
    monkeypatch.setattr(main, "SUPABASE_KEY", API_KEY)
    return TestClient(main.app)


def assert_nothing_sensitive(capsys, caplog):
    out, err = capsys.readouterr()
    logged = out + err + caplog.text
    for secret in (EMAIL, "private.person", PASSWORD, ACCESS_TOKEN, API_KEY):
        assert secret not in logged


def test_successful_login_logs_no_email_password_or_token(client, monkeypatch, capsys, caplog):
    caplog.set_level(logging.DEBUG)
    monkeypatch.setattr(main.urllib.request, "urlopen",
                        lambda request, timeout: FakeResponse({"access_token": ACCESS_TOKEN, "user": {"id": "u1"}}))
    response = client.post("/login", json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 200 and response.json()["access_token"] == ACCESS_TOKEN
    assert_nothing_sensitive(capsys, caplog)


def test_failed_login_logs_no_email_or_password(client, monkeypatch, capsys, caplog):
    caplog.set_level(logging.DEBUG)

    def reject(request, timeout):
        raise urllib.error.HTTPError(request.full_url, 400, "Bad Request", {}, io.BytesIO(b'{"error_code": "invalid_credentials"}'))

    monkeypatch.setattr(main.urllib.request, "urlopen", reject)
    response = client.post("/login", json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 401
    assert EMAIL not in response.text and PASSWORD not in response.text
    assert_nothing_sensitive(capsys, caplog)


def test_missing_password_is_rejected_without_logging(client, capsys, caplog):
    caplog.set_level(logging.DEBUG)
    assert client.post("/login", json={"email": EMAIL, "password": ""}).status_code == 400
    assert_nothing_sensitive(capsys, caplog)
