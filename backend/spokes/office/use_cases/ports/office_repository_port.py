from abc import ABC, abstractmethod
from datetime import datetime


class OfficeRepositoryPort(ABC):
    """참여자 표시용 공개 정보 (캐릭터 이름·담당 역할·캐릭터)와 3층 팀 사무실 목록. 실명·이메일은 읽지 않는다."""

    @abstractmethod
    def get_profile(self, user_id: str) -> dict | None:
        """{"character_name", "job_title", "status"} 또는 None"""

    @abstractmethod
    def get_character(self, user_id: str) -> dict | None:
        """지금 쓰는 캐릭터 {"line", "base_key", "layers"} 또는 None"""

    @abstractmethod
    def list_team_offices(self, floor_number: int, office_type: str, office_keys: tuple[str, ...]) -> list[dict]:
        """층의 활성 팀 사무실 중 office_key가 office_keys 안에 있는 것 [{"id", "name", "office_key"}]. 방 번호는 키로 정한다."""

    @abstractmethod
    def list_office_occupants(self, office_ids: list[str], role_keys: tuple[str, ...], now: datetime) -> dict[str, str]:
        """사무실별 명패 이름 {office_id: 캐릭터 이름}. 그 사무실 범위로 지금 유효하게 배정된 활성 회원 중 먼저 배정된 사람."""

    @abstractmethod
    def write_audit(self, row: dict) -> None:
        """감사 로그 한 줄 (audit_logs). 실패하면 AuthzError를 낸다."""
