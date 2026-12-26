from abc import ABC, abstractmethod
from datetime import datetime


class MaterialRepositoryPort(ABC):
    """3층 업무 자료 저장소. 권한 판정은 MaterialInteractor가 끝낸 뒤에만 부른다.

    행(hq_materials)과 파일(비공개 버킷)은 백엔드만 서비스 키로 다룬다. 실패하면 AuthzError를 낸다.
    """

    @abstractmethod
    def list_materials(self) -> list[dict]:
        """모든 자료 행 (최근 것 먼저). 누구에게 보일지는 MaterialInteractor가 거른다."""

    @abstractmethod
    def get_material(self, material_id: str) -> dict | None:
        """자료 행 하나 또는 None"""

    @abstractmethod
    def create_material(self, row: dict) -> dict:
        """새 자료 행을 저장하고 저장된 행을 돌려준다"""

    @abstractmethod
    def update_material(self, material_id: str, changes: dict) -> dict:
        """자료 행을 고치고 고친 행을 돌려준다"""

    @abstractmethod
    def put_object(self, storage_key: str, content: bytes, mime: str) -> None:
        """비공개 버킷에 파일을 새로 쓴다 (덮어쓰지 않는다)"""

    @abstractmethod
    def get_object(self, storage_key: str) -> bytes | None:
        """버킷의 파일 내용. 없으면 None"""

    @abstractmethod
    def list_team_members(self, now: datetime) -> list[dict]:
        """지금 3층 사무실에 유효하게 배정된 활성 회원 [{"user_id", "character_name"}] (오너 제외)"""

    @abstractmethod
    def character_names(self, user_ids: list[str]) -> dict[str, str]:
        """{user_id: 캐릭터 이름}. 실명·이메일은 읽지 않는다"""

    @abstractmethod
    def write_audit(self, row: dict) -> None:
        """감사 로그 한 줄 (audit_logs)"""
