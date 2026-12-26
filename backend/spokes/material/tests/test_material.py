import io
import zipfile

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.shared.authz.domain.entities.authz_error import AuthzAuthError
from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
from backend.spokes.material.adapter.inbound.api.v1.router import material_router as module
from backend.spokes.material.use_cases.interactor.material_interactor import MaterialInteractor
from backend.spokes.material.use_cases.ports.material_repository_port import MaterialRepositoryPort

ORIGIN = "http://localhost:5173"
BASE = "/hq/materials"
OWNER, MEMBER_A, MEMBER_B = "token-owner", "token-a", "token-b"
USER_A, USER_B = "00000000-0000-4000-8000-00000000000a", "00000000-0000-4000-8000-00000000000b"
USER_OF = {
    "token-owner": "00000000-0000-4000-8000-000000000001",
    "token-a": USER_A,
    "token-b": USER_B,
    "token-dm": "00000000-0000-4000-8000-00000000000d",
    "token-admin": "00000000-0000-4000-8000-0000000000ad",
    "token-plain": "00000000-0000-4000-8000-0000000000ee",
}
THREE_F = {"floor_number": 3, "office_type": "department"}


def assignments() -> dict:
    """실제 AuthzInteractor가 판정할 배정 행. 3층은 사무실 배정으로만 열린다."""
    return {
        USER_OF["token-owner"]: [{"id": "a-o", "role_key": "owner", "scope_type": "global"}],
        USER_A: [{"id": "a-a", "role_key": "team_member", "scope_type": "office", "scope_office_id": "office-2", "offices": THREE_F}],
        USER_B: [{"id": "a-b", "role_key": "team_member", "scope_type": "office", "scope_office_id": "office-3", "offices": THREE_F}],
        USER_OF["token-dm"]: [{"id": "a-d", "role_key": "department_manager", "scope_type": "office", "scope_office_id": "office-4",
                               "offices": THREE_F}],
        USER_OF["token-admin"]: [{"id": "a-ad", "role_key": "administrator", "scope_type": "global"}],
        USER_OF["token-plain"]: [],
    }


class PolicyAuthzRepository:
    def __init__(self):
        self.rows = assignments()

    def verify_token(self, token):
        if token not in USER_OF:
            raise AuthzAuthError("로그인이 만료되었거나 유효하지 않습니다.")
        return {"user_id": USER_OF[token], "email": None}

    def get_user_status(self, user_id):
        return "active" if user_id in self.rows else None

    def list_assignments(self, principal_type, principal_id):
        return self.rows.get(principal_id, [])


class MemoryMaterialRepository(MaterialRepositoryPort):
    def __init__(self, authz_rows: dict):
        self.rows: dict[str, dict] = {}
        self.objects: dict[str, bytes] = {}
        self.audits: list[dict] = []
        self.authz_rows = authz_rows

    def list_materials(self):
        return sorted(self.rows.values(), key=lambda row: row["created_at"], reverse=True)

    def get_material(self, material_id):
        return dict(self.rows[material_id]) if material_id in self.rows else None

    def create_material(self, row):
        self.rows[row["id"]] = dict(row)
        return dict(row)

    def update_material(self, material_id, changes):
        self.rows[material_id].update(changes)
        return dict(self.rows[material_id])

    def put_object(self, storage_key, content, mime):
        assert storage_key not in self.objects
        self.objects[storage_key] = content

    def get_object(self, storage_key):
        return self.objects.get(storage_key)

    def list_team_members(self, now):
        names = {USER_A: "팀원A", USER_B: "팀원B", USER_OF["token-dm"]: "책임자"}
        return [{"user_id": user_id, "character_name": names[user_id]} for user_id in names
                if any(row.get("offices") == THREE_F for row in self.authz_rows.get(user_id, []))]

    def character_names(self, user_ids):
        names = {USER_OF["token-owner"]: "용이", USER_A: "팀원A", USER_B: "팀원B"}
        return {user_id: names.get(user_id, "") for user_id in user_ids}

    def write_audit(self, row):
        self.audits.append(row)


@pytest.fixture
def authz_repository():
    return PolicyAuthzRepository()


@pytest.fixture
def repository(authz_repository):
    return MemoryMaterialRepository(authz_repository.rows)


