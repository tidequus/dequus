"""POST /feature/preview·/feature/upload 보안 테스트: 오너 인증, 크기 상한, 형식·내용 검사, 파일 이름 정리, 원자적 저장."""
import os

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.shared.authz.adapter.inbound.api.v1.router import authz_router
from backend.shared.authz.domain.entities.authz_error import AuthzAuthError, AuthzForbiddenError
from backend.spokes.launcher.feature.adapter.inbound.api.v1.controller import feature_controller
from backend.spokes.launcher.feature.use_cases.service.feature_service import MAX_UPLOAD_BYTES, FeatureService

ORIGIN = "http://localhost:5173"
OWNER = {"Authorization": "Bearer token-owner", "Origin": ORIGIN}
MEMBER = {"Authorization": "Bearer token-member", "Origin": ORIGIN}
CSV = "name,age\n용이,3\n마리,2\n".encode("utf-8")
XLSX_HEAD = b"PK\x03\x04"


class FakeAuthz:
    """require_owner만 흉내 낸다: 토큰 없음 401, 오너가 아니면 403."""

    def require_owner(self, access_token, now):
        if not access_token:
            raise AuthzAuthError("로그인이 필요합니다.")
        if access_token != "token-owner":
            raise AuthzForbiddenError("오너만 사용할 수 있습니다.")
        return object()


@pytest.fixture
def data_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(authz_router, "authz_interactor", lambda: FakeAuthz())
    monkeypatch.setattr(feature_controller, "feature_service", FeatureService(tmp_path))
    return tmp_path


@pytest.fixture
def client():
    return TestClient(app)


def upload(client, name, body, headers=OWNER, content_type="text/csv", path="/feature/upload"):
    return client.post(path, params={"file_name": name}, content=body, headers={**headers, "Content-Type": content_type})


def saved(data_dir):
    return sorted(p.name for p in data_dir.iterdir())


def test_anonymous_upload_and_preview_are_rejected(client, data_dir):
    assert upload(client, "a.csv", CSV, headers={"Origin": ORIGIN}).status_code == 401
    assert upload(client, "a.csv", CSV, headers={"Origin": ORIGIN}, path="/feature/preview").status_code == 401
    assert saved(data_dir) == []


def test_non_owner_is_rejected(client, data_dir):
    assert upload(client, "a.csv", CSV, headers=MEMBER).status_code == 403
    assert upload(client, "a.csv", CSV, headers=MEMBER, path="/feature/preview").status_code == 403
    assert saved(data_dir) == []


def test_cookie_upload_from_untrusted_origin_is_rejected(client, data_dir):
    client.cookies.set("hq_session", "token-owner")
    response = upload(client, "a.csv", CSV, headers={"Origin": "https://evil.example"})
    assert response.status_code == 403
    assert saved(data_dir) == []


def test_owner_upload_saves_file_without_leftovers(client, data_dir):
    response = upload(client, "train.csv", CSV)
    assert response.status_code == 200
    body = response.json()
    assert body["file_name"] == "train.csv" and body["row_count"] == 2 and body["columns"] == ["name", "age"]
    assert saved(data_dir) == ["train.csv"]
    assert (data_dir / "train.csv").read_bytes() == CSV


def test_owner_preview_does_not_save(client, data_dir):
    assert upload(client, "train.csv", CSV, path="/feature/preview").status_code == 200
    assert saved(data_dir) == []


def test_declared_size_over_limit_is_rejected_before_reading(client, data_dir):
    big = b"a,b\n" + b"1,2\n" * (MAX_UPLOAD_BYTES // 4 + 1)
    response = upload(client, "big.csv", big)
    assert response.status_code == 413
    assert "4MB" in response.json()["detail"]
    assert saved(data_dir) == []


def test_streamed_body_over_limit_is_rejected(client, data_dir):
    def chunks():
        yield b"a,b\n"
        for _ in range(MAX_UPLOAD_BYTES // 65536 + 2):
            yield b"1,2\n" * 16384

    response = client.post("/feature/upload", params={"file_name": "big.csv"}, content=chunks(), headers={**OWNER, "Content-Type": "text/csv"})
    assert response.status_code == 413
    assert saved(data_dir) == []


@pytest.mark.parametrize("content_type", ["image/png", "text/html", "application/json", ""])
def test_wrong_content_type_is_rejected(client, data_dir, content_type):
    assert upload(client, "a.csv", CSV, content_type=content_type).status_code == 415
    assert saved(data_dir) == []


@pytest.mark.parametrize("name", ["run.exe", "a.csv.exe", "notes.txt", "csv", ".csv", "CON.csv", "nul.xlsx", "a" * 130 + ".csv"])
def test_bad_extension_or_name_is_rejected(client, data_dir, name):
    assert upload(client, name, CSV).status_code == 400
    assert saved(data_dir) == []


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("../../evil.csv", "evil.csv"),
        ("..\\..\\windows\\evil.csv", "evil.csv"),
        ("/etc/passwd.csv", "passwd.csv"),
        ("<script>.csv", "_script_.csv"),
        ("보고서 2026.csv", "보고서 2026.csv"),
    ],
)
def test_file_name_is_normalized_inside_data_dir(client, data_dir, name, expected):
    response = upload(client, name, CSV)
    assert response.status_code == 200
    assert response.json()["file_name"] == expected
    assert saved(data_dir) == [expected]
    assert not (data_dir.parent / "evil.csv").exists()


