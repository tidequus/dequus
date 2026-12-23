from abc import ABC, abstractmethod


class AuthzRepositoryPort(ABC):
    """권한 판정에 필요한 저장소. 실패하면 AuthzStoreError 계열을 던져야 한다 (허용으로 넘어가지 않게)."""

    @abstractmethod
    def verify_token(self, access_token: str) -> dict:
        """Supabase로 로그인 토큰을 확인하고 {"user_id", "email"}을 반환한다. 무효면 AuthzAuthError."""

    @abstractmethod
    def get_user_status(self, user_id: str) -> str | None:
        """profiles.status ('active'|'suspended'|'left'). 프로필이 없으면 None."""

    @abstractmethod
    def list_assignments(self, principal_type: str, principal_id: str) -> list[dict]:
        """회수되지 않은 role_assignments와 배정 사무실 정보(offices: floor_number, office_type)."""

    @abstractmethod
    def write_audit(self, row: dict) -> None:
        """audit_logs에 한 줄 추가. detail에 토큰·비밀값을 넣지 않는다."""
