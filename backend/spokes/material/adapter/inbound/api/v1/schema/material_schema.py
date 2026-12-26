from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from ......domain.constants.material_constants import MaterialConstants as M

UUID_PATTERN = r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"


class MaterialCreateRequest(BaseModel):
    """오너가 새 자료(업무 맥락)를 만든다. 파일은 따로 붙인다. 공개 범위는 항상 비공개로 시작한다."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=M.TITLE_MAX)
    description: str = Field(default="", max_length=M.DESCRIPTION_MAX)
    work_area: str = Field(default="", max_length=M.WORK_AREA_MAX)
    guidance: str = Field(default="", max_length=M.GUIDANCE_MAX)


class MaterialUpdateRequest(BaseModel):
    """맥락을 고치거나 공개 범위를 바꾼다. 보내지 않은 항목은 그대로 둔다."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str | None = Field(default=None, max_length=M.TITLE_MAX)
    description: str | None = Field(default=None, max_length=M.DESCRIPTION_MAX)
    work_area: str | None = Field(default=None, max_length=M.WORK_AREA_MAX)
    guidance: str | None = Field(default=None, max_length=M.GUIDANCE_MAX)
    visibility: Literal["private", "team", "members", "withdrawn"] | None = None
    shared_with: list[str] | None = Field(default=None, max_length=M.MAX_RECIPIENTS)


class MaterialFileInfo(BaseModel):
    file_name: str
    extension: str
    size_bytes: int
    malware_scan: Literal["not_scanned"]


class MaterialRecipient(BaseModel):
    user_id: str
    character_name: str


class MaterialItem(BaseModel):
    material_id: str
    title: str
    description: str
    work_area: str
    guidance: str
    visibility: Literal["private", "team", "members", "withdrawn"]
    shared_with: list[MaterialRecipient]
    uploaded_by_name: str
    created_at: str
    updated_at: str
    file: MaterialFileInfo | None
    downloadable: bool


class MaterialListResponse(BaseModel):
    can_manage: bool
    items: list[MaterialItem]


class MaterialRecipientListResponse(BaseModel):
    items: list[MaterialRecipient]