def test_content_must_match_extension(client, data_dir):
    assert upload(client, "fake.xlsx", CSV).status_code == 400
    assert upload(client, "fake.xls", XLSX_HEAD + b"0" * 32).status_code == 400
    assert upload(client, "binary.csv", b"a,b\n\x00\x01\x02").status_code == 400
    assert upload(client, "empty.csv", b"").status_code == 400
    assert saved(data_dir) == []


def test_failed_write_leaves_no_partial_file_and_hides_paths(client, data_dir, monkeypatch):
    (data_dir / "keep.csv").write_bytes(b"old,data\n1,2\n")

    def broken_replace(source, target):
        raise OSError(f"disk full while writing {target}")

    monkeypatch.setattr(os, "replace", broken_replace)
    response = upload(client, "keep.csv", CSV)
    assert response.status_code == 500
    assert str(data_dir) not in response.json()["detail"] and "disk" not in response.json()["detail"]
    assert saved(data_dir) == ["keep.csv"]
    assert (data_dir / "keep.csv").read_bytes() == b"old,data\n1,2\n"


# ---------------------------------------------------------------- 오너 전용 경계 (2026-12-26 보강)
@pytest.mark.parametrize(
    "extra",
    [
        {"params": {"is_owner": "true", "role": "owner"}},
        {"headers": {"X-Role": "owner", "X-Is-Owner": "true", "X-User-Role": "owner"}},
        {"cookies": {"is_owner": "true", "role": "owner"}},
    ],
)
def test_client_supplied_owner_claims_are_ignored(client, data_dir, extra):
    # 오너 여부는 서버가 토큰으로 확인한 배정만 본다: 요청에 오너라고 적어 보내도 일반 회원은 403
    for name, value in extra.get("cookies", {}).items():
        client.cookies.set(name, value)
    response = client.post(
        "/feature/upload",
        params={"file_name": "a.csv", **extra.get("params", {})},
        content=CSV,
        headers={**MEMBER, "Content-Type": "text/csv", **extra.get("headers", {})},
    )
    assert response.status_code == 403
    assert saved(data_dir) == []


def test_agent_principal_does_not_inherit_owner(client, tmp_path, monkeypatch):
    # 실제 AuthzInteractor로 확인한다: AI 에이전트(principal_type=agent)에게 owner 배정이 있어도 오너 전용 API는 열리지 않는다
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
    from backend.spokes.hq.tests import test_hq

    store = test_hq.FakeStore()
    store.grant("agent", "owner", "global", principal_type="agent")
    monkeypatch.setattr(authz_router, "authz_interactor", lambda: AuthzInteractor(store))
    monkeypatch.setattr(feature_controller, "feature_service", FeatureService(tmp_path))
    agent = {"Authorization": "Bearer token-agent", "Origin": ORIGIN}
    assert upload(client, "a.csv", CSV, headers=agent).status_code == 403
    assert upload(client, "a.csv", CSV, headers=agent, path="/feature/preview").status_code == 403
    assert upload(client, "a.csv", CSV, headers={"Authorization": "Bearer token-owner", "Origin": ORIGIN}).status_code == 200
    assert saved(tmp_path) == ["a.csv"]


def test_feature_api_has_no_file_read_download_or_delete_routes():
    # 저장한 파일을 다시 읽거나 내려받거나 지우는 API는 없다 (파일 ID 추측·임의 경로 다운로드의 입구가 없다)
    routes = {(route.path, method) for route in feature_controller.router.routes for method in route.methods}
    assert routes == {("/feature", "GET"), ("/feature/preview", "POST"), ("/feature/upload", "POST")}