@pytest.fixture
def client(monkeypatch, repository, authz_repository):
    monkeypatch.setattr(module, "interactor", lambda: MaterialInteractor(repository, AuthzInteractor(authz_repository)))
    app = FastAPI()
    app.include_router(module.router)
    with TestClient(app) as test_client:
        yield test_client


def headers(token: str | None, origin: str = ORIGIN, **extra) -> dict:
    result = {"origin": origin, **extra}
    if token:
        result["cookie"] = f"hq_session={token}"
    return result


def png(width: int = 2, height: int = 2) -> bytes:
    return b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\rIHDR" + width.to_bytes(4, "big") + height.to_bytes(4, "big") + b"\x08\x02\x00\x00\x00" + b"\x00" * 8


def docx(extra: dict | None = None, rels: str = "") -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        archive.writestr("word/document.xml", "<w:document/>")
        archive.writestr("word/_rels/document.xml.rels", f"<Relationships>{rels}</Relationships>")
        for name, body in (extra or {}).items():
            archive.writestr(name, body)
    return buffer.getvalue()


def create(client, token=OWNER, **body) -> dict:
    response = client.post(BASE, json={"title": "기획서", "description": "1차 기획", "work_area": "3층 개편",
                                       "guidance": "금요일까지 의견 주세요", **body}, headers=headers(token))
    assert response.status_code == 201, response.text
    return response.json()


def upload(client, material_id: str, name: str, content: bytes, token=OWNER, content_type="application/octet-stream"):
    return client.put(f"{BASE}/{material_id}/file", params={"filename": name}, content=content,
                      headers=headers(token, **{"content-type": content_type}))


def share(client, material_id: str, visibility: str, shared_with: list[str] | None = None, token=OWNER):
    body = {"visibility": visibility} if shared_with is None else {"visibility": visibility, "shared_with": shared_with}
    return client.patch(f"{BASE}/{material_id}", json=body, headers=headers(token))


def actions(repository, result: str) -> list[str]:
    return [row["action"] for row in repository.audits if row["result"] == result]


# ---------------------------------------------------------------- 권한: 누가 보고 누가 관리하는가
def test_owner_manages_and_member_only_reads(client):
    assert client.get(BASE, headers=headers(OWNER)).json() == {"can_manage": True, "items": []}
    assert client.get(BASE, headers=headers(MEMBER_A)).json() == {"can_manage": False, "items": []}


@pytest.mark.parametrize("token", ["token-admin", "token-plain"], ids=["global-admin", "no-3f-assignment"])
def test_people_outside_3f_are_refused(client, token):
    response = client.get(BASE, headers=headers(token))
    assert response.status_code == 403
    assert "3층 구성원" in response.json()["detail"]


def test_without_login_is_401(client):
    assert client.get(BASE, headers=headers(None)).status_code == 401
    assert client.get(BASE, headers=headers("token-forged")).status_code == 401


def test_member_management_requests_are_refused_and_audited(client, repository):
    material = create(client)
    material_id = material["material_id"]
    attempts = [
        client.post(BASE, json={"title": "몰래"}, headers=headers(MEMBER_A)),
        client.patch(f"{BASE}/{material_id}", json={"visibility": "team"}, headers=headers(MEMBER_A)),
        upload(client, material_id, "a.png", png(), token=MEMBER_A),
        client.get(f"{BASE}/recipients", headers=headers(MEMBER_A)),
    ]
    assert [response.status_code for response in attempts] == [403, 403, 403, 403]
    assert all(response.json()["detail"] == "자료 올리기와 공유 설정은 오너만 할 수 있습니다." for response in attempts)
    assert actions(repository, "denied") == ["material.create", "material.update", "material.upload", "material.recipients"]
    assert all(row["actor_id"] == USER_A for row in repository.audits if row["result"] == "denied")
    assert repository.rows[material_id]["visibility"] == "private" and not repository.objects


def test_forged_owner_fields_are_rejected(client):
    for body in ({"title": "x", "visibility": "team"}, {"title": "x", "uploaded_by": USER_A}, {"title": "x", "is_owner": True}):
        assert client.post(BASE, json=body, headers=headers(MEMBER_A)).status_code == 422
        assert client.post(BASE, json=body, headers=headers(OWNER)).status_code == 422


def test_cross_site_change_with_cookie_is_refused(client, repository):
    response = client.post(BASE, json={"title": "x"}, headers=headers(OWNER, origin="https://evil.example"))
    assert response.status_code == 403 and not repository.rows


