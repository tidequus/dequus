import uuid
from collections.abc import Callable
from datetime import datetime, timezone

from ...domain.constants.material_constants import MaterialConstants as M
from ...domain.vos.material_file import MaterialFile
from ..ports.material_repository_port import MaterialRepositoryPort

try:
    from shared.authz.domain.entities.authz_entity import AuthzEntity
    from shared.authz.domain.entities.authz_error import (
        AuthzConflictError,
        AuthzError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzStoreError,
        AuthzValidationError,
    )
    from shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor
except ImportError:
    from backend.shared.authz.domain.entities.authz_entity import AuthzEntity
    from backend.shared.authz.domain.entities.authz_error import (
        AuthzConflictError,
        AuthzError,
        AuthzForbiddenError,
        AuthzNotFoundError,
        AuthzStoreError,
        AuthzValidationError,
    )
    from backend.shared.authz.use_cases.interactor.authz_interactor import AuthzInteractor

NOT_FOUND = "자료를 찾을 수 없습니다."
OWNER_ONLY = "자료 올리기와 공유 설정은 오너만 할 수 있습니다."
TEXT_FIELDS = ("title", "description", "work_area", "guidance")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MaterialInteractor:
    """3층 업무 자료: 오너가 올리고 맥락(제목·설명·업무 구분·지침)을 붙여 공유하면, 공유받은 3층 구성원이 보고 내려받는다.

    - 누가 오너인지, 누가 3층 구성원인지는 요청마다 DB에서 다시 읽은 권한으로만 정한다 (화면이 보낸 값은 쓰지 않는다).
    - 자료는 비공개로 시작하고, 공유는 오너의 별도 동작이다 (D4·P4). 올리기는 오너만 (D3·P3, 팀원 올리기는 만들지 않음 D5).
    - 구성원에게 보이지 않는 자료는 있는지조차 알리지 않는다 (404).
    """

    def __init__(self, repository: MaterialRepositoryPort, authz: AuthzInteractor, now: Callable[[], datetime] = utc_now):
        self.repository = repository
        self.authz = authz
        self.now = now

    # ------------------------------------------------------------------ 권한
    def _member(self, access_token: str) -> tuple[AuthzEntity, bool]:
        """3층 구성원(오너 포함)만 통과. 토큰이 없거나 무효면 401, 3층 권한이 없으면 403."""
        principal = self.authz.authenticate(access_token)
        self.authz.require_active(principal)
        now = self.now()
        if not self.authz.can_enter_floor(principal, M.TEAM_FLOOR, now):
            raise AuthzForbiddenError("3층 자료는 3층 구성원만 볼 수 있습니다.")
        return principal, self.authz.is_owner(principal, now)

    def _owner(self, access_token: str, action: str, material_id: str | None) -> AuthzEntity:
        principal, is_owner = self._member(access_token)
        if not is_owner:
            self._audit(principal, action, material_id, "denied", {})
            raise AuthzForbiddenError(OWNER_ONLY)
        return principal

    @staticmethod
    def _visible(row: dict, principal: AuthzEntity, is_owner: bool) -> bool:
        if is_owner:
            return True
        if row["visibility"] == "team":
            return True
        return row["visibility"] == "members" and principal.principal_id in (row.get("shared_with") or [])

    def _audit(self, principal: AuthzEntity, action: str, material_id: str | None, result: str, detail: dict) -> None:
        self.repository.write_audit({
            "actor_type": "user",
            "actor_id": principal.principal_id,
            "action": action,
            "resource_type": "material",
            "resource_id": material_id,
            "floor_number": M.TEAM_FLOOR,
            "result": result,
            "detail": detail,
        })

    def _audit_done(self, principal: AuthzEntity, action: str, material_id: str, detail: dict) -> None:
        """이미 처리한 변경을 남긴다. 기록에 실패하면 변경은 되돌리지 않고 오너에게 알린다."""
        try:
            self._audit(principal, action, material_id, "allowed", detail)
        except AuthzError as error:
            raise AuthzStoreError("처리했지만 감사 기록을 남기지 못했습니다.") from error

    def _get(self, material_id: str) -> dict:
        row = self.repository.get_material(material_id)
        if row is None:
            raise AuthzNotFoundError(NOT_FOUND)
        return row

    # ------------------------------------------------------------------ 응답 가공
    def _items(self, rows: list[dict], is_owner: bool) -> list[dict]:
        names = self.repository.character_names(sorted({
            user_id for row in rows for user_id in [row["uploaded_by"], *((row.get("shared_with") or []) if is_owner else [])]
        })) if rows else {}
        return [self._item(row, is_owner, names) for row in rows]

    @staticmethod
    def _item(row: dict, is_owner: bool, names: dict[str, str]) -> dict:
        has_file = bool(row.get("storage_key"))
        return {
            "material_id": str(row["id"]),
            "title": row["title"],
            "description": row.get("description") or "",
            "work_area": row.get("work_area") or "",
            "guidance": row.get("guidance") or "",
            "visibility": row["visibility"],
            # 누구에게 공유했는지는 오너에게만 보여 준다 (다른 구성원의 공유 대상은 알리지 않는다)
            "shared_with": [
                {"user_id": user_id, "character_name": names.get(user_id) or "회원"} for user_id in (row.get("shared_with") or [])
            ] if is_owner else [],
            "uploaded_by_name": names.get(row["uploaded_by"]) or "오너",
            "created_at": row["created_at"],
            "updated_at": row.get("updated_at") or row["created_at"],
            "file": {
                "file_name": row["display_name"],
                "extension": row["extension"],
                "size_bytes": row["size_bytes"],
                "malware_scan": row.get("malware_scan") or M.MALWARE_SCAN,
            } if has_file else None,
            "downloadable": has_file and (is_owner or row["visibility"] != "withdrawn"),
        }

    # ------------------------------------------------------------------ 조회
    def list_materials(self, access_token: str) -> dict:
        principal, is_owner = self._member(access_token)
        rows = [row for row in self.repository.list_materials() if self._visible(row, principal, is_owner)]
        return {"can_manage": is_owner, "items": self._items(rows, is_owner)}

    def list_recipients(self, access_token: str) -> dict:
        """공유 대상으로 고를 수 있는 3층 구성원 (오너 전용)"""
        self._owner(access_token, "material.recipients", None)
        return {"items": self.repository.list_team_members(self.now())}

    # ------------------------------------------------------------------ 오너 전용 변경
    def create_material(self, access_token: str, data: dict) -> dict:
        principal = self._owner(access_token, "material.create", None)
        now = self.now().isoformat()
        row = self.repository.create_material({
            "id": str(uuid.uuid4()),
            **{field: data.get(field) or "" for field in TEXT_FIELDS},
            "visibility": "private",  # 올리거나 만든다고 공유되지 않는다 (D4)
            "shared_with": [],
            "malware_scan": M.MALWARE_SCAN,
            "uploaded_by": principal.principal_id,
            "created_at": now,
            "updated_at": now,
        })
        self._audit_done(principal, "material.create", str(row["id"]), {})
        return self._items([row], True)[0]

    def update_material(self, access_token: str, material_id: str, data: dict) -> dict:
        principal = self._owner(access_token, "material.update", material_id)
        row = self._get(material_id)
        now = self.now()
        changes = {field: data[field] or "" for field in TEXT_FIELDS if data.get(field) is not None}
        if changes.get("title") == "":
            raise AuthzValidationError("자료 제목을 입력해 주세요.")
        action, detail = "material.update", {"fields": sorted(changes)}
        visibility = data.get("visibility")
        if visibility is not None:
            recipients = list(dict.fromkeys(data.get("shared_with") or []))
            if visibility == "members":
                allowed = {member["user_id"] for member in self.repository.list_team_members(now)}
                if not recipients or len(recipients) > M.MAX_RECIPIENTS or not set(recipients) <= allowed:
                    raise AuthzValidationError("공유할 3층 구성원을 1~4명 골라 주세요. 3층 구성원에게만 공유할 수 있습니다.")
            elif recipients:
                raise AuthzValidationError("구성원을 고르는 것은 '지정한 구성원에게 공유'일 때만 쓸 수 있습니다.")
            changes.update({"visibility": visibility, "shared_with": recipients if visibility == "members" else []})
            if visibility in ("team", "members"):
                changes["shared_at"] = now.isoformat()
                action, detail = "material.share", {"visibility": visibility, "recipient_count": len(recipients)}
            elif visibility == "withdrawn":
                changes["withdrawn_at"] = now.isoformat()
                action, detail = "material.withdraw", {}
            else:
                action, detail = "material.unshare", {}
        if not changes:
            raise AuthzValidationError("바꿀 내용이 없습니다.")
        changes["updated_at"] = now.isoformat()
        updated = self.repository.update_material(str(row["id"]), changes)
        self._audit_done(principal, action, str(row["id"]), detail)
        return self._items([updated], True)[0]

    def authorize_upload(self, access_token: str, material_id: str) -> AuthzEntity:
        """파일 본문을 받기 전에 오너인지, 파일을 붙일 수 있는 자료인지 먼저 확인한다."""
        principal = self._owner(access_token, "material.upload", material_id)
        row = self._get(material_id)
        if row["visibility"] == "withdrawn":
            raise AuthzConflictError("회수한 자료에는 파일을 붙일 수 없습니다.")
        if row.get("storage_key"):
            raise AuthzConflictError("이미 파일이 붙어 있습니다. 다른 파일은 새 자료로 올려 주세요.")
        return principal

    def attach_file(self, principal: AuthzEntity, material_id: str, filename: str, content: bytes) -> dict:
        """authorize_upload를 통과한 오너의 파일을 확인해 비공개 버킷에 저장한다. 검사에 실패한 파일은 저장하지 않는다."""
        try:
            upload = MaterialFile(filename, content)
        except AuthzValidationError as error:
            self._audit(principal, "material.upload", material_id, "denied", {"reason": "validation"})
            raise error
        storage_key = f"materials/{material_id}/{uuid.uuid4()}"
        self.repository.put_object(storage_key, upload.content, upload.mime)
        updated = self.repository.update_material(material_id, {
            "storage_key": storage_key,
            "display_name": upload.display_name,
            "extension": upload.extension,
            "detected_mime": upload.mime,
            "size_bytes": upload.size_bytes,
            "sha256": upload.sha256,
            "updated_at": self.now().isoformat(),
        })
        self._audit_done(principal, "material.upload", material_id, {
            "size_bytes": upload.size_bytes, "extension": upload.extension, "sha256": upload.sha256,
        })
        return self._items([updated], True)[0]

    # ------------------------------------------------------------------ 내려받기
    def download(self, access_token: str, material_id: str) -> dict:
        principal, is_owner = self._member(access_token)
        row = self.repository.get_material(material_id)
        allowed = row is not None and self._visible(row, principal, is_owner) and bool(row.get("storage_key")) and (
            is_owner or row["visibility"] != "withdrawn"
        )
        if not allowed:
            if row is not None:
                self._audit(principal, "material.download", material_id, "denied", {})
            raise AuthzNotFoundError(NOT_FOUND)
        content = self.repository.get_object(row["storage_key"])
        if content is None:
            raise AuthzNotFoundError("파일을 찾을 수 없습니다. 오너에게 다시 올려 달라고 알려 주세요.")
        # 기록을 남기지 못하면 내려 주지 않는다 (누가 받았는지 추적할 수 있어야 한다)
        self._audit(principal, "material.download", material_id, "allowed", {})
        return {"file_name": row["display_name"], "mime": row["detected_mime"], "content": content}
