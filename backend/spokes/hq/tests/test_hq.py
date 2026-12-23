"""가상 본사 유스케이스 테스트. 메모리 가짜 저장소를 쓰며 실제 Supabase에 접속하지 않는다."""

import base64
import json
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from backend.shared.authz.domain.entities.authz_error import (
    AuthzAuthError,
    AuthzConflictError,
    AuthzForbiddenError,
    AuthzNotFoundError,
    AuthzStoreError,
    AuthzValidationError,
)
from backend.shared.authz.use_cases.ports.authz_repository_port import AuthzRepositoryPort
from backend.spokes.hq.use_cases.interactor.hq_interactor import HqInteractor, hash_token
from backend.spokes.hq.use_cases.ports.hq_repository_port import HqRepositoryPort

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)
UUIDS = {name: f"00000000-0000-0000-0000-{index:012d}" for index, name in enumerate(
    ["owner", "admin", "dm", "tl", "tm", "guest", "newbie", "stranger", "agent", "edu"], start=1
)}
OFFICES = {
    "welcome_lounge": {"id": "o-lounge", "floor_number": 1, "office_key": "welcome_lounge", "name": "웰컴 라운지", "office_type": "lounge", "capacity": 60, "guest_capacity": 30, "is_active": True, "sort_order": 0},
    "course_room": {"id": "o-course", "floor_number": 2, "office_key": "course_room", "name": "강의실", "office_type": "lecture_room", "capacity": 30, "guest_capacity": None, "is_active": True, "sort_order": 0},
    "dev_team": {"id": "o-dev", "floor_number": 3, "office_key": "dev_team", "name": "개발팀", "office_type": "department", "capacity": 20, "guest_capacity": None, "is_active": True, "sort_order": 0},
    "sales_team": {"id": "o-sales", "floor_number": 3, "office_key": "sales_team", "name": "영업팀", "office_type": "department", "capacity": 20, "guest_capacity": None, "is_active": True, "sort_order": 1},
    "old_team": {"id": "o-old", "floor_number": 3, "office_key": "old_team", "name": "옛 팀", "office_type": "department", "capacity": 10, "guest_capacity": None, "is_active": False, "sort_order": 2},
    "management_hall": {"id": "o-mgmt", "floor_number": 4, "office_key": "management_hall", "name": "경영 홀", "office_type": "management", "capacity": None, "guest_capacity": None, "is_active": True, "sort_order": 0},
    "owner_room": {"id": "o-owner", "floor_number": 5, "office_key": "owner_room", "name": "오너룸", "office_type": "owner_room", "capacity": None, "guest_capacity": None, "is_active": True, "sort_order": 0},
}