# ---------------------------------------------------------------- 자료·맥락·공유
def test_material_starts_private_with_context(client, repository):
    material = create(client)
    assert material["visibility"] == "private" and material["file"] is None and not material["downloadable"]
    assert (material["title"], material["work_area"], material["guidance"]) == ("기획서", "3층 개편", "금요일까지 의견 주세요")
    assert material["uploaded_by_name"] == "용이"
    assert client.get(BASE, headers=headers(MEMBER_A)).json()["items"] == []
    assert actions(repository, "allowed") == ["material.create"]


def test_owner_uploads_shares_team_and_member_downloads(client, repository):
    material_id = create(client)["material_id"]
    uploaded = upload(client, material_id, "회의 메모.txt", "안녕하세요\n".encode())
    assert uploaded.status_code == 200, uploaded.text
    assert uploaded.json()["file"] == {"file_name": "회의 메모.txt", "extension": "txt", "size_bytes": 16, "malware_scan": "not_scanned"}
    assert client.get(BASE, headers=headers(MEMBER_A)).json()["items"] == []  # 올려도 공유되지 않는다

    assert share(client, material_id, "team").status_code == 200
    for token in (MEMBER_A, MEMBER_B, "token-dm"):
        items = client.get(BASE, headers=headers(token)).json()["items"]
        assert [item["guidance"] for item in items] == ["금요일까지 의견 주세요"] and items[0]["downloadable"]
    response = client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A))
    assert response.status_code == 200 and response.content == "안녕하세요\n".encode()
    assert response.headers["content-disposition"].startswith("attachment;")
    assert "UTF-8''%ED%9A%8C%EC%9D%98%20%EB%A9%94%EB%AA%A8.txt" in response.headers["content-disposition"]
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["content-security-policy"] == "sandbox"
    assert actions(repository, "allowed") == ["material.create", "material.upload", "material.share", "material.download"]
    audit = repository.audits[1]
    assert audit["detail"]["extension"] == "txt" and len(audit["detail"]["sha256"]) == 64 and "회의" not in str(audit)


def test_named_member_sharing_hides_from_others(client, repository):
    material_id = create(client)["material_id"]
    upload(client, material_id, "plan.png", png())
    assert share(client, material_id, "members", [USER_A]).status_code == 200

    owner_view = client.get(BASE, headers=headers(OWNER)).json()["items"][0]
    assert owner_view["shared_with"] == [{"user_id": USER_A, "character_name": "팀원A"}]
    member_view = client.get(BASE, headers=headers(MEMBER_A)).json()["items"]
    assert len(member_view) == 1 and member_view[0]["shared_with"] == []  # 누구에게 공유했는지는 오너만 본다
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A)).content == png()

    assert client.get(BASE, headers=headers(MEMBER_B)).json()["items"] == []
    response = client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_B))
    assert response.status_code == 404 and response.json()["detail"] == "자료를 찾을 수 없습니다."
    last = repository.audits[-1]
    assert (last["action"], last["result"], last["actor_id"]) == ("material.download", "denied", USER_B)


@pytest.mark.parametrize("body", [
    {"visibility": "members", "shared_with": []},
    {"visibility": "members", "shared_with": [USER_OF["token-plain"]]},  # 3층 구성원이 아님
    {"visibility": "members", "shared_with": [USER_OF["token-owner"]]},
    {"visibility": "team", "shared_with": [USER_A]},
])
def test_invalid_sharing_is_rejected(client, repository, body):
    material_id = create(client)["material_id"]
    response = client.patch(f"{BASE}/{material_id}", json=body, headers=headers(OWNER))
    assert response.status_code == 400
    assert repository.rows[material_id]["visibility"] == "private"


def test_private_and_withdrawn_materials_are_not_downloadable_by_members(client, repository):
    material_id = create(client)["material_id"]
    upload(client, material_id, "a.png", png())
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A)).status_code == 404
    share(client, material_id, "team")
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A)).status_code == 200
    assert share(client, material_id, "withdrawn").status_code == 200
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A)).status_code == 404
    assert client.get(BASE, headers=headers(MEMBER_A)).json()["items"] == []
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(OWNER)).status_code == 200  # 오너는 계속 받는다
    assert upload(client, material_id, "b.png", png()).status_code == 409


