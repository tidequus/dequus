from fastapi import APIRouter, Header, HTTPException, Query

from ..schema.hq_schema import (
    AuditLogListResponse,
    CharacterAssignRequest,
    CharacterSpec,
    FloorListResponse,
    InvitationAcceptRequest,
    InvitationAcceptResponse,
    InvitationCreateRequest,
    InvitationCreateResponse,
    InvitationListResponse,
    MeResponse,
    MyCharacterUpdateRequest,
    OfficeCreateRequest,
    OfficeDetailResponse,
    OfficeItem,
    OfficeListResponse,
    OfficeUpdateRequest,
    OkResponse,
    RoleAssignmentCreateRequest,
    RoleAssignmentItem,
    RoleAssignmentListResponse,
)
from ......adapter.outbound.repositories.supabase_hq_repository import SupabaseHqRepository
from ......use_cases.interactor.hq_interactor import HqInteractor

try:
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from shared.authz.domain.entities.authz_error import AuthzError
except ImportError:
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from backend.shared.authz.domain.entities.authz_error import AuthzError

# 라우터는 요청 검증, 유스케이스 호출, 예외 → HTTP 상태 변환만 한다.
router = APIRouter(prefix="/hq")
OFFICE_KEY = r"^[a-z0-9_]{2,50}$"


def interactor() -> HqInteractor:
    return HqInteractor(SupabaseHqRepository(), SupabaseAuthzRepository())


def bearer_token(authorization: str | None) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" else ""


def http_error(error: AuthzError) -> HTTPException:
    return HTTPException(status_code=error.status_code, detail=str(error))


@router.get("/me", response_model=MeResponse)
def get_me(authorization: str | None = Header(default=None)):
    try:
        return interactor().get_me(bearer_token(authorization))
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/floors", response_model=FloorListResponse)
def list_floors(authorization: str | None = Header(default=None)):
    try:
        return interactor().list_floors(bearer_token(authorization))
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/floors/{floor_number}/offices", response_model=OfficeListResponse)
def list_offices(floor_number: int, authorization: str | None = Header(default=None)):
    if floor_number not in (1, 2, 3, 4, 5):
        raise HTTPException(status_code=404, detail="요청한 공간을 찾을 수 없습니다.")
    try:
        return interactor().list_offices(bearer_token(authorization), floor_number)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/offices/{office_key}", response_model=OfficeDetailResponse)
def get_office(office_key: str, authorization: str | None = Header(default=None)):
    try:
        return interactor().get_office(bearer_token(authorization), office_key)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/offices", response_model=OfficeItem, status_code=201)
def create_office(request: OfficeCreateRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().create_office(bearer_token(authorization), request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.patch("/offices/{office_key}", response_model=OfficeItem)
def update_office(office_key: str, request: OfficeUpdateRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().update_office(bearer_token(authorization), office_key, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/invitations", response_model=InvitationListResponse)
def list_invitations(authorization: str | None = Header(default=None)):
    try:
        return interactor().list_invitations(bearer_token(authorization))
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations", response_model=InvitationCreateResponse, status_code=201)
def create_invitation(request: InvitationCreateRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().create_invitation(bearer_token(authorization), request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/accept", response_model=InvitationAcceptResponse)
def accept_invitation(request: InvitationAcceptRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().accept_invitation(bearer_token(authorization), request.invite_token, request.display_name)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/{invitation_id}/approve", response_model=OkResponse)
def approve_invitation(invitation_id: str, authorization: str | None = Header(default=None)):
    try:
        return interactor().approve_invitation(bearer_token(authorization), invitation_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/{invitation_id}/revoke", response_model=OkResponse)
def revoke_invitation(invitation_id: str, authorization: str | None = Header(default=None)):
    try:
        return interactor().revoke_invitation(bearer_token(authorization), invitation_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/role-assignments", response_model=RoleAssignmentListResponse)
def list_role_assignments(office_key: str = Query(pattern=OFFICE_KEY), authorization: str | None = Header(default=None)):
    try:
        return interactor().list_role_assignments(bearer_token(authorization), office_key)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/role-assignments", response_model=RoleAssignmentItem, status_code=201)
def create_role_assignment(request: RoleAssignmentCreateRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().create_role_assignment(bearer_token(authorization), request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/role-assignments/{assignment_id}/revoke", response_model=OkResponse)
def revoke_role_assignment(assignment_id: str, authorization: str | None = Header(default=None)):
    try:
        return interactor().revoke_role_assignment(bearer_token(authorization), assignment_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/me/character", response_model=CharacterSpec)
def update_my_character(request: MyCharacterUpdateRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().update_my_character(bearer_token(authorization), request.base_key, request.layers.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/characters/assign", response_model=CharacterSpec)
def assign_character(request: CharacterAssignRequest, authorization: str | None = Header(default=None)):
    try:
        return interactor().assign_character(bearer_token(authorization), request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/audit-logs", response_model=AuditLogListResponse)
def list_audit_logs(limit: int = Query(default=50, ge=1, le=200), authorization: str | None = Header(default=None)):
    try:
        return interactor().list_audit_logs(bearer_token(authorization), limit)
    except AuthzError as error:
        raise http_error(error) from error