class FakeStore(AuthzRepositoryPort, HqRepositoryPort):
    """두 포트를 한 메모리 저장소로 구현한다."""

    def __init__(self):
        self.tokens = {f"token-{name}": {"user_id": uid, "email": f"{name}@example.com"} for name, uid in UUIDS.items()}
        self.profiles = {
            uid: {"user_id": uid, "display_name": name, "job_title": None, "public_bio": None, "status": "active"}
            for name, uid in UUIDS.items() if name not in ("newbie", "stranger", "agent")
        }
        self.agents = {UUIDS["agent"]: {"id": UUIDS["agent"], "agent_code": "data_bot", "display_name": "말끔", "status": "active"}}
        self.offices = {row["id"]: dict(row) for row in OFFICES.values()}
        self.assignments: list[dict] = []
        self.invitations: dict[str, dict] = {}
        self.characters: list[dict] = []
        self.audits: list[dict] = []
        self.presence: dict[str, dict] = {}
        self.seq = 0
        self.fail_commit = False
        self.grant("owner", "owner", "global")
        self.grant("admin", "administrator", "global")
        self.grant("dm", "department_manager", "office", office="dev_team")
        self.grant("tl", "team_leader", "office", office="dev_team")
        self.grant("tm", "team_member", "office", office="dev_team")
        self.grant("guest", "external_guest", "office", office="welcome_lounge")
        self.grant("edu", "education_member", "office", office="course_room")

    def next_id(self, prefix: str) -> str:
        self.seq += 1
        return f"{prefix}-{self.seq}"

    def grant(self, who: str, role: str, scope_type: str, *, office: str | None = None, floor: int | None = None, principal_type: str = "user", allowed_actions=None):
        self.assignments.append({
            "id": self.next_id("ra"), "principal_type": principal_type, "principal_id": UUIDS[who], "role_key": role,
            "scope_type": scope_type, "scope_floor": floor, "scope_office_id": OFFICES[office]["id"] if office else None,
            "allowed_actions": allowed_actions, "starts_at": None, "expires_at": None, "revoked_at": None,
        })

    def _with_office(self, row: dict) -> dict:
        office = self.offices.get(row.get("scope_office_id") or "")
        return {**row, "offices": {"floor_number": office["floor_number"], "office_type": office["office_type"]} if office else None}

    # AuthzRepositoryPort
    def verify_token(self, access_token):
        if access_token not in self.tokens:
            raise AuthzAuthError("로그인이 필요합니다.")
        return self.tokens[access_token]

    def get_user_status(self, user_id):
        profile = self.profiles.get(user_id)
        return profile["status"] if profile else None

    def list_assignments(self, principal_type, principal_id):
        return [self._with_office(r) for r in self.assignments
                if r["principal_type"] == principal_type and r["principal_id"] == principal_id and not r["revoked_at"]]

    def write_audit(self, row):
        self.audits.append(row)

    # HqRepositoryPort: 조회
    def list_offices(self, floor_number):
        return [o for o in self.offices.values() if o["floor_number"] == floor_number]

    def get_office_by_key(self, office_key):
        return next((o for o in self.offices.values() if o["office_key"] == office_key), None)

    def get_offices_by_ids(self, office_ids):
        return [self.offices[i] for i in office_ids if i in self.offices]

    def list_office_assignments(self, office_ids):
        return [self._with_office(r) for r in self.assignments if r["scope_office_id"] in office_ids and not r["revoked_at"]]

    def get_profiles(self, user_ids):
        return [self.profiles[u] for u in user_ids if u in self.profiles]

    def get_agents(self, agent_ids):
        return [self.agents[a] for a in agent_ids if a in self.agents]

    def list_active_characters(self, principal_ids):
        return [c for c in self.characters if c["principal_id"] in principal_ids and c["active"]]

    def get_role_assignment(self, assignment_id):
        row = next((r for r in self.assignments if r["id"] == assignment_id), None)
        return self._with_office(row) if row else None

    def get_invitation(self, invitation_id):
        return self.invitations.get(invitation_id)

    def get_invitation_by_token_hash(self, token_hash):
        return next((i for i in self.invitations.values() if i["token_hash"] == token_hash), None)

    def list_invitations(self):
        return list(self.invitations.values())

    def list_audit_logs(self, limit):
        return [{"id": i, "occurred_at": NOW.isoformat(), **a} for i, a in enumerate(self.audits)][:limit]

    # HqRepositoryPort: 변경. DB 함수처럼 "검사 → 변경 → 감사 로그"를 한 번에 하고,
    # fail_commit이면 아무것도 바꾸지 않고 실패한다 (트랜잭션 롤백 흉내).
    def _commit(self, audit, apply, resource_id=None):
        if self.fail_commit:
            raise AuthzStoreError("데이터 처리에 실패했습니다. (HTTP 500)")
        result = apply()
        if audit is not None:
            filled = audit.get("resource_id") or (resource_id(result) if resource_id else None)
            self.audits.append({**audit, "resource_id": filled})
        return result

    def create_office(self, row, audit):
        def apply():
            office = {"id": self.next_id("o"), "is_active": True, **{k: v for k, v in row.items() if k != "created_by"}}
            self.offices[office["id"]] = office
            return office
        return self._commit(audit, apply)

    def update_office(self, office_id, fields, audit):
        def apply():
            self.offices[office_id].update(fields)
            return self.offices[office_id]
        return self._commit(audit, apply)

    def create_invitation(self, row, audit):
        def apply():
            created = {"id": self.next_id("inv"), "use_count": 0, "created_at": NOW.isoformat(), "approved_by": None, **row}
            self.invitations[created["id"]] = created
            return created
        return self._commit(audit, apply, lambda r: r["id"])

    def _invitation_transition(self, invitation_id, allowed, fields, audit):
        def apply():
            row = self.invitations.get(invitation_id)
            if not row or row["status"] not in allowed:
                raise AuthzConflictError("상태가 바뀌었습니다.")
            row.update(fields)
            return row
        return self._commit(audit, apply)

    def approve_invitation(self, invitation_id, approved_by, audit):
        return self._invitation_transition(invitation_id, ("pending_approval",), {"status": "pending", "approved_by": approved_by}, audit)

    def revoke_invitation(self, invitation_id, revoked_by, audit):
        return self._invitation_transition(invitation_id, ("pending", "pending_approval"), {"status": "revoked", "revoked_by": revoked_by}, audit)

    def accept_invitation(self, invitation_id, expected_use_count, user_id, display_name, audit):
        def apply():
            inv = self.invitations.get(invitation_id)
            if not inv or inv["status"] != "pending" or inv["use_count"] != expected_use_count:
                raise AuthzConflictError("초대가 이미 사용되었습니다.")
            inv["use_count"] += 1
            if inv["use_count"] >= inv["max_uses"]:
                inv["status"] = "accepted"
            if display_name is not None and user_id not in self.profiles:
                self.profiles[user_id] = {"user_id": user_id, "display_name": display_name, "job_title": None, "public_bio": None, "status": "active"}
            assignment = {
                "id": self.next_id("ra"), "principal_type": "user", "principal_id": user_id, "role_key": inv["role_key"],
                "scope_type": inv["scope_type"], "scope_floor": inv.get("scope_floor"), "scope_office_id": inv.get("scope_office_id"),
                "allowed_actions": None, "starts_at": inv.get("access_starts_at"), "expires_at": inv.get("access_expires_at"), "revoked_at": None,
            }
            self.assignments.append(assignment)
            return {"invitation": inv, "assignment": assignment}
        return self._commit(audit, apply)

    def grant_role(self, row, audit):
        def apply():
            if row["role_key"] == "owner":
                raise AuthzForbiddenError("오너 배정은 API로 만들거나 바꿀 수 없습니다.")
            created = {"id": self.next_id("ra"), "revoked_at": None, "allowed_actions": None, **row}
            self.assignments.append(created)
            return self._with_office(created)
        return self._commit(audit, apply, lambda r: r["id"])

    def revoke_role(self, assignment_id, revoked_by, audit):
        def apply():
            row = next((r for r in self.assignments if r["id"] == assignment_id and not r["revoked_at"]), None)
            if not row:
                raise AuthzConflictError("이미 회수된 권한입니다.")
            row["revoked_at"] = NOW.isoformat()
            return row
        return self._commit(audit, apply)

    def set_character_name(self, user_id, character_name, audit):
        def apply():
            taken = any(
                uid != user_id and (p.get("character_name") or "").casefold() == character_name.casefold()
                for uid, p in self.profiles.items()
            )
            if taken:
                raise AuthzConflictError("이미 다른 회원이 쓰는 이름입니다.")
            self.profiles[user_id]["character_name"] = character_name
            return {"character_name": character_name}
        return self._commit(audit, apply)

    def set_job_title(self, user_id, job_title, audit):
        def apply():
            if user_id not in self.profiles:
                raise AuthzConflictError("프로필이 없습니다.")
            self.profiles[user_id]["job_title"] = job_title
            return {"job_title": job_title}
        return self._commit(audit, apply)

    def upsert_presence(self, user_id, floor_number, x, y, updated_at):
        if self.fail_commit:
            raise AuthzStoreError("데이터 처리에 실패했습니다. (HTTP 500)")
        row = self.presence.setdefault(user_id, {"user_id": user_id, "presence_id": f"p-{user_id[-4:]}"})
        row.update({"floor_number": floor_number, "x": x, "y": y, "updated_at": updated_at})

    def list_presence(self, floor_number, since):
        return [dict(r) for r in self.presence.values() if r["floor_number"] == floor_number and r["updated_at"] >= since]

    def list_owner_assignments(self, user_ids):
        return [self._with_office(r) for r in self.assignments
                if r["role_key"] == "owner" and r["principal_id"] in user_ids and not r["revoked_at"]]

    def list_active_profiles(self):
        return [p for p in self.profiles.values() if p["status"] == "active"]

    def replace_character(self, principal_type, principal_id, character, assigned_by, audit):
        def apply():
            for c in self.characters:
                if c["principal_id"] == principal_id:
                    c["active"] = False
            created = {"principal_type": principal_type, "principal_id": principal_id, "active": True, **character}
            self.characters.append(created)
            return created
        return self._commit(audit, apply)

    def mark_invitation_expired(self, invitation_id):
        if self.invitations[invitation_id]["status"] == "pending":
            self.invitations[invitation_id]["status"] = "expired"


@pytest.fixture
def store():
    return FakeStore()


@pytest.fixture
def hq(store):
    return HqInteractor(store, store, clock=lambda: NOW)


# ---------------------------------------------------------------- 인증·나
def test_invalid_token_is_401(hq):
    with pytest.raises(AuthzAuthError):
        hq.get_me("bad-token")
    with pytest.raises(AuthzAuthError):
        hq.get_me("")


def test_me_for_team_member(hq):
    me = hq.get_me("token-tm")
    assert me["accessible_floors"] == [1, 3]
    assert me["current_floor"] == 3
    assert [r["role_key"] for r in me["roles"]] == ["team_member"]
    assert me["roles"][0]["scope_office_key"] == "dev_team"
    assert "email" not in me


def test_unregistered_user_is_locked_out_of_every_floor(hq):
    """신규 가입자(프로필·배정 없음)는 내 정보만 볼 수 있고, 1F를 포함한 모든 층과 변경 기능이 막힌다."""
    me = hq.get_me("token-stranger")
    assert me == {**me, "has_profile": False, "status": "none", "roles": [], "accessible_floors": [], "current_floor": None,
                  "can_access_admin": False}
    floors = {f["floor_number"]: f["is_locked"] for f in hq.list_floors("token-stranger")["items"]}
    assert floors == {1: True, 2: True, 3: True, 4: True, 5: True}
    for floor_number in (1, 3):
        with pytest.raises(AuthzNotFoundError):
            hq.list_offices("token-stranger", floor_number)
    with pytest.raises(AuthzNotFoundError):
        hq.get_office("token-stranger", "welcome_lounge")
    with pytest.raises(AuthzForbiddenError):
        hq.update_my_character("token-stranger", "dragon", LAYERS)
    with pytest.raises(AuthzForbiddenError):
        hq.list_invitations("token-stranger")