def test_removed_member_loses_access_immediately(client, authz_repository):
    material_id = create(client)["material_id"]
    upload(client, material_id, "a.png", png())
    share(client, material_id, "members", [USER_A])
    authz_repository.rows[USER_A] = []  # 오너가 3층 배정을 회수
    assert client.get(BASE, headers=headers(MEMBER_A)).status_code == 403
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(MEMBER_A)).status_code == 403


def test_owner_edits_context_and_recipients_lists_3f_members(client):
    material_id = create(client)["material_id"]
    response = client.patch(f"{BASE}/{material_id}", json={"guidance": "월요일 회의 전에 읽어 주세요"}, headers=headers(OWNER))
    assert response.json()["guidance"] == "월요일 회의 전에 읽어 주세요"
    assert client.patch(f"{BASE}/{material_id}", json={"title": ""}, headers=headers(OWNER)).status_code == 400
    names = [item["character_name"] for item in client.get(f"{BASE}/recipients", headers=headers(OWNER)).json()["items"]]
    assert names == ["팀원A", "팀원B", "책임자"]


def test_missing_stored_file_is_404(client, repository):
    material_id = create(client)["material_id"]
    upload(client, material_id, "a.png", png())
    repository.objects.clear()
    assert client.get(f"{BASE}/{material_id}/download", headers=headers(OWNER)).status_code == 404


# ---------------------------------------------------------------- 파일 형식 확인
@pytest.mark.parametrize(("name", "content"), [
    ("run.exe", b"MZ" + b"\x00" * 64),
    ("photo.png", b"MZ" + b"\x00" * 64),  # 확장자만 바꾼 실행 파일
    ("page.html", b"<html></html>"),
    ("img.svg", b"<svg/>"),
    ("archive.zip", b"PK\x03\x04"),
    ("noext", b"hello"),
    ("a.pdf.exe", b"%PDF-1.4"),
    ("big.png", png(9000, 10)),
    ("script.pdf", b"%PDF-1.7\n1 0 obj << /JS (app.alert(1)) >>\n%%EOF"),
    ("launch.pdf", b"%PDF-1.7\n<< /Launch /F (cmd.exe) >>\n%%EOF"),
    ("bin.txt", b"abc\x00def"),
    ("latin.csv", "가".encode("cp949")),
    ("macro.docx", docx({"word/vbaProject.bin": b"x"})),
    ("ole.docx", docx({"word/embeddings/oleObject1.bin": b"x"})),
    ("external.docx", docx(rels='<Relationship Id="r1" Type="http://x/relationships/attachedTemplate" Target="http://evil" TargetMode="External"/>')),
    ("sheet.xlsx", docx()),  # 확장자와 문서 종류가 다르다
    ("empty.txt", b""),
])
def test_disallowed_files_are_rejected_and_not_stored(client, repository, name, content):
    material_id = create(client)["material_id"]
    response = upload(client, material_id, name, content)
    assert response.status_code == 400, response.text
    assert not repository.objects and repository.rows[material_id].get("storage_key") is None


@pytest.mark.parametrize(("name", "content"), [
    ("plan.PNG", png()),
    ("note.md", "# 제목\r\n\t본문".encode("utf-8-sig")),
    ("data.csv", b"a,b\n1,2\n"),
    ("doc.pdf", b"%PDF-1.7\n<< /OpenAction 3 0 R /Type /Catalog >>\n%%EOF"),
    ("report.docx", docx(rels='<Relationship Id="r1" Type="http://x/relationships/hyperlink" Target="https://tidequus.com" TargetMode="External"/>')),
])
def test_allowed_files_are_accepted(client, name, content):
    material_id = create(client)["material_id"]
    response = upload(client, material_id, name, content)
    assert response.status_code == 200, response.text
    assert response.json()["file"]["malware_scan"] == "not_scanned"


def test_upload_size_and_content_type_limits(client, repository):
    material_id = create(client)["material_id"]
    assert upload(client, material_id, "a.txt", b"a" * (4 * 1024 * 1024 + 1)).status_code == 413
    assert upload(client, material_id, "a.png", png(), content_type="multipart/form-data").status_code == 415
    assert not repository.objects


def test_material_id_must_be_uuid(client):
    assert client.get(f"{BASE}/not-a-uuid/download", headers=headers(OWNER)).status_code == 422
    assert client.get(f"{BASE}/00000000-0000-4000-8000-000000000099/download", headers=headers(OWNER)).status_code == 404
