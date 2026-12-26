import base64
import hashlib
import json
import secrets
import threading
from collections.abc import Callable
from datetime import datetime, timedelta, timezone

from ...domain.constants.hq_constants import HqConstants as H
from ...domain.vos.character_name import CharacterName
from ...domain.vos.job_title import JobTitle
from ..ports.hq_repository_port import HqRepositoryPort

try:
    from shared.authz.adapter.outbound.mapper.authz_mapper import AuthzMapper, parse_timestamp
    from shared.authz.domain.constants.authz_constants import AuthzConstants as C
    from shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef, RoleAssignment
    from shared.authz.domain.entities.authz_error import (
        AuthzAuthError,
        AuthzConflictError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzValidationError,
    )
    from shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
    from shared.authz.use_cases.ports.authz_repository_port import AuthzRepositoryPort
except ImportError:
    from backend.shared.authz.adapter.outbound.mapper.authz_mapper import AuthzMapper, parse_timestamp
    from backend.shared.authz.domain.constants.authz_constants import AuthzConstants as C
    from backend.shared.authz.domain.entities.authz_entity import AuthzEntity, OfficeRef, RoleAssignment
    from backend.shared.authz.domain.entities.authz_error import (
        AuthzAuthError,
        AuthzConflictError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzValidationError,
    )
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
    from backend.shared.authz.use_cases.ports.authz_repository_port import AuthzRepositoryPort

NOT_FOUND = "요청한 공간을 찾을 수 없습니다."
INVALID_INVITATION = "유효하지 않은 초대입니다."
OWNER_NAME_FIXED = "오너의 이름표는 용이로 고정되어 있습니다."
OWNER_OFFICIAL_ONLY = "오너는 공식 캐릭터 용이를 씁니다. 본사 관리(/admin/hq)에서 용이를 지정해 주세요."
NICKNAME_OWNER_MANAGED = "닉네임은 오너가 지정합니다. 바꾸려면 오너에게 요청해 주세요."
TEAM_FLOOR_FULL = "3층 구성원 정원(오너 + 4명)이 찼습니다. 먼저 다른 구성원을 3층에서 내보내 주세요."
TEAM_FLOOR_DUPLICATE_OFFICE = "이미 3층 개인 사무실이 배정된 사람입니다. 한 사람에게 개인 사무실은 하나만 배정합니다."
TEAM_FLOOR_HUMANS_ONLY = "3층에는 오너가 승인한 사람 구성원만 배정할 수 있습니다."

# 3층 정원 확인과 배정 저장 사이를 이 프로세스 안에서 한 줄로 세운다.
# 서버 인스턴스가 여러 개면 막지 못한다 (DB 함수에서 잠그는 변경은 오너 승인 대기: 실행 보고서 참고)
TEAM_FLOOR_LOCK = threading.Lock()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def token_expires_at(access_token: str) -> int | None:
    """JWT 본문의 exp(만료 시각, 초). 서명 확인은 Supabase가 이미 했으므로 만료 시각만 읽는다."""
    parts = access_token.split(".")
    if len(parts) != 3:
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))
    except (ValueError, UnicodeDecodeError):
        return None
    exp = payload.get("exp") if isinstance(payload, dict) else None
    return exp if isinstance(exp, int) else None


def office_ref(row: dict) -> OfficeRef:
    return OfficeRef(id=str(row["id"]), floor_number=int(row["floor_number"]), office_type=row["office_type"], is_active=bool(row["is_active"]))