def test_suspended_user_is_blocked_immediately(hq, store):
    store.profiles[UUIDS["tm"]]["status"] = "suspended"
    with pytest.raises(AuthzForbiddenError):
        hq.get_me("token-tm")


def test_floor_list_locks(hq):
    floors = {f["floor_number"]: f["is_locked"] for f in hq.list_floors("token-guest")["items"]}
    assert floors == {1: False, 2: True, 3: True, 4: True, 5: True}


# ---------------------------------------------------------------- 층·사무실 조회
def test_hidden_floor_returns_404(hq):
    with pytest.raises(AuthzNotFoundError):
        hq.list_offices("token-guest", 3)
    with pytest.raises(AuthzNotFoundError):
        hq.list_offices("token-admin", 5)
    with pytest.raises(AuthzNotFoundError):
        hq.get_office("token-tm", "owner_room")


def test_floor_offices_lock_other_teams_and_hide_members(hq):
    result = hq.list_offices("token-tm", 3)
    items = {item["office_key"]: item for item in result["items"]}
    assert result["can_manage"] is False
    assert "old_team" not in items  # 비활성 사무실은 관리자만 본다
    assert items["dev_team"]["is_locked"] is False
    assert items["dev_team"]["member_count"] == 3
    assert items["sales_team"]["is_locked"] is True
    assert items["sales_team"]["member_count"] is None and items["sales_team"]["member_preview"] == []


def test_admin_sees_inactive_offices(hq):
    keys = {item["office_key"] for item in hq.list_offices("token-admin", 3)["items"]}
    assert "old_team" in keys


def test_office_detail_permissions(hq):
    detail = hq.get_office("token-tl", "dev_team")
    # 이름을 짓지 않은 회원은 "회원 N"으로만 보이고, 실명(display_name)·이메일은 내려가지 않는다
    assert sorted(m["character_name"] for m in detail["members"]) == ["회원 1", "회원 2", "회원 3"]
    assert all("email" not in m and "display_name" not in m for m in detail["members"])
    assert [m["is_me"] for m in detail["members"]].count(True) == 1
    with pytest.raises(AuthzForbiddenError):
        hq.get_office("token-tm", "sales_team")


def test_revoked_assignment_takes_effect_on_next_request(hq, store):
    hq.get_office("token-tm", "dev_team")
    for row in store.assignments:
        if row["principal_id"] == UUIDS["tm"]:
            row["revoked_at"] = NOW.isoformat()
    with pytest.raises(AuthzNotFoundError):  # 3층 자체가 닫혀 존재도 숨긴다
        hq.get_office("token-tm", "dev_team")


# ---------------------------------------------------------------- 사무실 관리
def test_admin_creates_and_updates_office(hq, store):
    created = hq.create_office("token-admin", {"floor_number": 3, "office_key": "design_team", "name": "디자인팀", "office_type": "department", "capacity": 10, "guest_capacity": None, "sort_order": 3})
    assert created["office_key"] == "design_team"
    updated = hq.update_office("token-admin", "design_team", {"name": "브랜드팀", "capacity": None, "guest_capacity": None, "is_active": False, "sort_order": None})
    assert updated["name"] == "브랜드팀" and updated["is_active"] is False
    assert [a["action"] for a in store.audits if a["result"] == "allowed"] == ["office.create", "office.update"]


def test_office_management_rules(hq, store):
    base = {"office_key": "x_room", "name": "X", "capacity": None, "guest_capacity": None, "sort_order": 0}
    with pytest.raises(AuthzForbiddenError):
        hq.create_office("token-dm", {**base, "floor_number": 3, "office_type": "department"})
    with pytest.raises(AuthzForbiddenError):
        hq.create_office("token-admin", {**base, "floor_number": 5, "office_type": "owner_room"})
    with pytest.raises(AuthzValidationError):
        hq.create_office("token-admin", {**base, "floor_number": 3, "office_type": "lounge"})
    with pytest.raises(AuthzConflictError):
        hq.create_office("token-admin", {**base, "office_key": "dev_team", "floor_number": 3, "office_type": "department"})
    with pytest.raises(AuthzValidationError):
        hq.update_office("token-admin", "welcome_lounge", {"name": None, "capacity": 10, "guest_capacity": None, "is_active": None, "sort_order": None})
    with pytest.raises(AuthzNotFoundError):
        hq.update_office("token-guest", "dev_team", {"name": "해킹", "capacity": None, "guest_capacity": None, "is_active": None, "sort_order": None})
    assert any(a["action"] == "office.create" and a["result"] == "denied" for a in store.audits)


# ---------------------------------------------------------------- 초대
def invite(hq, token, **overrides):
    request = {"email": None, "role_key": "team_member", "scope_type": "office", "scope_floor": None, "scope_office_key": "dev_team",
               "access_starts_at": None, "access_expires_at": None, "link_valid_hours": 72, "max_uses": 1, **overrides}
    return hq.create_invitation(token, request)


def test_invitation_flow_stores_only_hash(hq, store):
    created = invite(hq, "token-dm", email="Newbie@Example.com")
    assert created["status"] == "pending"
    row = store.invitations[created["invitation_id"]]
    assert row["token_hash"] == hash_token(created["invite_token"]) and created["invite_token"] not in str(row)
    assert row["email"] == "newbie@example.com"
    result = hq.accept_invitation("token-newbie", created["invite_token"], "새 팀원")
    assert result["scope_office_key"] == "dev_team"
    assert store.profiles[UUIDS["newbie"]]["display_name"] == "새 팀원"
    assert hq.get_me("token-newbie")["accessible_floors"] == [1, 3]
    assert row["status"] == "accepted"
    with pytest.raises(AuthzConflictError):
        hq.accept_invitation("token-newbie", created["invite_token"], "새 팀원")


def test_invitation_email_must_match(hq):
    created = invite(hq, "token-dm", email="someone@example.com")
    with pytest.raises(AuthzForbiddenError):
        hq.accept_invitation("token-newbie", created["invite_token"], "x")


def test_expired_link_and_unknown_token(hq, store):
    created = invite(hq, "token-dm")
    store.invitations[created["invitation_id"]]["link_expires_at"] = (NOW - timedelta(minutes=1)).isoformat()
    with pytest.raises(AuthzConflictError):
        hq.accept_invitation("token-newbie", created["invite_token"], "x")
    with pytest.raises(AuthzNotFoundError):
        hq.accept_invitation("token-newbie", "x" * 43, "x")


def test_team_leader_invite_needs_approval(hq, store):
    created = invite(hq, "token-tl")
    assert created["status"] == "pending_approval"
    with pytest.raises(AuthzConflictError):
        hq.accept_invitation("token-newbie", created["invite_token"], "x")
    with pytest.raises(AuthzForbiddenError):
        hq.approve_invitation("token-tl", created["invitation_id"])
    listing = hq.list_invitations("token-dm")["items"]
    assert listing[0]["can_approve"] is True
    hq.approve_invitation("token-dm", created["invitation_id"])
    hq.accept_invitation("token-newbie", created["invite_token"], "x")


