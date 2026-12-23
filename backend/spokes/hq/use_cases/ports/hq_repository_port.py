from abc import ABC, abstractmethod


class HqRepositoryPort(ABC):
    """가상 본사 데이터 저장소. 실패 시 AuthzStoreError 계열을 던진다.

    변경 메서드는 audit(감사 로그 행)을 함께 받아 한 트랜잭션으로 저장한다.
    업무 변경과 감사 로그 중 하나라도 실패하면 둘 다 저장되지 않는다.
    """

    # 조회
    @abstractmethod
    def list_offices(self, floor_number: int) -> list[dict]: ...

    @abstractmethod
    def get_office_by_key(self, office_key: str) -> dict | None: ...

    @abstractmethod
    def get_offices_by_ids(self, office_ids: list[str]) -> list[dict]: ...

    @abstractmethod
    def list_office_assignments(self, office_ids: list[str]) -> list[dict]:
        """회수되지 않은 사무실 범위 배정 (기간 판정은 호출하는 쪽에서)."""

    @abstractmethod
    def get_profiles(self, user_ids: list[str]) -> list[dict]: ...

    @abstractmethod
    def get_agents(self, agent_ids: list[str]) -> list[dict]: ...

    @abstractmethod
    def list_active_characters(self, principal_ids: list[str]) -> list[dict]:
        """활성 캐릭터 배정과 캐릭터 내용 [{principal_type, principal_id, line, base_key, layers}]."""

    @abstractmethod
    def get_role_assignment(self, assignment_id: str) -> dict | None: ...

    @abstractmethod
    def get_invitation(self, invitation_id: str) -> dict | None: ...

    @abstractmethod
    def get_invitation_by_token_hash(self, token_hash: str) -> dict | None: ...

    @abstractmethod
    def list_invitations(self) -> list[dict]: ...

    @abstractmethod
    def list_audit_logs(self, limit: int) -> list[dict]: ...

    # 변경 (업무 + 감사 로그 = 한 트랜잭션)
    @abstractmethod
    def create_office(self, row: dict, audit: dict) -> dict: ...

    @abstractmethod
    def update_office(self, office_id: str, fields: dict, audit: dict) -> dict: ...

    @abstractmethod
    def create_invitation(self, row: dict, audit: dict) -> dict: ...

    @abstractmethod
    def approve_invitation(self, invitation_id: str, approved_by: str, audit: dict) -> dict:
        """승인 대기 상태일 때만 바꾼다. 아니면 AuthzConflictError."""

    @abstractmethod
    def revoke_invitation(self, invitation_id: str, revoked_by: str, audit: dict) -> dict:
        """사용 전 상태일 때만 바꾼다. 아니면 AuthzConflictError."""

    @abstractmethod
    def accept_invitation(self, invitation_id: str, expected_use_count: int, user_id: str, display_name: str | None, audit: dict) -> dict:
        """사용 횟수 차감·프로필 생성(display_name이 있을 때)·역할 배정·감사 로그를 한 번에. 반환 {invitation, assignment}.
        사용 횟수가 기대값과 다르거나 사용할 수 없는 초대면 AuthzConflictError."""

    @abstractmethod
    def grant_role(self, row: dict, audit: dict) -> dict: ...

    @abstractmethod
    def revoke_role(self, assignment_id: str, revoked_by: str, audit: dict) -> dict:
        """이미 회수됐으면 AuthzConflictError."""

    @abstractmethod
    def replace_character(self, principal_type: str, principal_id: str, character: dict, assigned_by: str, audit: dict | None) -> dict:
        """새 캐릭터 생성·기존 배정 해제·새 배정(·감사 로그)을 한 번에. 실패하면 기존 배정이 남는다."""

    @abstractmethod
    def set_character_name(self, user_id: str, character_name: str, audit: dict) -> dict:
        """캐릭터 이름 저장과 감사 로그를 한 번에. 다른 회원이 이미 쓰는 이름이면 AuthzConflictError."""

    @abstractmethod
    def set_job_title(self, user_id: str, job_title: str | None, audit: dict) -> dict:
        """담당 역할 저장(None이면 지움)과 감사 로그를 한 번에. 프로필이 없으면 AuthzConflictError."""

    @abstractmethod
    def upsert_presence(self, user_id: str, floor_number: int, x: float, y: float, updated_at: str) -> None:
        """내 위치 저장 (회원당 한 행, presence_id는 처음 만들 때 정해지고 바뀌지 않는다). 감사 로그는 남기지 않는다."""

    @abstractmethod
    def list_presence(self, floor_number: int, since: str) -> list[dict]:
        """같은 층에서 since 이후 갱신된 위치 (user_id, presence_id, x, y, updated_at)."""

    @abstractmethod
    def list_owner_assignments(self, user_ids: list[str]) -> list[dict]:
        """주어진 회원들의 회수되지 않은 owner 배정 (기간 판정은 호출하는 쪽에서)."""

    @abstractmethod
    def list_active_profiles(self) -> list[dict]:
        """활성 회원 프로필 전체 (오너의 담당 역할 관리용)."""

    @abstractmethod
    def mark_invitation_expired(self, invitation_id: str) -> None:
        """링크가 만료된 초대를 expired로 표시한다 (정리용, 감사 대상 아님)."""
