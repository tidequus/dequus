from dataclasses import dataclass
from datetime import datetime

from ...adapter.outbound.mapper.authz_mapper import AuthzMapper
from ...domain.constants.authz_constants import AuthzConstants as C
from ...domain.entities.authz_entity import AuthzEntity, OfficeRef, RoleAssignment
from ...domain.entities.authz_error import AuthzAuthError, AuthzForbiddenError
from ..ports.authz_repository_port import AuthzRepositoryPort


@dataclass(frozen=True)
class GrantDecision:
    allowed: bool
    needs_approval: bool = False
    reason: str = ""


DENY_NOT_ALLOWED = "이 역할이나 범위를 부여할 권한이 없습니다."


class AuthzInteractor:
    """권한 판정. 기본은 거부(deny-by-default). 판정 함수는 DB 없이 동작하는 순수 함수다.

    정책 근거: design/hq/phase1-design.md 4장.
    """

    def __init__(self, repository: AuthzRepositoryPort | None = None):
        self.repository = repository
        self.mapper = AuthzMapper()

    # ------------------------------------------------------------------ 인증
    def authenticate(self, access_token: str) -> AuthzEntity:
        """토큰을 Supabase로 확인하고 프로필 상태와 배정을 매 요청 새로 읽는다."""
        if not access_token:
            raise AuthzAuthError("로그인이 필요합니다.")
        if self.repository is None:
            raise RuntimeError("AuthzInteractor에 저장소가 연결되지 않았습니다.")
        user = self.repository.verify_token(access_token)
        user_id = str(user["user_id"])
        status = self.repository.get_user_status(user_id) or "none"
        rows = self.repository.list_assignments("user", user_id) if status == "active" else []
        return AuthzEntity(
            principal_type="user",
            principal_id=user_id,
            status=status,
            email=user.get("email"),
            assignments=tuple(self.mapper.to_assignment(row) for row in rows),
        )

    def require_owner(self, access_token: str, now: datetime) -> AuthzEntity:
        """오너만 쓰는 화면·API(/admin 등). 토큰이 없거나 무효면 401, 오너가 아니면 403."""
        principal = self.authenticate(access_token)
        if not self.is_owner(principal, now):
            raise AuthzForbiddenError("오너만 사용할 수 있습니다.")
        return principal

    def require_active(self, principal: AuthzEntity) -> None:
        if principal.status in ("suspended", "left"):
            raise AuthzForbiddenError("접근이 중지된 계정입니다.")

    # ------------------------------------------------------------------ 층·사무실
    def is_owner(self, principal: AuthzEntity, now: datetime) -> bool:
        return principal.principal_type == "user" and any(
            assignment.role_key == "owner" for assignment in principal.active_assignments(now)
        )

    def accessible_floors(self, principal: AuthzEntity, now: datetime) -> set[int]:
        if self.is_owner(principal, now):
            return set(C.FLOOR_NUMBERS)
        floors: set[int] = set()
        if self._is_signed_in_person(principal):
            floors.update(C.PUBLIC_FLOORS)
        for assignment in principal.active_assignments(now):
            role = assignment.role_key
            if role == "owner":
                continue
            if role == "administrator":
                if assignment.scope_type == "global":
                    floors.update(C.ADMIN_FLOORS)
                elif assignment.scope_floor in C.ADMIN_FLOORS:  # 예전 3F·4F 층 관리자 배정이 남아 있어도 열지 않는다
                    floors.add(assignment.scope_floor)
            elif role == "ai_agent":
                if principal.principal_type != "agent":
                    continue
                if assignment.scope_type == "floor" and assignment.scope_floor is not None:
                    floors.add(assignment.scope_floor)
                elif assignment.scope_office_floor is not None:
                    floors.add(assignment.scope_office_floor)
            else:
                # 3F는 사무실 배정으로만 열린다 (층 단위 배정으로는 열지 않는다)
                if assignment.scope_type == "floor" and assignment.scope_floor is not None and assignment.scope_floor != C.TEAM_FLOOR:
                    floors.add(assignment.scope_floor)
                if assignment.scope_office_floor is not None:
                    floors.add(assignment.scope_office_floor)
        # 사람은 오너가 아니면 4F·5F에 들어갈 수 없다 (관리자 역할이나 잘못된 데이터가 있어도 막는다)
        if principal.principal_type == "user":
            floors.difference_update(C.OWNER_ONLY_FLOORS)
        # 3F는 오너가 승인한 사람만, 5F는 오너 혼자만: 에이전트 배정이 남아 있어도 열지 않는다 (4F는 오너와 오너의 에이전트)
        if principal.principal_type != "user":
            floors.discard(C.TEAM_FLOOR)
            floors.discard(C.OWNER_FLOOR)
        return floors

    def can_enter_floor(self, principal: AuthzEntity, floor_number: int, now: datetime) -> bool:
        return floor_number in self.accessible_floors(principal, now)

    def can_access_admin(self, principal: AuthzEntity, now: datetime) -> bool:
        """기존 관리자 화면(/admin과 모든 하위 화면)에 들어갈 수 있는가: 오너만.
        관리자·부서 책임자는 1F 초대 관리를 쓴다 (4F는 오너 전용). 로그인만으로는 열리지 않는다."""
        return self.is_owner(principal, now)

    def can_manage_floor(self, principal: AuthzEntity, floor_number: int, now: datetime) -> bool:
        """층에 사무실을 만들거나 고칠 수 있는가 (오너 전체, 관리자는 자기 범위의 1~3F)."""
        if self.is_owner(principal, now):
            return floor_number in C.FLOOR_NUMBERS
        return any(
            assignment.role_key == "administrator" and self._admin_covers(assignment, floor_number)
            for assignment in principal.active_assignments(now)
            if principal.principal_type == "user"
        )

    def can_act(self, principal: AuthzEntity, action: str, office: OfficeRef, now: datetime) -> bool:
        if action not in C.ACTIONS:
            return False
        if self.is_owner(principal, now):
            return True
        active = principal.active_assignments(now)
        is_user = principal.principal_type == "user"

        if not office.is_active:
            return is_user and action in ("view", "update") and any(
                assignment.role_key == "administrator" and self._admin_covers(assignment, office.floor_number)
                for assignment in active
            )
        if not self.can_enter_floor(principal, office.floor_number, now):
            return False

        for assignment in active:
            role = assignment.role_key
            if role == "ai_agent":
                if not is_user and self._agent_covers(assignment, office) and action in assignment.allowed_actions:
                    return True
                continue
            if not is_user or office.floor_number == C.OWNER_FLOOR:
                continue
            if role == "administrator" and self._admin_covers(assignment, office.floor_number):
                return True
            allowed = C.OFFICE_ACTIONS_BY_ROLE.get(role, ())
            if assignment.scope_office_id == office.id and action in allowed:
                return True
            if (
                role == "education_member"
                and assignment.scope_type == "floor"
                and assignment.scope_floor == office.floor_number
                and action in allowed
            ):
                return True

        # 공용 층(1F, 2F)의 모든 활성 공간: 로그인한 사람이면 배정이 없어도 들어가 보고 글을 남길 수 있다.
        # 수정·삭제·내려받기·초대·위임은 위의 역할 규칙(교육 회원 등)으로만 허용된다
        return (
            office.floor_number in C.PUBLIC_FLOORS
            and action in C.LOUNGE_ACTIONS
            and self._is_signed_in_person(principal)
        )

    # ------------------------------------------------------------------ 위임·초대
    def validate_scope(self, role_key: str, scope_type: str, scope_floor: int | None, office: OfficeRef | None) -> str:
        """역할과 범위가 서로 맞는지. 문제가 있으면 이유, 없으면 빈 문자열."""
        if role_key not in C.ROLE_KEYS:
            return "알 수 없는 역할입니다."
        if scope_type == "global":
            ok = role_key in ("owner", "administrator") and scope_floor is None and office is None
        elif scope_type == "floor":
            ok = office is None and scope_floor in C.FLOOR_NUMBERS and (
                (role_key == "administrator" and scope_floor in C.ADMIN_FLOORS)
                or (role_key == "education_member" and scope_floor == 2)
                or (role_key == "ai_agent" and scope_floor not in C.NO_AGENT_FLOORS)
            )
        elif scope_type == "office":
            ok = office is not None and scope_floor is None and (
                (role_key == "ai_agent" and office.floor_number not in C.NO_AGENT_FLOORS)
                or office.office_type in C.OFFICE_TYPES_BY_ROLE.get(role_key, ())
            )
        else:
            ok = False
        return "" if ok else "역할과 배정 범위가 맞지 않습니다."

    def check_grant(
        self,
        grantor: AuthzEntity,
        *,
        role_key: str,
        scope_type: str,
        scope_floor: int | None,
        office: OfficeRef | None,
        expires_at: datetime | None,
        mode: str,
        now: datetime,
        target_principal_id: str | None = None,
    ) -> GrantDecision:
        """역할 부여(mode=delegate) 또는 초대(mode=invite)가 허용되는지 판정한다 (4.4 규칙)."""
        if mode not in ("delegate", "invite"):
            return GrantDecision(False, reason="알 수 없는 요청입니다.")
        if grantor.principal_type != "user":
            return GrantDecision(False, reason="AI 에이전트는 권한을 부여할 수 없습니다.")
        if role_key == "owner":
            return GrantDecision(False, reason="오너 역할은 부여할 수 없습니다.")
        if target_principal_id is not None and target_principal_id == grantor.principal_id:
            return GrantDecision(False, reason="자기 자신에게는 부여할 수 없습니다.")
        if expires_at is not None and expires_at <= now:
            return GrantDecision(False, reason="만료일은 현재보다 뒤여야 합니다.")
        scope_problem = self.validate_scope(role_key, scope_type, scope_floor, office)
        if scope_problem:
            return GrantDecision(False, reason=scope_problem)
        if office is not None and not office.is_active:
            return GrantDecision(False, reason="비활성화된 사무실입니다.")
        if self.is_owner(grantor, now):
            return GrantDecision(True)

        target_floor = scope_floor if scope_type == "floor" else (office.floor_number if office else None)
        if role_key in C.OWNER_ONLY_ROLES or target_floor == C.OWNER_FLOOR:
            return GrantDecision(False, reason="이 역할이나 5F 권한은 오너만 부여할 수 있습니다.")

        best: GrantDecision | None = None
        for assignment, needs_approval in self._covering_grants(grantor, role_key, target_floor, office, mode, now):
            if assignment.expires_at is not None and (expires_at is None or expires_at > assignment.expires_at):
                continue  # 부여자 자신의 만료일을 넘길 수 없다
            decision = GrantDecision(True, needs_approval=needs_approval)
            if not needs_approval:
                return decision
            best = best or decision
        if best is not None:
            return best
        return GrantDecision(False, reason=DENY_NOT_ALLOWED)

    def can_approve_invitation(self, approver: AuthzEntity, role_key: str, office: OfficeRef | None, floor: int | None, now: datetime) -> bool:
        """팀장 초대 요청 승인: 같은 범위에서 그 역할을 직접 부여할 수 있는 사람."""
        if approver.principal_type != "user":
            return False
        if self.is_owner(approver, now):
            return True
        return any(
            not needs_approval
            for _, needs_approval in self._covering_grants(approver, role_key, floor, office, "delegate", now)
        )

    def can_revoke(self, revoker: AuthzEntity, assignment: RoleAssignment, target_principal_id: str, office: OfficeRef | None, now: datetime) -> bool:
        if revoker.principal_type != "user" or assignment.role_key == "owner":
            return False
        if target_principal_id == revoker.principal_id:
            return False
        if self.is_owner(revoker, now):
            return True
        target_floor = assignment.scope_floor if assignment.scope_type == "floor" else (office.floor_number if office else None)
        if assignment.role_key in C.OWNER_ONLY_ROLES or target_floor == C.OWNER_FLOOR:
            return False
        return any(
            not needs_approval
            for _, needs_approval in self._covering_grants(revoker, assignment.role_key, target_floor, office, "delegate", now)
        )

    # ------------------------------------------------------------------ 내부
    def _covering_grants(
        self,
        grantor: AuthzEntity,
        role_key: str,
        target_floor: int | None,
        office: OfficeRef | None,
        mode: str,
        now: datetime,
    ) -> list[tuple[RoleAssignment, bool]]:
        """부여자의 배정 중 대상 범위·역할을 덮는 것들과 승인 필요 여부."""
        target_rank = C.ROLE_RANK.get(role_key)
        if target_rank is None or target_floor == C.TEAM_FLOOR:
            return []  # 3F 구성원 부여·초대·승인·회수는 오너만 한다
        result: list[tuple[RoleAssignment, bool]] = []
        for assignment in grantor.active_assignments(now):
            grantor_rank = C.ROLE_RANK.get(assignment.role_key, 0)
            if grantor_rank <= target_rank:
                continue  # 자기보다 높거나 같은 등급은 부여할 수 없다
            if assignment.role_key == "administrator":
                if target_floor is not None and self._admin_covers(assignment, target_floor) and role_key in C.GRANTABLE_ROLES["administrator"]:
                    result.append((assignment, False))
            elif assignment.role_key == "department_manager":
                if office is not None and assignment.scope_office_id == office.id and role_key in C.GRANTABLE_ROLES["department_manager"]:
                    result.append((assignment, False))
            elif assignment.role_key == "team_leader" and mode == "invite":
                if office is not None and assignment.scope_office_id == office.id and role_key in C.TEAM_LEADER_INVITABLE_ROLES:
                    result.append((assignment, True))
        return result

    @staticmethod
    def _is_signed_in_person(principal: AuthzEntity) -> bool:
        """공용 층(1F·2F)에 들어갈 수 있는 사람: 토큰이 확인된 사용자이고 정지·탈퇴 상태가 아님 (배정·프로필 불필요)."""
        return principal.principal_type == "user" and principal.status not in C.BLOCKED_STATUSES

    @staticmethod
    def _admin_covers(assignment: RoleAssignment, floor_number: int) -> bool:
        if floor_number not in C.ADMIN_FLOORS:
            return False
        if assignment.scope_type == "global":
            return True
        return assignment.scope_type == "floor" and assignment.scope_floor == floor_number

    @staticmethod
    def _agent_covers(assignment: RoleAssignment, office: OfficeRef) -> bool:
        if assignment.scope_type == "floor":
            return assignment.scope_floor == office.floor_number
        return assignment.scope_office_id == office.id