def test_invitation_permission_denials(hq, store):
    with pytest.raises(AuthzForbiddenError):
        invite(hq, "token-tm")
    with pytest.raises(AuthzForbiddenError):
        invite(hq, "token-dm", scope_office_key="sales_team")
    with pytest.raises(AuthzForbiddenError):
        invite(hq, "token-dm", role_key="department_manager")
    assert sum(1 for a in store.audits if a["action"] == "invitation.create" and a["result"] == "denied") == 3
    assert store.invitations == {}


def test_revoked_invitation_cannot_be_used(hq):
    created = invite(hq, "token-dm")
    with pytest.raises(AuthzForbiddenError):
        hq.revoke_invitation("token-tm", created["invitation_id"])
    hq.revoke_invitation("token-dm", created["invitation_id"])
    with pytest.raises(AuthzConflictError):
        hq.accept_invitation("token-newbie", created["invite_token"], "x")


def test_multi_use_invitation_counts(hq, store):
    created = invite(hq, "token-admin", role_key="external_guest", scope_office_key="welcome_lounge", max_uses=2)
    hq.accept_invitation("token-newbie", created["invite_token"], "a")
    assert store.invitations[created["invitation_id"]]["status"] == "pending"
    hq.accept_invitation("token-stranger", created["invite_token"], "b")
    assert store.invitations[created["invitation_id"]]["status"] == "accepted"


# ---------------------------------------------------------------- 역할 배정
def assign(hq, token, **overrides):
    request = {"principal_type": "user", "principal_id": UUIDS["edu"], "role_key": "team_leader", "scope_type": "office",
               "scope_floor": None, "scope_office_key": "dev_team", "allowed_actions": None, "starts_at": None, "expires_at": None, **overrides}
    return hq.create_role_assignment(token, request)


def test_department_manager_delegates_and_revokes(hq):
    created = assign(hq, "token-dm")
    assert created["role_key"] == "team_leader"
    listing = hq.list_role_assignments("token-dm", "dev_team")["items"]
    assert any(item["assignment_id"] == created["assignment_id"] for item in listing)
    hq.revoke_role_assignment("token-dm", created["assignment_id"])
    with pytest.raises(AuthzNotFoundError):
        hq.revoke_role_assignment("token-dm", created["assignment_id"])


def test_role_assignment_denials(hq, store):
    with pytest.raises(AuthzForbiddenError):
        assign(hq, "token-tl", role_key="team_member")
    with pytest.raises(AuthzForbiddenError):
        assign(hq, "token-admin", role_key="administrator", scope_type="global", scope_office_key=None)
    with pytest.raises(AuthzForbiddenError):
        assign(hq, "token-dm", principal_id=UUIDS["dm"])
    with pytest.raises(AuthzValidationError):
        assign(hq, "token-owner", principal_type="agent", principal_id=UUIDS["agent"], role_key="team_member")
    with pytest.raises(AuthzForbiddenError):
        hq.list_role_assignments("token-tm", "dev_team")
    owner_assignment = next(r for r in store.assignments if r["role_key"] == "owner")
    with pytest.raises(AuthzForbiddenError):
        hq.revoke_role_assignment("token-admin", owner_assignment["id"])


def test_owner_grants_agent_owner_floor_access(hq):
    created = assign(hq, "token-owner", principal_type="agent", principal_id=UUIDS["agent"], role_key="ai_agent",
                     scope_type="floor", scope_floor=5, scope_office_key=None, allowed_actions=["enter", "view"])
    assert created["allowed_actions"] == ["enter", "view"]
    with pytest.raises(AuthzValidationError):
        assign(hq, "token-owner", principal_type="agent", principal_id=UUIDS["agent"], role_key="ai_agent",
               scope_type="floor", scope_floor=5, scope_office_key=None, allowed_actions=None)


# ---------------------------------------------------------------- 캐릭터
LAYERS = {"color_variant": "mint", "expression": "smile", "accessory": "glasses", "prop": "laptop"}


def test_member_sets_own_simplified_character(hq):
    character = hq.update_my_character("token-tm", "horse", LAYERS)
    assert character == {"line": "simplified", "base_key": "horse", "layers": LAYERS}
    assert hq.get_me("token-tm")["character"] == character
    with pytest.raises(AuthzValidationError):
        hq.update_my_character("token-tm", "yongi", LAYERS)
    with pytest.raises(AuthzValidationError):
        hq.update_my_character("token-tm", "horse", {**LAYERS, "prop": "sword"})


def test_official_characters_are_owner_only(hq):
    official = {"principal_type": "agent", "principal_id": UUIDS["agent"], "line": "official", "base_key": "mari", "layers": None}
    with pytest.raises(AuthzForbiddenError):
        hq.assign_character("token-admin", official)
    assert hq.assign_character("token-owner", official)["base_key"] == "mari"
    with pytest.raises(AuthzValidationError):
        hq.assign_character("token-owner", {**official, "principal_type": "user", "principal_id": UUIDS["tm"]})
    with pytest.raises(AuthzValidationError):
        hq.assign_character("token-owner", {**official, "base_key": "horse"})


def test_owner_cannot_save_simplified_character_for_self(hq, store):
    """오너는 공식 캐릭터 용이를 쓴다: 회원용 저장(본인 저장·지정 API)은 둘 다 403이고 거부가 감사 로그에 남는다."""
    with pytest.raises(AuthzForbiddenError):
        hq.update_my_character("token-owner", "dragon", LAYERS)
    simplified_self = {"principal_type": "user", "principal_id": UUIDS["owner"], "line": "simplified", "base_key": "dragon", "layers": LAYERS}
    with pytest.raises(AuthzForbiddenError):
        hq.assign_character("token-owner", simplified_self)
    assert store.characters == []
    denied = [a for a in store.audits if a["result"] == "denied" and a["detail"].get("reason") == "owner_uses_official"]
    assert [a["action"] for a in denied] == ["character.update_self", "character.assign"]
    # 오너가 다른 사람에게 회원용 캐릭터를 지정하는 것은 그대로 된다
    member = {**simplified_self, "principal_id": UUIDS["tm"], "base_key": "horse"}
    assert hq.assign_character("token-owner", member)["base_key"] == "horse"


def test_owner_assigns_yongi_to_self(hq):
    yongi = {"principal_type": "user", "principal_id": UUIDS["owner"], "line": "official", "base_key": "yongi", "layers": None}
    assert hq.assign_character("token-owner", yongi) == {"line": "official", "base_key": "yongi", "layers": {}}
    assert hq.get_me("token-owner")["character"]["base_key"] == "yongi"


