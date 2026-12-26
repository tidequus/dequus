"""API 문서 노출: 로컬에서는 열리고, Vercel 배포 환경(VERCEL 환경변수)에서는 404."""

import importlib
import sys

import pytest
from fastapi.testclient import TestClient

DOC_PATHS = ("/docs", "/redoc", "/openapi.json")


def load_app(monkeypatch, vercel: str | None):
    if vercel is None:
        monkeypatch.delenv("VERCEL", raising=False)
    else:
        monkeypatch.setenv("VERCEL", vercel)
    sys.modules.pop("backend.main", None)
    module = importlib.import_module("backend.main")
    return module


@pytest.fixture(autouse=True)
def restore_main():
    """다시 불러온 main 대신 원래 모듈을 되돌려 다른 테스트에 영향이 없게 한다."""
    import backend

    original = sys.modules.get("backend.main")
    yield
    if original is not None:
        sys.modules["backend.main"] = original
        backend.main = original


def test_docs_open_in_local_development(monkeypatch):
    client = TestClient(load_app(monkeypatch, None).app)
    for path in DOC_PATHS:
        assert client.get(path).status_code == 200


def test_docs_closed_on_vercel(monkeypatch):
    client = TestClient(load_app(monkeypatch, "1").app)
    for path in DOC_PATHS:
        assert client.get(path).status_code == 404
    # 문서만 닫히고 API는 그대로 동작한다
    assert client.get("/hq/me").status_code == 401
