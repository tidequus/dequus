from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response

from ..schema.hq_schema import (
    AuditLogListResponse,
    CharacterAssignRequest,
    CharacterFigureUpdateRequest,
    CharacterNameResponse,
    CharacterNameUpdateRequest,
    CharacterSpec,
    FloorListResponse,
    InvitationAcceptRequest,
    InvitationAcceptResponse,
    InvitationCreateRequest,
    InvitationCreateResponse,
    InvitationListResponse,
    JobTitleResponse,
    JobTitleUpdateRequest,
    MeResponse,
    MemberJobTitleListResponse,
    MyCharacterUpdateRequest,
    OfficeCreateRequest,
    OfficeDetailResponse,
    OfficeItem,
    OfficeListResponse,
    OfficeUpdateRequest,
    OkResponse,
    PresenceListResponse,
    PresenceUpdateRequest,
    RoleAssignmentCreateRequest,
    RoleAssignmentItem,
    RoleAssignmentListResponse,
    SessionCreateRequest,
    SessionResponse,
    TeamFloorRemovalResponse,
    UUID_PATTERN,
)
from ......adapter.outbound.repositories.supabase_hq_repository import SupabaseHqRepository
from ......use_cases.interactor.hq_interactor import HqInteractor

try:
    from shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from shared.authz.adapter.inbound.api.v1.router.authz_router import (
        clear_session_cookie,
        request_token,
        require_trusted_origin,
        set_session_cookie,
    )
    from shared.authz.domain.entities.authz_error import AuthzError
except ImportError:
    from backend.shared.authz.adapter.outbound.repositories.supabase_authz_repository import SupabaseAuthzRepository
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import (
        clear_session_cookie,
        request_token,
        require_trusted_origin,
        set_session_cookie,
    )
    from backend.shared.authz.domain.entities.authz_error import AuthzError

# 라우터는 요청 검증, 유스케이스 호출, 예외 → HTTP 상태 변환만 한다.
router = APIRouter(prefix="/hq")
OFFICE_KEY = r"^[a-z0-9_]{2,50}$"


def interactor() -> HqInteractor:
    return HqInteractor(SupabaseHqRepository(), SupabaseAuthzRepository())


def http_error(error: AuthzError) -> HTTPException:
    return HTTPException(status_code=error.status_code, detail=str(error))


@router.post("/session", response_model=SessionResponse)
def create_session(request: SessionCreateRequest, http_request: Request, response: Response):
    require_trusted_origin(http_request)
    try:
        result = interactor().start_session(request.access_token)
    except AuthzError as error:
        raise http_error(error) from error
    set_session_cookie(response, http_request, request.access_token, result["expires_in"])
    return result


@router.delete("/session", response_model=OkResponse)
def delete_session(http_request: Request, response: Response):
    require_trusted_origin(http_request)
    clear_session_cookie(response, http_request)
    return {"ok": True}