class HqInteractor:
    """가상 본사 유스케이스. 모든 메서드는 (1) 토큰 인증 (2) 권한 판정 (3) 저장소 호출 (4) 필드 선별 순서로 동작한다."""

    def __init__(
        self,
        repository: HqRepositoryPort,
        authz_repository: AuthzRepositoryPort,
        clock: Callable[[], datetime] = utc_now,
    ):
        self.repository = repository
        self.authz_repository = authz_repository
        self.authz = AuthzInteractor(authz_repository)
        self.mapper = AuthzMapper()
        self.clock = clock

    # ================================================================ 공통
    def _principal(self, access_token: str, *, require_profile: bool = True) -> AuthzEntity:
        principal = self.authz.authenticate(access_token)
        self.authz.require_active(principal)
        if require_profile and principal.status != "active":
            raise AuthzForbiddenError("가상 본사에 등록되지 않은 계정입니다. 초대를 먼저 수락해 주세요.")
        return principal

    @staticmethod
    def _audit_row(actor: AuthzEntity, action: str, result: str, *, resource_type: str | None = None,
                   resource_id: str | None = None, floor_number: int | None = None, detail: dict | None = None) -> dict:
        return {
            "actor_type": actor.principal_type,
            "actor_id": actor.principal_id,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "floor_number": floor_number,
            "result": result,
            "detail": detail or {},
        }

    def _deny(self, actor: AuthzEntity, action: str, **fields) -> None:
        """거부 기록. 업무 변경이 없으므로 단독으로 쓴다. 기록에 실패하면 503으로 끝난다 (거부 결과는 바뀌지 않음).
        허용된 변경의 감사 로그는 저장소 변경 메서드에 audit으로 넘겨 같은 트랜잭션에서 저장한다."""
        self.authz_repository.write_audit(self._audit_row(actor, action, "denied", **fields))

    def _office_or_404(self, office_key: str | None) -> dict:
        row = self.repository.get_office_by_key(office_key) if office_key else None
        if not row:
            raise AuthzNotFoundError(NOT_FOUND)
        return row

    def _team_floor_assignments(self, now: datetime) -> tuple[dict[str, dict], list[dict]]:
        """3층 사무실 전체(비활성 포함)와 그 사무실들에 지금 유효한 사람 배정. 비활성 사무실 배정도 3층 출입을 주므로 함께 센다."""
        offices = {str(o["id"]): o for o in self.repository.list_offices(C.TEAM_FLOOR)}
        rows = [
            r for r in self.repository.list_office_assignments(sorted(offices))
            if r["principal_type"] == "user" and self.mapper.to_assignment(r).is_active(now)
        ]
        return offices, rows

    def _check_team_floor_seat(self, principal_type: str, principal_id: str, office: OfficeRef | None, now: datetime) -> None:
        """3층 배정 전 확인: 사람만, 오너 제외 최대 4명, 개인(department) 사무실은 한 사람에 하나.
        TEAM_FLOOR_LOCK 안에서 부르고, 배정 저장까지 같은 잠금 안에서 끝낸다."""
        if office is None or office.floor_number != C.TEAM_FLOOR:
            return
        if principal_type != "user":
            raise AuthzForbiddenError(TEAM_FLOOR_HUMANS_ONLY)
        offices, rows = self._team_floor_assignments(now)
        mine = [r for r in rows if r["principal_id"] == principal_id]
        if office.office_type == "department" and any(offices.get(str(r["scope_office_id"]), {}).get("office_type") == "department" for r in mine):
            raise AuthzConflictError(TEAM_FLOOR_DUPLICATE_OFFICE)
        if mine:
            return  # 이미 3층 구성원이면 인원은 늘지 않는다
        people = sorted({r["principal_id"] for r in rows} | {principal_id})
        owners = {
            r["principal_id"] for r in self.repository.list_owner_assignments(people)
            if self.mapper.to_assignment(r).is_active(now)
        }
        if principal_id in owners:
            return
        members = {r["principal_id"] for r in rows} - owners
        if len(members) >= C.TEAM_MEMBER_LIMIT:
            raise AuthzConflictError(TEAM_FLOOR_FULL)

    def _members(self, office_ids: list[str], now: datetime, viewer_id: str | None = None) -> dict[str, list[dict]]:
        """사무실별 공개 구성원 정보 (유효한 배정만, 활성 프로필·에이전트만). is_me는 보는 사람 본인인지 (걷는 방에서 내 자리를 빼려고)."""
        rows = self.repository.list_office_assignments(office_ids)
        active = [row for row in rows if self.mapper.to_assignment(row).is_active(now)]
        user_ids = sorted({row["principal_id"] for row in active if row["principal_type"] == "user"})
        agent_ids = sorted({row["principal_id"] for row in active if row["principal_type"] == "agent"})
        profiles = {row["user_id"]: row for row in self.repository.get_profiles(user_ids) if row.get("status") == "active"}
        agents = {row["id"]: row for row in self.repository.get_agents(agent_ids) if row.get("status") == "active"}
        characters = {
            (row["principal_type"], row["principal_id"]): self._character(row)
            for row in self.repository.list_active_characters(user_ids + agent_ids)
        }
        # 오너 여부는 서버의 유효한 owner 배정으로만 정한다 (화면은 이 값으로 공식 용이·왕관을 보여 준다)
        owners = {r["principal_id"] for r in self.repository.list_owner_assignments(user_ids) if self.mapper.to_assignment(r).is_active(now)}
        result: dict[str, list[dict]] = {office_id: [] for office_id in office_ids}
        unnamed: dict[str, int] = {office_id: 0 for office_id in office_ids}
        seen: set[tuple[str, str, str]] = set()
        for row in active:
            key = (row["scope_office_id"], row["principal_type"], row["principal_id"])
            if key in seen:
                continue
            seen.add(key)
            if row["principal_type"] == "user" and row["principal_id"] in profiles:
                profile = profiles[row["principal_id"]]
                if not profile.get("character_name"):
                    unnamed[row["scope_office_id"]] += 1
                name = self._public_name(profile, unnamed[row["scope_office_id"]])
                member = {"principal_type": "user", "character_name": name, "job_title": profile.get("job_title")}
            elif row["principal_type"] == "agent" and row["principal_id"] in agents:
                member = {"principal_type": "agent", "character_name": agents[row["principal_id"]]["display_name"], "job_title": None}
            else:
                continue
            member["character"] = characters.get((row["principal_type"], row["principal_id"]))
            member["is_me"] = row["principal_type"] == "user" and row["principal_id"] == viewer_id
            member["is_owner"] = row["principal_type"] == "user" and row["principal_id"] in owners
            result[row["scope_office_id"]].append(member)
        return result

    @staticmethod
    def _public_name(profile: dict | None, number: int | None = None) -> str:
        """다른 사람에게 보여 줄 회원 이름: 캐릭터 이름, 없으면 "회원 N". 실명(display_name)·이메일은 쓰지 않는다."""
        if profile and profile.get("character_name"):
            return profile["character_name"]
        return f"회원 {number}" if number else "회원"

    @staticmethod
    def _character(row: dict | None) -> dict | None:
        if not row or not row.get("line"):
            return None
        return {"line": row["line"], "base_key": row["base_key"], "layers": dict(row.get("layers") or {})}

    def _office_item(self, row: dict, *, is_locked: bool, members: list[dict] | None) -> dict:
        return {
            "office_key": row["office_key"],
            "floor_number": row["floor_number"],
            "name": row["name"],
            "office_type": row["office_type"],
            "is_active": row["is_active"],
            "is_locked": is_locked,
            "capacity": row.get("capacity"),
            "guest_capacity": row.get("guest_capacity"),
            "member_count": None if members is None else len(members),
            "member_preview": [] if members is None else members[: H.MEMBER_PREVIEW_COUNT],
        }

    # ================================================================ 로그인 세션
    def start_session(self, access_token: str) -> dict:
        """토큰을 Supabase로 확인한 뒤 세션 쿠키 유지 시간(토큰 만료까지, 초)을 돌려준다."""
        principal = self.authz.authenticate(access_token)
        self.authz.require_active(principal)
        now = int(self.clock().timestamp())
        exp = token_expires_at(access_token)
        expires_in = (exp - now) if exp else H.SESSION_DEFAULT_SECONDS
        if expires_in <= 0:
            raise AuthzAuthError("로그인이 만료되었습니다. 다시 로그인해 주세요.")
        return {"ok": True, "expires_in": min(expires_in, H.SESSION_MAX_SECONDS)}

    # ================================================================ 나·층·사무실
    def get_me(self, access_token: str) -> dict:
        principal = self._principal(access_token, require_profile=False)
        now = self.clock()
        active = principal.active_assignments(now)
        office_ids = sorted({a.scope_office_id for a in active if a.scope_office_id})
        offices = {str(row["id"]): row for row in self.repository.get_offices_by_ids(office_ids)}
        profile = next(iter(self.repository.get_profiles([principal.principal_id])), None) if principal.status != "none" else None
        character = next(iter(self.repository.list_active_characters([principal.principal_id])), None)
        floors = sorted(self.authz.accessible_floors(principal, now))
        ranked = sorted(active, key=lambda a: C.ROLE_RANK.get(a.role_key, 0), reverse=True)
        current_floor = next((a.scope_office_floor for a in ranked if a.scope_office_floor in floors), floors[0] if floors else None)
        return {
            "principal_id": principal.principal_id,
            "has_profile": profile is not None,
            "status": principal.status,
            "display_name": profile["display_name"] if profile else None,
            "character_name": profile.get("character_name") if profile else None,
            "job_title": profile.get("job_title") if profile else None,
            "roles": [
                {
                    "assignment_id": a.id,
                    "role_key": a.role_key,
                    "scope_type": a.scope_type,
                    "scope_floor": a.scope_floor,
                    "scope_office_key": offices.get(a.scope_office_id or "", {}).get("office_key"),
                    "scope_office_name": offices.get(a.scope_office_id or "", {}).get("name"),
                    "expires_at": a.expires_at,
                }
                for a in ranked
            ],
            "accessible_floors": floors,
            "current_floor": current_floor,
            "can_access_admin": self.authz.can_access_admin(principal, now),
            "character": self._character(character),
        }

    def list_floors(self, access_token: str) -> dict:
        principal = self._principal(access_token, require_profile=False)
        floors = self.authz.accessible_floors(principal, self.clock())
        return {"items": [{**floor, "is_locked": floor["floor_number"] not in floors} for floor in H.FLOORS]}

    def list_offices(self, access_token: str, floor_number: int) -> dict:
        principal = self._principal(access_token, require_profile=False)
        now = self.clock()
        if not self.authz.can_enter_floor(principal, floor_number, now):
            raise AuthzNotFoundError(NOT_FOUND)  # 들어갈 수 없는 층은 존재도 알리지 않는다
        can_manage = self.authz.can_manage_floor(principal, floor_number, now)
        rows = [row for row in self.repository.list_offices(floor_number) if row["is_active"] or can_manage]
        viewable = {str(row["id"]) for row in rows if self.authz.can_act(principal, "view", office_ref(row), now)}
        members = self._members(sorted(viewable), now, principal.principal_id)
        items = [
            self._office_item(row, is_locked=str(row["id"]) not in viewable, members=members.get(str(row["id"])))
            for row in rows
        ]
        return {"floor_number": floor_number, "can_manage": can_manage, "items": items}

    def get_office(self, access_token: str, office_key: str) -> dict:
        principal = self._principal(access_token, require_profile=False)
        now = self.clock()
        row = self._office_or_404(office_key)
        ref = office_ref(row)
        if not self.authz.can_enter_floor(principal, ref.floor_number, now):
            raise AuthzNotFoundError(NOT_FOUND)
        if not self.authz.can_act(principal, "view", ref, now):
            raise AuthzForbiddenError("이 사무실에 들어갈 권한이 없습니다.")
        members = self._members([ref.id], now, principal.principal_id)[ref.id]
        return {"office": self._office_item(row, is_locked=False, members=members), "members": members}

    def create_office(self, access_token: str, request: dict) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        floor_number = request["floor_number"]
        if not self.authz.can_manage_floor(principal, floor_number, now):
            self._deny(principal, "office.create", resource_type="office", floor_number=floor_number)
            raise AuthzForbiddenError("이 층에 사무실을 만들 권한이 없습니다.")
        if request["office_type"] not in H.OFFICE_TYPES_BY_FLOOR[floor_number]:
            raise AuthzValidationError("이 층에 만들 수 없는 사무실 종류입니다.")
        guest, capacity = request.get("guest_capacity"), request.get("capacity")
        if guest is not None and capacity is not None and guest > capacity:
            raise AuthzValidationError("외부인 정원은 전체 정원보다 클 수 없습니다.")
        if self.repository.get_office_by_key(request["office_key"]):
            raise AuthzConflictError("이미 사용 중인 사무실 키입니다.")
        row = self.repository.create_office(
            {**request, "created_by": principal.principal_id},
            self._audit_row(principal, "office.create", "allowed", resource_type="office",
                            resource_id=request["office_key"], floor_number=floor_number),
        )
        return self._office_item(row, is_locked=False, members=[])

    def update_office(self, access_token: str, office_key: str, request: dict) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        row = self._office_or_404(office_key)
        ref = office_ref(row)
        if not self.authz.can_manage_floor(principal, ref.floor_number, now):
            if not self.authz.can_enter_floor(principal, ref.floor_number, now):
                raise AuthzNotFoundError(NOT_FOUND)
            self._deny(principal, "office.update", resource_type="office", resource_id=office_key, floor_number=ref.floor_number)
            raise AuthzForbiddenError("이 사무실을 고칠 권한이 없습니다.")
        fields = {key: value for key, value in request.items() if value is not None}
        if not fields:
            raise AuthzValidationError("바꿀 내용이 없습니다.")
        capacity = fields.get("capacity", row.get("capacity"))
        guest = fields.get("guest_capacity", row.get("guest_capacity"))
        if guest is not None and capacity is not None and guest > capacity:
            raise AuthzValidationError("외부인 정원은 전체 정원보다 클 수 없습니다.")
        updated = self.repository.update_office(
            ref.id,
            fields,
            self._audit_row(principal, "office.update", "allowed", resource_type="office", resource_id=office_key,
                            floor_number=ref.floor_number, detail={"fields": sorted(fields)}),
        )
        return self._office_item(updated, is_locked=False, members=None)

    # ================================================================ 초대
    def create_invitation(self, access_token: str, request: dict) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        office_row = self._office_or_404(request["scope_office_key"]) if request["scope_type"] == "office" else None
        office = office_ref(office_row) if office_row else None
        scope_floor = request.get("scope_floor") if request["scope_type"] == "floor" else None
        decision = self.authz.check_grant(
            principal,
            role_key=request["role_key"],
            scope_type=request["scope_type"],
            scope_floor=scope_floor,
            office=office,
            expires_at=request.get("access_expires_at"),
            mode="invite",
            now=now,
        )
        target_floor = office.floor_number if office else scope_floor
        if not decision.allowed:
            self._deny(principal, "invitation.create", resource_type="invitation", floor_number=target_floor,
                       detail={"role_key": request["role_key"], "reason": decision.reason})
            raise AuthzForbiddenError(decision.reason)
        token = secrets.token_urlsafe(32)
        link_expires_at = now + timedelta(hours=request["link_valid_hours"])
        status = "pending_approval" if decision.needs_approval else "pending"
        row = self.repository.create_invitation({
            "email": request["email"].lower() if request.get("email") else None,
            "token_hash": hash_token(token),
            "role_key": request["role_key"],
            "scope_type": request["scope_type"],
            "scope_floor": scope_floor,
            "scope_office_id": office.id if office else None,
            "access_starts_at": iso(request.get("access_starts_at") or now),
            "access_expires_at": iso(request.get("access_expires_at")),
            "link_expires_at": iso(link_expires_at),
            "max_uses": request["max_uses"],
            "status": status,
            "invited_by": principal.principal_id,
        }, self._audit_row(principal, "invitation.create", "allowed", resource_type="invitation",
                           floor_number=target_floor, detail={"role_key": request["role_key"], "status": status}))
        return {"invitation_id": str(row["id"]), "status": row["status"], "invite_token": token, "link_expires_at": link_expires_at}

    def _invitation_scope(self, row: dict) -> tuple[OfficeRef | None, int | None, str | None]:
        if row.get("scope_office_id"):
            offices = self.repository.get_offices_by_ids([row["scope_office_id"]])
            if not offices:
                raise AuthzNotFoundError(INVALID_INVITATION)
            ref = office_ref(offices[0])
            return ref, ref.floor_number, offices[0]["office_key"]
        return None, row.get("scope_floor"), None

    def list_invitations(self, access_token: str) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        is_owner = self.authz.is_owner(principal, now)
        rows = self.repository.list_invitations()
        office_rows = {str(o["id"]): o for o in self.repository.get_offices_by_ids(sorted({r["scope_office_id"] for r in rows if r.get("scope_office_id")}))}
        items = []
        for row in rows:
            office_row = office_rows.get(row.get("scope_office_id") or "")
            office = office_ref(office_row) if office_row else None
            floor = office.floor_number if office else row.get("scope_floor")
            can_manage = self.authz.can_approve_invitation(principal, row["role_key"], office, floor, now)
            if not (is_owner or row["invited_by"] == principal.principal_id or can_manage):
                continue
            items.append({
                "invitation_id": str(row["id"]),
                "email": row.get("email"),
                "role_key": row["role_key"],
                "scope_type": row["scope_type"],
                "scope_floor": row.get("scope_floor"),
                "scope_office_key": office_row["office_key"] if office_row else None,
                "status": row["status"],
                "max_uses": row["max_uses"],
                "use_count": row["use_count"],
                "link_expires_at": row["link_expires_at"],
                "access_expires_at": row.get("access_expires_at"),
                "created_at": row["created_at"],
                "can_approve": row["status"] == "pending_approval" and can_manage,
            })
        return {"items": items}

    def approve_invitation(self, access_token: str, invitation_id: str) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        row = self.repository.get_invitation(invitation_id)
        if not row:
            raise AuthzNotFoundError(INVALID_INVITATION)
        office, floor, _ = self._invitation_scope(row)
        if not self.authz.can_approve_invitation(principal, row["role_key"], office, floor, now):
            self._deny(principal, "invitation.approve", resource_type="invitation", resource_id=invitation_id, floor_number=floor)
            raise AuthzForbiddenError("이 초대를 승인할 권한이 없습니다.")
        if row["status"] != "pending_approval":
            raise AuthzConflictError("승인 대기 중인 초대가 아닙니다.")
        self.repository.approve_invitation(
            invitation_id,
            principal.principal_id,
            self._audit_row(principal, "invitation.approve", "allowed", resource_type="invitation", resource_id=invitation_id, floor_number=floor),
        )
        return {"ok": True}

    def revoke_invitation(self, access_token: str, invitation_id: str) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        row = self.repository.get_invitation(invitation_id)
        if not row:
            raise AuthzNotFoundError(INVALID_INVITATION)
        office, floor, _ = self._invitation_scope(row)
        allowed = row["invited_by"] == principal.principal_id or self.authz.can_approve_invitation(principal, row["role_key"], office, floor, now)
        if not allowed:
            self._deny(principal, "invitation.revoke", resource_type="invitation", resource_id=invitation_id, floor_number=floor)
            raise AuthzForbiddenError("이 초대를 취소할 권한이 없습니다.")
        if row["status"] not in ("pending", "pending_approval"):
            raise AuthzConflictError("이미 사용되었거나 종료된 초대입니다.")
        self.repository.revoke_invitation(
            invitation_id,
            principal.principal_id,
            self._audit_row(principal, "invitation.revoke", "allowed", resource_type="invitation", resource_id=invitation_id, floor_number=floor),
        )
        return {"ok": True}

    def accept_invitation(self, access_token: str, invite_token: str, display_name: str) -> dict:
        principal = self._principal(access_token, require_profile=False)
        now = self.clock()
        row = self.repository.get_invitation_by_token_hash(hash_token(invite_token))
        if not row:
            raise AuthzNotFoundError(INVALID_INVITATION)
        if row["status"] == "pending_approval":
            raise AuthzConflictError("아직 승인되지 않은 초대입니다.")
        if row["status"] != "pending":
            raise AuthzConflictError("이미 사용되었거나 취소된 초대입니다.")
        if parse_timestamp(row["link_expires_at"]) <= now:
            self.repository.mark_invitation_expired(str(row["id"]))
            raise AuthzConflictError("초대 링크가 만료되었습니다.")
        if row.get("email") and row["email"] != (principal.email or ""):
            self._deny(principal, "invitation.accept", resource_type="invitation", resource_id=str(row["id"]))
            raise AuthzForbiddenError("이 초대는 다른 이메일 계정용입니다.")
        office, floor, office_key = self._invitation_scope(row)
        if office is not None and not office.is_active:
            raise AuthzConflictError("초대된 사무실이 비활성화되었습니다.")
        if any(
            a.role_key == row["role_key"] and a.scope_office_id == (office.id if office else None) and a.scope_floor == row.get("scope_floor")
            for a in principal.active_assignments(now)
        ):
            raise AuthzConflictError("이미 같은 권한을 가지고 있습니다.")

        # 사용 횟수 차감·프로필·역할 배정·감사 로그를 한 트랜잭션으로 (동시 수락은 expected_use_count로 막는다)
        with TEAM_FLOOR_LOCK:
            self._check_team_floor_seat(principal.principal_type, principal.principal_id, office, now)
            self.repository.accept_invitation(
                str(row["id"]),
                int(row["use_count"]),
                principal.principal_id,
                display_name if principal.status == "none" else None,
                self._audit_row(principal, "invitation.accept", "allowed", resource_type="invitation", resource_id=str(row["id"]),
                                floor_number=floor, detail={"role_key": row["role_key"]}),
            )
        return {"role_key": row["role_key"], "scope_floor": row.get("scope_floor"), "scope_office_key": office_key}

    # ================================================================ 역할 배정
    def list_role_assignments(self, access_token: str, office_key: str) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        row = self._office_or_404(office_key)
        ref = office_ref(row)
        if not self.authz.can_enter_floor(principal, ref.floor_number, now):
            raise AuthzNotFoundError(NOT_FOUND)
        if not (self.authz.can_act(principal, "delegate", ref, now) or self.authz.can_manage_floor(principal, ref.floor_number, now)):
            raise AuthzForbiddenError("이 사무실의 권한 목록을 볼 수 없습니다.")
        rows = [r for r in self.repository.list_office_assignments([ref.id]) if self.mapper.to_assignment(r).is_active(now)]
        profiles = {p["user_id"]: p for p in self.repository.get_profiles(sorted({r["principal_id"] for r in rows if r["principal_type"] == "user"}))}
        agents = {a["id"]: a for a in self.repository.get_agents(sorted({r["principal_id"] for r in rows if r["principal_type"] == "agent"}))}
        items = []
        unnamed = 0
        for r in rows:
            if r["principal_type"] == "user":
                profile = profiles.get(r["principal_id"])
                if not (profile and profile.get("character_name")):
                    unnamed += 1
                name = self._public_name(profile, unnamed)
            else:
                agent = agents.get(r["principal_id"])
                name = agent["display_name"] if agent else None
            items.append({
                "assignment_id": str(r["id"]),
                "principal_type": r["principal_type"],
                "principal_id": r["principal_id"],
                "character_name": name,
                "role_key": r["role_key"],
                "scope_type": r["scope_type"],
                "scope_floor": r.get("scope_floor"),
                "scope_office_key": office_key,
                "allowed_actions": list(r.get("allowed_actions") or []),
                "starts_at": r.get("starts_at"),
                "expires_at": r.get("expires_at"),
            })
        return {"items": items}

    def create_role_assignment(self, access_token: str, request: dict) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        principal_type, principal_id, role_key = request["principal_type"], request["principal_id"], request["role_key"]
        if (role_key == "ai_agent") != (principal_type == "agent"):
            raise AuthzValidationError("AI 에이전트 역할은 AI 에이전트에게만 줄 수 있습니다.")
        actions = request.get("allowed_actions")
        if principal_type == "agent" and not actions:
            raise AuthzValidationError("AI 에이전트에는 허용 행동을 하나 이상 지정해야 합니다.")
        if principal_type == "user" and actions:
            raise AuthzValidationError("허용 행동 목록은 AI 에이전트에만 지정합니다.")
        office_row = self._office_or_404(request.get("scope_office_key")) if request["scope_type"] == "office" else None
        office = office_ref(office_row) if office_row else None
        scope_floor = request.get("scope_floor") if request["scope_type"] == "floor" else None
        starts_at = request.get("starts_at") or now
        expires_at = request.get("expires_at")
        if expires_at is not None and expires_at <= starts_at:
            raise AuthzValidationError("만료일은 시작일보다 뒤여야 합니다.")
        decision = self.authz.check_grant(
            principal,
            role_key=role_key,
            scope_type=request["scope_type"],
            scope_floor=scope_floor,
            office=office,
            expires_at=expires_at,
            mode="delegate",
            now=now,
            target_principal_id=principal_id,
        )
        target_floor = office.floor_number if office else scope_floor
        if not decision.allowed or decision.needs_approval:
            self._deny(principal, "role.grant", resource_type="role_assignment", floor_number=target_floor,
                       detail={"role_key": role_key, "principal_type": principal_type, "principal_id": principal_id, "reason": decision.reason})
            raise AuthzForbiddenError(decision.reason or "이 역할을 부여할 권한이 없습니다.")
        if principal_type == "user":
            target = next(iter(self.repository.get_profiles([principal_id])), None)
            if not target or target.get("status") != "active":
                raise AuthzNotFoundError("대상 사용자를 찾을 수 없습니다.")
        else:
            target = next(iter(self.repository.get_agents([principal_id])), None)
            if not target or target.get("status") != "active":
                raise AuthzNotFoundError("대상 AI 에이전트를 찾을 수 없습니다.")
        with TEAM_FLOOR_LOCK:
            self._check_team_floor_seat(principal_type, principal_id, office, now)
            row = self.repository.grant_role({
                "principal_type": principal_type,
                "principal_id": principal_id,
                "role_key": role_key,
                "scope_type": request["scope_type"],
                "scope_floor": scope_floor,
                "scope_office_id": office.id if office else None,
                "allowed_actions": actions if principal_type == "agent" else None,
                "starts_at": iso(starts_at),
                "expires_at": iso(expires_at),
                "granted_by": principal.principal_id,
            }, self._audit_row(principal, "role.grant", "allowed", resource_type="role_assignment", floor_number=target_floor,
                               detail={"role_key": role_key, "principal_type": principal_type, "principal_id": principal_id}))
        return {
            "assignment_id": str(row["id"]),
            "principal_type": principal_type,
            "principal_id": principal_id,
            "character_name": target.get("display_name") if principal_type == "agent" else self._public_name(target),
            "role_key": role_key,
            "scope_type": request["scope_type"],
            "scope_floor": scope_floor,
            "scope_office_key": office_row["office_key"] if office_row else None,
            "allowed_actions": list(actions or []),
            "starts_at": starts_at,
            "expires_at": expires_at,
        }

    def revoke_role_assignment(self, access_token: str, assignment_id: str) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        row = self.repository.get_role_assignment(assignment_id)
        if not row or row.get("revoked_at"):
            raise AuthzNotFoundError("권한 배정을 찾을 수 없습니다.")
        assignment: RoleAssignment = self.mapper.to_assignment(row)
        office = None
        if assignment.scope_office_id:
            offices = self.repository.get_offices_by_ids([assignment.scope_office_id])
            office = office_ref(offices[0]) if offices else None
        floor = office.floor_number if office else assignment.scope_floor
        if not self.authz.can_revoke(principal, assignment, row["principal_id"], office, now):
            self._deny(principal, "role.revoke", resource_type="role_assignment", resource_id=assignment_id, floor_number=floor)
            raise AuthzForbiddenError("이 권한을 회수할 권한이 없습니다.")
        self.repository.revoke_role(
            assignment_id,
            principal.principal_id,
            self._audit_row(principal, "role.revoke", "allowed", resource_type="role_assignment", resource_id=assignment_id,
                            floor_number=floor, detail={"role_key": assignment.role_key, "principal_id": row["principal_id"]}),
        )
        return {"ok": True}

    def remove_from_team_floor(self, access_token: str, user_id: str) -> dict:
        """오너 전용: 한 사람의 3층 배정(개인 사무실·프로젝트 사무실)을 모두 회수한다.
        배정만 회수하고 회의 기록·작성물·감사 로그·다른 층 권한은 그대로 둔다.
        배정마다 회수 RPC를 한 번씩 부른다. 중간에 실패하면 이미 회수된 배정은 그대로 두고 오류를 돌려준다
        (다시 실행하면 남은 배정만 회수한다)."""
        principal = self._principal(access_token)
        now = self.clock()
        if not self.authz.is_owner(principal, now):
            self._deny(principal, "team_floor.remove", resource_type="profile", resource_id=user_id, floor_number=C.TEAM_FLOOR)
            raise AuthzForbiddenError("3층 구성원 관리는 오너만 할 수 있습니다.")
        if user_id == principal.principal_id:
            raise AuthzValidationError("오너 자신은 3층에서 내보낼 수 없습니다.")
        _, rows = self._team_floor_assignments(now)
        mine = [r for r in rows if r["principal_id"] == user_id]
        if not mine:
            raise AuthzNotFoundError("3층에 배정된 구성원이 아닙니다.")
        for r in mine:
            self.repository.revoke_role(
                str(r["id"]),
                principal.principal_id,
                self._audit_row(principal, "role.revoke", "allowed", resource_type="role_assignment", resource_id=str(r["id"]),
                                floor_number=C.TEAM_FLOOR,
                                detail={"role_key": r["role_key"], "principal_id": user_id, "reason": "team_floor.remove"}),
            )
        return {"revoked_count": len(mine)}

    # ================================================================ 캐릭터
    def update_my_character(self, access_token: str, base_key: str, layers: dict) -> dict:
        principal = self._principal(access_token)
        # 오너는 공식 캐릭터 용이를 쓴다. 회원용(단순화) 캐릭터로 자기 캐릭터를 바꾸지 못한다.
        if self.authz.is_owner(principal, self.clock()):
            self._deny(principal, "character.update_self", resource_type="character", resource_id=principal.principal_id,
                       detail={"line": "simplified", "reason": "owner_uses_official"})
            raise AuthzForbiddenError(OWNER_OFFICIAL_ONLY)
        # 고른 그림(figure)은 이 요청으로 바뀌지 않는다 (그림은 set_my_figure로만 바꾼다)
        character = self._simplified_character(base_key, layers, self._current_figure(principal.principal_type, principal.principal_id))
        created = self.repository.replace_character(
            principal.principal_type,
            principal.principal_id,
            character,
            principal.principal_id,
            self._audit_row(principal, "character.update_self", "allowed", resource_type="character",
                            resource_id=principal.principal_id, detail={"base_key": character["base_key"]}),
        )
        return self._character(created) or {}

    def set_my_figure(self, access_token: str, figure: str) -> dict:
        """회원·팀원이 자기 캐릭터 그림을 공식 마리 또는 공식 용(장식 없음) 중에서 고른다.
        자기 자신만 바꿀 수 있고(대상 id를 받지 않는다), 이름표 색·닉네임·권한은 바뀌지 않는다.
        오너는 서버가 확인한 오너라 저장값과 상관없이 왕관 쓴 용이로 보이며, 이 기능을 쓰지 않는다."""
        principal = self._principal(access_token)
        if self.authz.is_owner(principal, self.clock()):
            self._deny(principal, "character.figure_self", resource_type="character", resource_id=principal.principal_id,
                       detail={"reason": "owner_uses_official"})
            raise AuthzForbiddenError(OWNER_OFFICIAL_ONLY)
        if figure not in H.FIGURES:
            raise AuthzValidationError("캐릭터는 마리 또는 용만 고를 수 있습니다.")
        current = next(iter(self.repository.list_active_characters([principal.principal_id])), None)
        if current and current.get("principal_type") == principal.principal_type and current.get("line") == "simplified":
            base_key = current["base_key"]
            layers = {key: (current.get("layers") or {}).get(key) for key in H.LAYER_OPTIONS}
            if any(layers[key] not in options for key, options in H.LAYER_OPTIONS.items()):
                layers = dict(H.DEFAULT_MEMBER_LAYERS)
        else:
            base_key, layers = H.DEFAULT_MEMBER_BASE, dict(H.DEFAULT_MEMBER_LAYERS)
        character = self._simplified_character(base_key, layers, figure)
        created = self.repository.replace_character(
            principal.principal_type,
            principal.principal_id,
            character,
            principal.principal_id,
            self._audit_row(principal, "character.figure_self", "allowed", resource_type="character",
                            resource_id=principal.principal_id, detail={"figure": figure}),
        )
        return self._character(created) or {}

    def _current_figure(self, principal_type: str, principal_id: str) -> str:
        """지금 저장된 회원 그림 (없거나 허용값이 아니면 기본 마리)"""
        current = next((c for c in self.repository.list_active_characters([principal_id]) if c.get("principal_type") == principal_type), None)
        figure = ((current or {}).get("layers") or {}).get(H.FIGURE_KEY)
        return figure if figure in H.FIGURES else H.DEFAULT_FIGURE

    def set_my_character_name(self, access_token: str, character_name: str) -> dict:
        """닉네임(이름표)은 오너가 회원별로 지정한다 (set_member_character_name). 회원은 자기 닉네임을 바꾸지 못하고,
        오너의 이름표는 용이로 고정이다. 예전 화면·클라이언트가 이 API를 불러도 서버에서 거부한다."""
        principal = self._principal(access_token)
        is_owner = self.authz.is_owner(principal, self.clock())
        self._deny(principal, "character.rename_self", resource_type="profile", resource_id=principal.principal_id,
                   detail={"reason": "owner_name_fixed" if is_owner else "owner_managed"})
        raise AuthzForbiddenError(OWNER_NAME_FIXED if is_owner else NICKNAME_OWNER_MANAGED)

    def set_member_character_name(self, access_token: str, user_id: str, character_name: str) -> dict:
        """오너가 승인된 회원의 닉네임(이름표)을 정한다. 오너 자신의 이름표(용이)는 바꾸지 못한다.
        닉네임은 표시용이며 권한(role_assignments)은 바뀌지 않는다."""
        principal = self._principal(access_token)
        if not self.authz.is_owner(principal, self.clock()):
            self._deny(principal, "character.rename_member", resource_type="profile", resource_id=user_id, detail={"reason": "not_owner"})
            raise AuthzForbiddenError("다른 회원의 닉네임은 오너만 정할 수 있습니다.")
        if user_id == principal.principal_id:
            raise AuthzForbiddenError(OWNER_NAME_FIXED)
        try:
            name = CharacterName(character_name).value
        except ValueError as error:
            raise AuthzValidationError(str(error)) from error
        target = next(iter(self.repository.get_profiles([user_id])), None)
        if not target or target.get("status") != "active":
            raise AuthzNotFoundError("대상 회원을 찾을 수 없습니다.")
        saved = self.repository.set_character_name(
            user_id,
            name,
            self._audit_row(principal, "character.rename_member", "allowed", resource_type="profile",
                            resource_id=user_id, detail={"character_name": name}),
        )
        return {"character_name": saved["character_name"]}

    # ================================================================ 접속자 위치 (presence)
    def update_presence(self, access_token: str, floor_number: int, x: float, y: float) -> dict:
        """내 위치를 저장하고, 같은 층에서 최근 10초 안에 갱신된 다른 사람을 돌려준다.
        매번 층 권한을 확인하며 권한 없는 층은 404. 실명·이메일·user_id는 보내지 않는다. 감사 로그는 남기지 않는다."""
        principal = self._principal(access_token)
        now = self.clock()
        if not self.authz.can_enter_floor(principal, floor_number, now):
            raise AuthzNotFoundError(NOT_FOUND)
        if not (0 <= x <= H.ROOM_WIDTH and 0 <= y <= H.ROOM_HEIGHT):
            raise AuthzValidationError("방 밖의 위치입니다.")
        self.repository.upsert_presence(principal.principal_id, floor_number, x, y, now.isoformat())
        since = (now - timedelta(seconds=H.PRESENCE_TTL_SECONDS)).isoformat()
        rows = [
            row for row in self.repository.list_presence(floor_number, since)
            if row["user_id"] != principal.principal_id and (parse_timestamp(row.get("updated_at")) or now) >= now - timedelta(seconds=H.PRESENCE_TTL_SECONDS)
        ]
        user_ids = sorted({row["user_id"] for row in rows})
        profiles = {p["user_id"]: p for p in self.repository.get_profiles(user_ids)}
        characters = {c["principal_id"]: c for c in self.repository.list_active_characters(user_ids) if c.get("principal_type") == "user"}
        owners = {r["principal_id"] for r in self.repository.list_owner_assignments(user_ids) if self.mapper.to_assignment(r).is_active(now)}
        items = []
        for row in rows:
            profile = profiles.get(row["user_id"])
            if not profile or profile.get("status") != "active":
                continue
            is_owner = row["user_id"] in owners
            items.append({
                "presence_id": str(row["presence_id"]),
                "character_name": H.OWNER_TAG_NAME if is_owner else (profile.get("character_name") or H.PRESENCE_UNNAMED),
                "job_title": profile.get("job_title"),
                "character": self._character(characters.get(row["user_id"])),
                "is_owner": is_owner,
                "x": float(row["x"]),
                "y": float(row["y"]),
            })
        return {"items": items}

    # ================================================================ 업무 역할 (profiles.job_title, 시스템 권한과 무관)
    @staticmethod
    def _job_title(raw: str | None) -> str | None:
        """빈 값이면 미지정(None). 그 밖에는 정해진 다섯 역할(JobTitle) 중 하나여야 한다."""
        if raw is None or not raw.strip():
            return None
        try:
            return JobTitle(raw).value
        except ValueError as error:
            raise AuthzValidationError(str(error)) from error

    def set_my_job_title(self, access_token: str, job_title: str | None) -> dict:
        """회원이 자기 담당 역할을 정하거나 지운다. 층 권한(role_assignments)은 바뀌지 않는다."""
        principal = self._principal(access_token)
        value = self._job_title(job_title)
        saved = self.repository.set_job_title(
            principal.principal_id,
            value,
            self._audit_row(principal, "profile.job_title_self", "allowed", resource_type="profile",
                            resource_id=principal.principal_id, detail={"job_title": value}),
        )
        return {"job_title": saved.get("job_title")}

    def set_member_job_title(self, access_token: str, user_id: str, job_title: str | None) -> dict:
        """오너가 회원의 담당 역할을 바꾼다. 오너가 아니면 자기 것이 아닌 역할은 바꿀 수 없다."""
        principal = self._principal(access_token)
        if user_id == principal.principal_id:
            return self.set_my_job_title(access_token, job_title)
        if not self.authz.is_owner(principal, self.clock()):
            self._deny(principal, "profile.job_title", resource_type="profile", resource_id=user_id, detail={"reason": "not_owner"})
            raise AuthzForbiddenError("다른 회원의 담당 역할은 오너만 바꿀 수 있습니다.")
        value = self._job_title(job_title)
        target = next(iter(self.repository.get_profiles([user_id])), None)
        if not target or target.get("status") != "active":
            raise AuthzNotFoundError("대상 회원을 찾을 수 없습니다.")
        saved = self.repository.set_job_title(
            user_id,
            value,
            self._audit_row(principal, "profile.job_title", "allowed", resource_type="profile", resource_id=user_id, detail={"job_title": value}),
        )
        return {"job_title": saved.get("job_title")}

    def list_members(self, access_token: str) -> dict:
        """오너의 담당 역할 관리용 회원 목록. 실명·이메일 없이 이름표(캐릭터 이름 또는 "회원 N")와 담당 역할만 준다."""
        principal = self._principal(access_token)
        if not self.authz.is_owner(principal, self.clock()):
            raise AuthzForbiddenError("회원 목록은 오너만 볼 수 있습니다.")
        items = []
        unnamed = 0
        for profile in self.repository.list_active_profiles():
            if not profile.get("character_name"):
                unnamed += 1
            items.append({
                "user_id": profile["user_id"],
                "character_name": self._public_name(profile, unnamed),
                "job_title": profile.get("job_title"),
                "is_me": profile["user_id"] == principal.principal_id,
            })
        return {"items": items}

    def assign_character(self, access_token: str, request: dict) -> dict:
        principal = self._principal(access_token)
        now = self.clock()
        is_owner = self.authz.is_owner(principal, now)
        is_global_admin = any(a.role_key == "administrator" and a.scope_type == "global" for a in principal.active_assignments(now))
        target_type, target_id = request["principal_type"], request["principal_id"]
        if request["line"] == "official":
            # 공식 캐릭터(용이·마리)는 오너만, 오너 자신 또는 AI 에이전트에게만 배정한다
            if not is_owner:
                self._deny(principal, "character.assign", resource_type="character", resource_id=target_id, detail={"line": "official"})
                raise AuthzForbiddenError("공식 캐릭터는 오너만 배정할 수 있습니다.")
            if not (target_type == "agent" or target_id == principal.principal_id):
                raise AuthzValidationError("공식 캐릭터는 오너 본인 또는 AI 에이전트에게만 배정합니다.")
            if request["base_key"] not in H.OFFICIAL_BASES or request.get("layers"):
                raise AuthzValidationError("공식 캐릭터는 용이·마리 원본 그대로만 배정합니다.")
            character = {"line": "official", "base_key": request["base_key"], "layers": {}}
        else:
            if not (is_owner or is_global_admin):
                self._deny(principal, "character.assign", resource_type="character", resource_id=target_id)
                raise AuthzForbiddenError("다른 사람의 캐릭터를 배정할 권한이 없습니다.")
            if is_owner and target_type == "user" and target_id == principal.principal_id:
                self._deny(principal, "character.assign", resource_type="character", resource_id=target_id,
                           detail={"line": "simplified", "reason": "owner_uses_official"})
                raise AuthzForbiddenError(OWNER_OFFICIAL_ONLY)
            # 이름표 색을 정해 줄 수는 있어도, 회원이 고른 그림(figure)은 다른 사람이 바꾸지 못한다 (지금 값을 그대로 둔다)
            character = self._simplified_character(request["base_key"], request.get("layers") or {}, self._current_figure(target_type, target_id))
        exists = self.repository.get_profiles([target_id]) if target_type == "user" else self.repository.get_agents([target_id])
        if not exists:
            raise AuthzNotFoundError("대상을 찾을 수 없습니다.")
        created = self.repository.replace_character(
            target_type,
            target_id,
            character,
            principal.principal_id,
            self._audit_row(principal, "character.assign", "allowed", resource_type="character", resource_id=target_id,
                            detail={"line": character["line"], "base_key": character["base_key"], "principal_type": target_type}),
        )
        return self._character(created) or {}

    @staticmethod
    def _simplified_character(base_key: str, layers: dict, figure: str) -> dict:
        """회원 캐릭터 저장값. layers는 이름표 값 4개만 받고(그림 값이 섞여 오면 거부), 그림은 서버가 정한 figure를 붙인다."""
        if base_key not in H.SIMPLIFIED_BASES:
            raise AuthzValidationError("단순화 캐릭터는 용 또는 말만 고를 수 있습니다.")
        if set(layers) != set(H.LAYER_OPTIONS) or any(layers[key] not in options for key, options in H.LAYER_OPTIONS.items()):
            raise AuthzValidationError("허용되지 않은 캐릭터 옵션입니다.")
        if figure not in H.FIGURES:
            raise AuthzValidationError("캐릭터는 마리 또는 용만 고를 수 있습니다.")
        return {"line": "simplified", "base_key": base_key, "layers": {**{key: layers[key] for key in H.LAYER_OPTIONS}, H.FIGURE_KEY: figure}}

    # ================================================================ 감사 로그
    def list_audit_logs(self, access_token: str, limit: int) -> dict:
        principal = self._principal(access_token)
        if not self.authz.is_owner(principal, self.clock()):
            raise AuthzForbiddenError("감사 로그는 현재 오너만 볼 수 있습니다.")
        rows = self.repository.list_audit_logs(min(limit, H.AUDIT_LOG_LIMIT_MAX))
        return {
            "items": [
                {
                    "audit_id": row["id"],
                    "occurred_at": row["occurred_at"],
                    "actor_type": row["actor_type"],
                    "actor_id": row.get("actor_id"),
                    "action": row["action"],
                    "resource_type": row.get("resource_type"),
                    "resource_id": row.get("resource_id"),
                    "floor_number": row.get("floor_number"),
                    "result": row["result"],
                    "detail": row.get("detail") or {},
                }
                for row in rows
            ]
        }