def test_owner_simplified_save_is_403_over_http(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    client = TestClient(app)
    owner = {"Authorization": "Bearer token-owner"}
    body = {"base_key": "dragon", "layers": LAYERS}
    assert client.put("/hq/me/character", headers=owner, json=body).status_code == 403
    simplified_self = {"principal_type": "user", "principal_id": UUIDS["owner"], "line": "simplified", "base_key": "dragon", "layers": LAYERS}
    assert client.post("/hq/characters/assign", headers=owner, json=simplified_self).status_code == 403
    yongi = {**simplified_self, "line": "official", "base_key": "yongi", "layers": None}
    assert client.post("/hq/characters/assign", headers=owner, json=yongi).status_code == 200
    # 일반 회원은 지금처럼 자기 캐릭터를 저장한다
    assert client.put("/hq/me/character", headers={"Authorization": "Bearer token-edu"}, json=body).status_code == 200


def test_member_names_character(hq, store):
    assert hq.set_my_character_name("token-tm", " 바다별 ") == {"character_name": "바다별"}
    assert hq.get_me("token-tm")["character_name"] == "바다별"
    names = {m["character_name"] for m in hq.get_office("token-tl", "dev_team")["members"]}
    assert "바다별" in names and all("display_name" not in m for m in hq.get_office("token-tl", "dev_team")["members"])
    assert store.audits[-1]["action"] == "character.rename_self" and store.audits[-1]["result"] == "allowed"
    # 이름은 언제든 다시 바꿀 수 있다 (하루 제한 없음)
    assert hq.set_my_character_name("token-tm", "Star7")["character_name"] == "Star7"


@pytest.mark.parametrize("bad", ["가", "가나다라마바사아자차카타파", "바다 별", "별@바다", "관리자짱", "nara용이", "회원1", "Admin2", "a1234567", "시발롬", "x_y"])
def test_character_name_rules(hq, store, bad):
    with pytest.raises(AuthzValidationError):
        hq.set_my_character_name("token-tm", bad)
    assert "character_name" not in store.profiles[UUIDS["tm"]]


def test_character_name_must_be_unique(hq):
    hq.set_my_character_name("token-tm", "Blue")
    with pytest.raises(AuthzConflictError):
        hq.set_my_character_name("token-tl", "blue")


def test_owner_name_tag_is_fixed(hq, store):
    with pytest.raises(AuthzForbiddenError):
        hq.set_my_character_name("token-owner", "바다별")
    assert store.audits[-1]["result"] == "denied" and store.audits[-1]["detail"]["reason"] == "owner_name_fixed"


def test_character_name_over_http(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    client = TestClient(app)
    tm = {"Authorization": "Bearer token-tm"}
    assert client.put("/hq/me/character-name", headers=tm, json={"character_name": "바다별"}).json() == {"character_name": "바다별"}
    assert client.get("/hq/me", headers=tm).json()["character_name"] == "바다별"
    assert client.put("/hq/me/character-name", headers=tm, json={"character_name": "관리자"}).status_code == 400
    assert client.put("/hq/me/character-name", headers={"Authorization": "Bearer token-owner"}, json={"character_name": "바다별"}).status_code == 403


# ---------------------------------------------------------------- 접속자 위치 (presence)
def seen(store, who, floor, seconds_ago, x=500.0, y=700.0):
    """다른 회원이 seconds_ago초 전에 floor층에서 위치를 보낸 상태를 만든다."""
    uid = UUIDS[who]
    store.presence[uid] = {"user_id": uid, "presence_id": f"p-{who}", "floor_number": floor, "x": x, "y": y,
                           "updated_at": (NOW - timedelta(seconds=seconds_ago)).isoformat()}


def test_presence_denied_floor_is_404_and_not_saved(hq, store):
    with pytest.raises(AuthzNotFoundError):
        hq.update_presence("token-tm", 4, 100, 600)  # 팀원은 1·3층만
    with pytest.raises(AuthzNotFoundError):
        hq.update_presence("token-tm", 5, 100, 600)
    assert UUIDS["tm"] not in store.presence
    with pytest.raises(AuthzForbiddenError):
        hq.update_presence("token-stranger", 1, 100, 600)  # 구성원이 아니면 위치를 보낼 수 없다


def test_presence_returns_recent_people_on_same_floor_only(hq, store):
    seen(store, "tl", 3, 3)      # 3초 전, 같은 층 → 보인다
    seen(store, "dm", 3, 11)     # 11초 전 → 빠진다
    seen(store, "owner", 1, 1)   # 다른 층 → 빠진다
    audits_before = len(store.audits)
    result = hq.update_presence("token-tm", 3, 1200.5, 800)
    assert [item["presence_id"] for item in result["items"]] == ["p-tl"]
    assert store.presence[UUIDS["tm"]]["floor_number"] == 3 and store.presence[UUIDS["tm"]]["x"] == 1200.5
    assert len(store.audits) == audits_before  # 위치 갱신은 감사 로그에 남기지 않는다
    # 내 위치는 내 응답에 넣지 않고, 다른 사람에게는 보인다
    assert [i["presence_id"] for i in hq.update_presence("token-tl", 3, 10, 600)["items"]] == [f"p-{UUIDS['tm'][-4:]}"]


def test_presence_hides_real_name_email_and_user_id(hq, store):
    seen(store, "tl", 3, 2)
    seen(store, "owner", 3, 2)
    store.profiles[UUIDS["tl"]]["job_title"] = "디자인"
    items = {i["presence_id"]: i for i in hq.update_presence("token-tm", 3, 100, 600)["items"]}
    assert set(items) == {"p-tl", "p-owner"}
    for item in items.values():
        assert set(item) == {"presence_id", "character_name", "job_title", "character", "is_owner", "x", "y"}
        text = json.dumps(item, ensure_ascii=False)
        assert all(uid not in text for uid in UUIDS.values())
        assert "@example.com" not in text and "tl" != item["character_name"] and "owner" != item["character_name"]
    assert items["p-tl"] == {**items["p-tl"], "character_name": "회원", "job_title": "디자인", "is_owner": False}
    assert items["p-owner"]["is_owner"] is True and items["p-owner"]["character_name"] == "용이"
    hq.set_my_character_name("token-tl", "바다별")
    assert {i["presence_id"]: i for i in hq.update_presence("token-tm", 3, 100, 600)["items"]}["p-tl"]["character_name"] == "바다별"


def test_presence_over_http(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    client = TestClient(app)
    tm = {"Authorization": "Bearer token-tm"}
    assert client.post("/hq/floors/3/presence", headers=tm, json={"x": 3344, "y": 1200}).json() == {"items": []}
    assert client.post("/hq/floors/4/presence", headers=tm, json={"x": 10, "y": 10}).status_code == 404
    assert client.post("/hq/floors/3/presence", headers=tm, json={"x": 3345, "y": 10}).status_code == 422
    assert client.post("/hq/floors/3/presence", headers=tm, json={"x": 10, "y": -1}).status_code == 422
    assert client.post("/hq/floors/6/presence", headers=tm, json={"x": 10, "y": 10}).status_code == 422
    assert client.post("/hq/floors/3/presence", json={"x": 10, "y": 10}).status_code == 401


# ---------------------------------------------------------------- 담당 역할 (profiles.job_title)
def test_member_sets_own_job_title(hq, store):
    assert hq.set_my_job_title("token-tm", "  백엔드   개발 ") == {"job_title": "백엔드 개발"}
    assert hq.get_me("token-tm")["job_title"] == "백엔드 개발"
    assert store.audits[-1]["action"] == "profile.job_title_self" and store.audits[-1]["result"] == "allowed"
    assert hq.set_my_job_title("token-tm", "") == {"job_title": None}


def test_member_cannot_change_others_job_title(hq, store):
    with pytest.raises(AuthzForbiddenError):
        hq.set_member_job_title("token-tl", UUIDS["tm"], "디자이너")
    assert store.profiles[UUIDS["tm"]]["job_title"] is None
    assert store.audits[-1]["result"] == "denied" and store.audits[-1]["resource_id"] == UUIDS["tm"]
    # 관리자 배정(administrator)도 오너가 아니므로 남의 역할은 못 바꾼다
    with pytest.raises(AuthzForbiddenError):
        hq.set_member_job_title("token-admin", UUIDS["tm"], "디자이너")
    with pytest.raises(AuthzForbiddenError):
        hq.list_members("token-admin")


def test_owner_changes_member_job_title(hq, store):
    assert hq.set_member_job_title("token-owner", UUIDS["tm"], "디자이너") == {"job_title": "디자이너"}
    assert store.profiles[UUIDS["tm"]]["job_title"] == "디자이너"
    assert store.audits[-1]["action"] == "profile.job_title" and store.audits[-1]["actor_id"] == UUIDS["owner"]
    members = {m["user_id"]: m for m in hq.list_members("token-owner")["items"]}
    assert members[UUIDS["tm"]]["job_title"] == "디자이너"
    assert all("display_name" not in m and "email" not in m for m in members.values())
    with pytest.raises(AuthzNotFoundError):
        hq.set_member_job_title("token-owner", UUIDS["stranger"], "디자이너")


@pytest.mark.parametrize("bad", ["오너", "총괄 관리자", "대표이사", "운 영 자", "Admin팀", "OWNER", "x", "가" * 13, "개발!", "dev_ops"])
def test_job_title_rules(hq, store, bad):
    with pytest.raises(AuthzValidationError):
        hq.set_my_job_title("token-tm", bad)
    assert store.profiles[UUIDS["tm"]]["job_title"] is None


def test_job_title_does_not_change_floor_access(hq, store):
    before = hq.get_me("token-tm")
    hq.set_my_job_title("token-tm", "팀장 대행")
    hq.set_member_job_title("token-owner", UUIDS["tm"], "부서장 역할")
    after = hq.get_me("token-tm")
    assert after["accessible_floors"] == before["accessible_floors"] == [1, 3]
    assert after["roles"] == before["roles"]
    assert after["can_access_admin"] is False
    assert {f["floor_number"] for f in hq.list_floors("token-tm")["items"] if not f["is_locked"]} == {1, 3}
    with pytest.raises(AuthzNotFoundError):
        hq.list_offices("token-tm", 4)


def test_job_title_over_http(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    client = TestClient(app)
    tm = {"Authorization": "Bearer token-tm"}
    owner = {"Authorization": "Bearer token-owner"}
    assert client.put("/hq/me/job-title", headers=tm, json={"job_title": "기획"}).json() == {"job_title": "기획"}
    assert client.get("/hq/me", headers=tm).json()["job_title"] == "기획"
    assert client.put("/hq/me/job-title", headers=tm, json={"job_title": "관리자"}).status_code == 400
    assert client.put(f"/hq/members/{UUIDS['tl']}/job-title", headers=tm, json={"job_title": "기획"}).status_code == 403
    assert client.put(f"/hq/members/{UUIDS['tm']}/job-title", headers=owner, json={"job_title": "QA"}).json() == {"job_title": "QA"}
    assert client.get("/hq/members", headers=tm).status_code == 403
    assert client.get("/hq/members", headers=owner).status_code == 200


def test_audit_logs_owner_only(hq):
    with pytest.raises(AuthzForbiddenError):
        hq.list_audit_logs("token-admin", 10)
    assert hq.list_audit_logs("token-owner", 10) == {"items": []}


# ---------------------------------------------------------------- HTTP 계층
def test_router_maps_errors_and_validates(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    client = TestClient(app)
    assert client.get("/hq/me").status_code == 401
    assert client.get("/hq/me", headers={"Authorization": "Basic token-tm"}).status_code == 401
    auth = {"Authorization": "Bearer token-tm"}
    assert client.get("/hq/me", headers=auth).json()["accessible_floors"] == [1, 3]
    assert client.get("/hq/floors/3/offices", headers=auth).status_code == 200
    assert client.get("/hq/floors/4/offices", headers=auth).status_code == 404
    assert client.get("/hq/floors/9/offices", headers=auth).status_code == 404
    assert client.get("/hq/offices/sales_team", headers=auth).status_code == 403
    bad_character = {"base_key": "horse", "layers": {**LAYERS, "prop": "sword"}}
    assert client.put("/hq/me/character", headers=auth, json=bad_character).status_code == 422
    naive_time = {"role_key": "team_member", "scope_type": "office", "scope_office_key": "dev_team", "access_expires_at": "2027-01-01T00:00:00"}
    assert client.post("/hq/invitations", headers={"Authorization": "Bearer token-dm"}, json=naive_time).status_code == 422


# ---------------------------------------------------------------- 로그인 세션 쿠키
TRUSTED = {"Origin": "http://127.0.0.1:5173"}


def jwt_like(exp: int) -> str:
    body = base64.urlsafe_b64encode(json.dumps({"exp": exp}).encode()).decode().rstrip("=")
    return f"header.{body}.signature"


def test_session_cookie_login_and_logout(monkeypatch, store):
    from backend.main import app
    from backend.spokes.hq.adapter.inbound.api.v1.router import hq_router

    monkeypatch.setattr(hq_router, "interactor", lambda: HqInteractor(store, store, clock=lambda: NOW))
    token = jwt_like(int(NOW.timestamp()) + 1800)
    store.tokens[token] = store.tokens["token-tm"]
    client = TestClient(app, base_url="http://127.0.0.1:8080")

    # 출처가 없거나 다른 사이트면 세션을 만들지 않는다
    assert client.post("/hq/session", json={"access_token": token}).status_code == 403
    assert client.post("/hq/session", headers={"Origin": "https://evil.example"}, json={"access_token": token}).status_code == 403
    # 잘못된 토큰은 401이고 쿠키도 없다
    bad = client.post("/hq/session", headers=TRUSTED, json={"access_token": "x" * 30})
    assert bad.status_code == 401 and "hq_session" not in bad.cookies

    created = client.post("/hq/session", headers=TRUSTED, json={"access_token": token})
    assert created.status_code == 200 and created.json() == {"ok": True, "expires_in": 1800}
    cookie = created.headers["set-cookie"].lower()
    # 공통 세션: 가상 본사·관리자·메일 API가 함께 쓰도록 경로는 / 이다
    assert "httponly" in cookie and "samesite=lax" in cookie and "path=/;" in cookie and "max-age=1800" in cookie

    # 헤더 없이 쿠키만으로 조회된다
    assert client.get("/hq/me").json()["accessible_floors"] == [1, 3]
    # 쿠키로 인증하는 변경 요청은 신뢰하는 출처에서만 (CSRF 방어)
    body = {"base_key": "horse", "layers": LAYERS}
    assert client.put("/hq/me/character", json=body).status_code == 403
    assert client.put("/hq/me/character", headers={"Origin": "https://evil.example"}, json=body).status_code == 403
    assert client.put("/hq/me/character", headers=TRUSTED, json=body).status_code == 200

    me = client.get("/hq/me").json()
    assert me["can_access_admin"] is False  # 팀원: 로그인만으로는 관리자 화면 권한이 없다

    # 로그아웃하면 쿠키가 지워져 다시 401 (예전 /hq 경로 쿠키도 함께 지운다)
    logout = client.delete("/hq/session", headers=TRUSTED)
    assert logout.status_code == 200
    cleared = [value.lower() for value in logout.headers.get_list("set-cookie")]
    assert any("path=/;" in value and "max-age=0" in value for value in cleared)
    assert any("path=/hq" in value and "max-age=0" in value for value in cleared)
    assert client.get("/hq/me").status_code == 401


class FakeMailService:
    """메일 API가 어떤 토큰으로 MailService를 부르는지만 기록한다. 관리자 판정 규칙은 실제 MailService 것을 흉내 낸다."""

    calls: list[tuple[str, str]] = []

    def _check(self, access_token: str) -> None:
        from backend.spokes.admin.mail.use_cases.service.mail_service import MailAuthError, MailForbiddenError

        if not access_token:
            raise MailAuthError("관리자 로그인이 필요합니다.")
        if access_token != "token-owner":
            raise MailForbiddenError("관리자 계정만 메일을 관리할 수 있습니다.")

    def list_mails(self, access_token, page):
        self.calls.append(("list", access_token))
        self._check(access_token)
        return {"items": [], "page": page, "page_size": 10, "total_count": 0, "total_pages": 0}

    def send_mail(self, access_token, to_email, subject, body):
        self.calls.append(("send", access_token))
        self._check(access_token)
        return {"ok": True, "message_id": "m1"}


def test_mail_api_accepts_shared_session_cookie(monkeypatch):
    """메일 관리 API도 공통 세션 쿠키로 인증한다. 관리자 판정과 발송 출처 검사는 그대로다."""
    import backend.main as main_module
    from backend.spokes.admin.mail.adapter.inbound.api.v1.controller import mail_controller

    FakeMailService.calls = []
    monkeypatch.setattr(mail_controller, "MailService", FakeMailService)
    monkeypatch.setattr(main_module, "MailService", FakeMailService)
    client = TestClient(main_module.app, base_url="http://127.0.0.1:8080")
    mail = {"to_email": "someone@example.com", "subject": "제목", "body": "본문"}

    # 로그인 없음 → 401, 기존 Bearer 헤더 방식은 그대로 동작
    assert client.get("/mails").status_code == 401
    assert client.get("/mails", headers={"Authorization": "Bearer token-owner"}).status_code == 200

    # 관리자 세션 쿠키 → 조회 가능, 관리자가 아닌 세션 → 403
    client.cookies.set("hq_session", "token-owner")
    assert client.get("/mails").status_code == 200
    client.cookies.set("hq_session", "token-tm")
    assert client.get("/mails").status_code == 403

    # 쿠키로 보내는 발송 요청은 신뢰 출처에서만 (CSRF 방어), 서비스까지 가지도 않는다
    client.cookies.set("hq_session", "token-owner")
    before = len(FakeMailService.calls)
    assert client.post("/send-email", json=mail).status_code == 403
    assert client.post("/send-email", headers={"Origin": "https://evil.example"}, json=mail).status_code == 403
    assert len(FakeMailService.calls) == before
    assert client.post("/send-email", headers=TRUSTED, json=mail).status_code == 200
    assert FakeMailService.calls[-1] == ("send", "token-owner")


def test_session_rejects_expired_token(store):
    hq = HqInteractor(store, store, clock=lambda: NOW)
    expired = jwt_like(int(NOW.timestamp()) - 1)
    store.tokens[expired] = store.tokens["token-tm"]
    with pytest.raises(AuthzAuthError):
        hq.start_session(expired)
    long_lived = jwt_like(int(NOW.timestamp()) + 999_999)
    store.tokens[long_lived] = store.tokens["token-tm"]
    assert hq.start_session(long_lived)["expires_in"] == 86400  # 최대 하루


# ---------------------------------------------------------------- 감사 로그와 업무의 일관성
OFFICE_REQUEST = {"floor_number": 3, "office_key": "design_team", "name": "디자인팀", "office_type": "department",
                  "capacity": 10, "guest_capacity": None, "sort_order": 3}


@pytest.mark.parametrize(
    ("label", "action"),
    [
        ("사무실 생성", lambda hq: hq.create_office("token-admin", OFFICE_REQUEST)),
        ("사무실 수정", lambda hq: hq.update_office("token-admin", "dev_team", {"name": "바뀜", "capacity": None, "guest_capacity": None, "is_active": None, "sort_order": None})),
        ("초대 생성", lambda hq: invite(hq, "token-dm")),
        ("역할 부여", lambda hq: assign(hq, "token-dm")),
        ("내 캐릭터", lambda hq: hq.update_my_character("token-tm", "horse", LAYERS)),
    ],
)
def test_commit_failure_leaves_no_business_change_and_no_audit(hq, store, label, action):
    """DB 트랜잭션(업무+감사)이 실패하면 오류로 끝나고 업무 변경도 감사 로그도 남지 않는다."""
    before = (len(store.offices), store.offices["o-dev"]["name"], len(store.invitations), len(store.assignments), len(store.characters))
    store.fail_commit = True
    with pytest.raises(AuthzStoreError):
        action(hq)
    after = (len(store.offices), store.offices["o-dev"]["name"], len(store.invitations), len(store.assignments), len(store.characters))
    assert after == before, label
    assert [a for a in store.audits if a["result"] == "allowed"] == [], label


def test_accept_commit_failure_keeps_invitation_usable(hq, store):
    created = invite(hq, "token-dm")
    store.fail_commit = True
    with pytest.raises(AuthzStoreError):
        hq.accept_invitation("token-newbie", created["invite_token"], "새 팀원")
    row = store.invitations[created["invitation_id"]]
    assert row["use_count"] == 0 and row["status"] == "pending"
    assert UUIDS["newbie"] not in store.profiles
    store.fail_commit = False
    hq.accept_invitation("token-newbie", created["invite_token"], "새 팀원")
    assert row["status"] == "accepted"


def test_character_commit_failure_keeps_previous_character(hq, store):
    hq.update_my_character("token-tm", "horse", LAYERS)
    store.fail_commit = True
    with pytest.raises(AuthzStoreError):
        hq.update_my_character("token-tm", "dragon", LAYERS)
    assert hq.get_me("token-tm")["character"]["base_key"] == "horse"


def test_successful_change_has_exactly_one_audit(hq, store):
    created = hq.create_office("token-admin", OFFICE_REQUEST)
    allowed = [a for a in store.audits if a["result"] == "allowed"]
    assert len(allowed) == 1 and allowed[0]["resource_id"] == created["office_key"]
    invitation = invite(hq, "token-dm")
    assert store.audits[-1]["action"] == "invitation.create" and store.audits[-1]["resource_id"] == invitation["invitation_id"]


# ---------------------------------------------------------------- 7개 주체 간 접근 제한 (API 계층)
ROLE_TOKENS = {
    "일반 사용자(팀원)": "token-tm",
    "교육 참여자": "token-edu",
    "외부 방문자": "token-guest",
    "관리자": "token-admin",
    "부서장": "token-dm",
    "오너": "token-owner",
}
# 층별 사무실 목록 조회: True = 200, False = 404(존재 숨김)
FLOOR_ACCESS = {
    "일반 사용자(팀원)": {1: True, 2: False, 3: True, 4: False, 5: False},
    "교육 참여자": {1: True, 2: True, 3: False, 4: False, 5: False},
    "외부 방문자": {1: True, 2: False, 3: False, 4: False, 5: False},
    "관리자": {1: True, 2: True, 3: True, 4: True, 5: False},
    "부서장": {1: True, 2: False, 3: True, 4: True, 5: False},
    "오너": {1: True, 2: True, 3: True, 4: True, 5: True},
}
# 사무실 상세: 200 / 403(층은 보이나 사무실 권한 없음) / 404(층 자체가 숨김)
OFFICE_ACCESS = {
    "일반 사용자(팀원)": {"welcome_lounge": 200, "course_room": 404, "dev_team": 200, "sales_team": 403, "management_hall": 404, "owner_room": 404},
    "교육 참여자": {"welcome_lounge": 200, "course_room": 200, "dev_team": 404, "sales_team": 404, "management_hall": 404, "owner_room": 404},
    "외부 방문자": {"welcome_lounge": 200, "course_room": 404, "dev_team": 404, "sales_team": 404, "management_hall": 404, "owner_room": 404},
    "관리자": {"welcome_lounge": 200, "course_room": 200, "dev_team": 200, "sales_team": 200, "management_hall": 200, "owner_room": 404},
    "부서장": {"welcome_lounge": 200, "course_room": 404, "dev_team": 200, "sales_team": 403, "management_hall": 200, "owner_room": 404},
    "오너": {"welcome_lounge": 200, "course_room": 200, "dev_team": 200, "sales_team": 200, "management_hall": 200, "owner_room": 200},
}


def status_of(fn) -> int:
    try:
        fn()
        return 200
    except AuthzNotFoundError:
        return 404
    except AuthzForbiddenError:
        return 403


@pytest.mark.parametrize("role", list(ROLE_TOKENS))
def test_role_floor_and_office_matrix(hq, role):
    token = ROLE_TOKENS[role]
    floors = {n: status_of(lambda n=n: hq.list_offices(token, n)) == 200 for n in range(1, 6)}
    assert floors == FLOOR_ACCESS[role]
    offices = {key: status_of(lambda key=key: hq.get_office(token, key)) for key in OFFICE_ACCESS[role]}
    assert offices == OFFICE_ACCESS[role]


@pytest.mark.parametrize(
    ("role", "can_manage_3f", "can_invite_dev", "can_view_audit"),
    [
        ("일반 사용자(팀원)", False, False, False),
        ("교육 참여자", False, False, False),
        ("외부 방문자", False, False, False),
        ("관리자", True, True, False),
        ("부서장", False, True, False),
        ("오너", True, True, True),
    ],
)
def test_role_management_matrix(hq, role, can_manage_3f, can_invite_dev, can_view_audit):
    token = ROLE_TOKENS[role]
    request = {**OFFICE_REQUEST, "office_key": f"room_{list(ROLE_TOKENS).index(role)}"}
    assert (status_of(lambda: hq.create_office(token, request)) == 200) is can_manage_3f
    assert (status_of(lambda: invite(hq, token)) == 200) is can_invite_dev
    assert (status_of(lambda: hq.list_audit_logs(token, 10)) == 200) is can_view_audit


def test_ai_agent_is_separate_principal_without_human_login(hq, store):
    """AI 에이전트는 사람 로그인 토큰으로 행동할 수 없고, 사람의 권한을 물려받지 않는다."""
    store.grant("agent", "ai_agent", "office", office="sales_team", principal_type="agent", allowed_actions=["enter", "view"])
    store.tokens["token-agent"] = {"user_id": UUIDS["agent"], "email": None}  # 에이전트 UUID로 사람 로그인을 시도해도
    me = hq.get_me("token-agent")
    assert me["status"] == "none" and me["accessible_floors"] == []  # user 주체로는 배정이 없어 모든 층 잠김
    with pytest.raises(AuthzNotFoundError):  # 사람 주체로는 3F가 숨겨져 사무실 존재도 알 수 없다
        hq.get_office("token-agent", "sales_team")
    # 에이전트는 사무실 구성원 목록에 AI로 따로 표시된다
    members = hq.get_office("token-admin", "sales_team")["members"]
    assert [m["principal_type"] for m in members] == ["agent"]


def test_owner_role_cannot_be_granted_through_api(hq, store):
    with pytest.raises(AuthzForbiddenError):
        assign(hq, "token-owner", role_key="owner", scope_type="global", scope_office_key=None)
    assert sum(1 for r in store.assignments if r["role_key"] == "owner") == 1



class FakeTableService:
    """/admin·/auth 데이터 API의 서비스 대역. 권한 확인을 통과했을 때만 불린다."""

    calls: list[str] = []

    def __init__(self):
        pass

    def get_summary(self):
        FakeTableService.calls.append("summary")
        return {"row_count": 0, "column_count": 1, "columns": ["id"]}

    def get_rows(self, columns, limit):
        FakeTableService.calls.append("rows")
        return {"row_count": 0, "columns": columns, "rows": []}


@pytest.mark.parametrize(
    ("method", "path"),
    [("GET", "/admin"), ("POST", "/admin/rows"), ("GET", "/auth"), ("POST", "/auth/rows")],
)
def test_admin_and_auth_data_apis_are_owner_only(monkeypatch, store, method, path):
    """오너 전용 데이터 API: 토큰 없음·위조 401, 오너가 아니면 403, 오너만 서비스까지 간다."""
    import backend.main as main_module
    from backend.shared.auth.adapter.inbound.api.v1.controller import auth_controller
    from backend.shared.authz.adapter.inbound.api.v1.router import authz_router
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
    from backend.spokes.admin.mail.adapter.inbound.api.v1.controller import admin_controller

    monkeypatch.setattr(authz_router, "authz_interactor", lambda: AuthzInteractor(store))
    monkeypatch.setattr(admin_controller, "AdminService", FakeTableService)
    monkeypatch.setattr(auth_controller, "AuthService", FakeTableService)
    FakeTableService.calls = []
    client = TestClient(main_module.app, base_url="http://127.0.0.1:8080")
    body = {"columns": ["id"], "limit": 1} if method == "POST" else None

    def call(token=None, cookie=None):
        client.cookies.clear()
        headers = {**TRUSTED}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        if cookie:
            client.cookies.set("hq_session", cookie)
        return client.request(method, path, headers=headers, json=body).status_code

    assert call() == 401
    assert call(token="forged-token") == 401
    assert call(cookie="forged-token") == 401
    for name in ("admin", "dm", "tl", "tm", "edu", "guest", "newbie", "stranger"):
        assert call(token=f"token-{name}") == 403, name
    assert FakeTableService.calls == []  # 확인을 통과하지 못하면 서비스는 실행되지 않는다
    assert call(token="token-owner") == 200
    assert call(cookie="token-owner") == 200
    assert len(FakeTableService.calls) == 2


def test_suspended_or_revoked_owner_cannot_use_owner_apis(monkeypatch, store):
    import backend.main as main_module
    from backend.shared.authz.adapter.inbound.api.v1.router import authz_router
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

    monkeypatch.setattr(authz_router, "authz_interactor", lambda: AuthzInteractor(store))
    client = TestClient(main_module.app, base_url="http://127.0.0.1:8080")
    store.profiles[UUIDS["owner"]]["status"] = "suspended"
    assert client.get("/admin", headers={"Authorization": "Bearer token-owner"}).status_code == 403