@router.get("/me", response_model=MeResponse)
def get_me(access_token: str = Depends(request_token)):
    try:
        return interactor().get_me(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/floors", response_model=FloorListResponse)
def list_floors(access_token: str = Depends(request_token)):
    try:
        return interactor().list_floors(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/floors/{floor_number}/offices", response_model=OfficeListResponse)
def list_offices(floor_number: int, access_token: str = Depends(request_token)):
    if floor_number not in (1, 2, 3, 4, 5):
        raise HTTPException(status_code=404, detail="요청한 공간을 찾을 수 없습니다.")
    try:
        return interactor().list_offices(access_token, floor_number)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/offices/{office_key}", response_model=OfficeDetailResponse)
def get_office(office_key: str, access_token: str = Depends(request_token)):
    try:
        return interactor().get_office(access_token, office_key)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/offices", response_model=OfficeItem, status_code=201)
def create_office(request: OfficeCreateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().create_office(access_token, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.patch("/offices/{office_key}", response_model=OfficeItem)
def update_office(office_key: str, request: OfficeUpdateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().update_office(access_token, office_key, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/invitations", response_model=InvitationListResponse)
def list_invitations(access_token: str = Depends(request_token)):
    try:
        return interactor().list_invitations(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations", response_model=InvitationCreateResponse, status_code=201)
def create_invitation(request: InvitationCreateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().create_invitation(access_token, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/accept", response_model=InvitationAcceptResponse)
def accept_invitation(request: InvitationAcceptRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().accept_invitation(access_token, request.invite_token, request.display_name)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/{invitation_id}/approve", response_model=OkResponse)
def approve_invitation(invitation_id: str, access_token: str = Depends(request_token)):
    try:
        return interactor().approve_invitation(access_token, invitation_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/invitations/{invitation_id}/revoke", response_model=OkResponse)
def revoke_invitation(invitation_id: str, access_token: str = Depends(request_token)):
    try:
        return interactor().revoke_invitation(access_token, invitation_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/role-assignments", response_model=RoleAssignmentListResponse)
def list_role_assignments(office_key: str = Query(pattern=OFFICE_KEY), access_token: str = Depends(request_token)):
    try:
        return interactor().list_role_assignments(access_token, office_key)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/role-assignments", response_model=RoleAssignmentItem, status_code=201)
def create_role_assignment(request: RoleAssignmentCreateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().create_role_assignment(access_token, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/role-assignments/{assignment_id}/revoke", response_model=OkResponse)
def revoke_role_assignment(assignment_id: str, access_token: str = Depends(request_token)):
    try:
        return interactor().revoke_role_assignment(access_token, assignment_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/members/{user_id}/remove-from-team-floor", response_model=TeamFloorRemovalResponse)
def remove_from_team_floor(user_id: str = Path(pattern=UUID_PATTERN), access_token: str = Depends(request_token)):
    try:
        return interactor().remove_from_team_floor(access_token, user_id)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/me/character", response_model=CharacterSpec)
def update_my_character(request: MyCharacterUpdateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().update_my_character(access_token, request.base_key, request.layers.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/me/character-figure", response_model=CharacterSpec)
def set_my_figure(request: CharacterFigureUpdateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().set_my_figure(access_token, request.figure)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/me/character-name", response_model=CharacterNameResponse)
def set_my_character_name(request: CharacterNameUpdateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().set_my_character_name(access_token, request.character_name)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/members/{user_id}/character-name", response_model=CharacterNameResponse)
def set_member_character_name(request: CharacterNameUpdateRequest, user_id: str = Path(pattern=UUID_PATTERN), access_token: str = Depends(request_token)):
    try:
        return interactor().set_member_character_name(access_token, user_id, request.character_name)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/floors/{floor_number}/presence", response_model=PresenceListResponse)
def update_presence(request: PresenceUpdateRequest, floor_number: int = Path(ge=1, le=5), access_token: str = Depends(request_token)):
    try:
        return interactor().update_presence(access_token, floor_number, request.x, request.y)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/me/job-title", response_model=JobTitleResponse)
def set_my_job_title(request: JobTitleUpdateRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().set_my_job_title(access_token, request.job_title)
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/members", response_model=MemberJobTitleListResponse)
def list_members(access_token: str = Depends(request_token)):
    try:
        return interactor().list_members(access_token)
    except AuthzError as error:
        raise http_error(error) from error


@router.put("/members/{user_id}/job-title", response_model=JobTitleResponse)
def set_member_job_title(request: JobTitleUpdateRequest, user_id: str = Path(pattern=UUID_PATTERN), access_token: str = Depends(request_token)):
    try:
        return interactor().set_member_job_title(access_token, user_id, request.job_title)
    except AuthzError as error:
        raise http_error(error) from error


@router.post("/characters/assign", response_model=CharacterSpec)
def assign_character(request: CharacterAssignRequest, access_token: str = Depends(request_token)):
    try:
        return interactor().assign_character(access_token, request.model_dump())
    except AuthzError as error:
        raise http_error(error) from error


@router.get("/audit-logs", response_model=AuditLogListResponse)
def list_audit_logs(limit: int = Query(default=50, ge=1, le=200), access_token: str = Depends(request_token)):
    try:
        return interactor().list_audit_logs(access_token, limit)
    except AuthzError as error:
        raise http_error(error) from error
