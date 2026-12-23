class AuthzError(Exception):
    """권한 기능 예외의 공통 부모. status_code는 라우터가 HTTP 상태로 쓴다."""

    status_code = 500


class AuthzValidationError(AuthzError):
    """요청 값이 규칙에 맞지 않음 (역할과 범위 불일치, 허용되지 않은 캐릭터 옵션 등)."""

    status_code = 400


class AuthzAuthError(AuthzError):
    """로그인 토큰이 없거나 유효하지 않음."""

    status_code = 401


class AuthzForbiddenError(AuthzError):
    """권한 없음. 존재를 알려도 되는 자원에만 쓴다."""

    status_code = 403


class AuthzNotFoundError(AuthzError):
    """없거나, 존재 자체를 알리면 안 되는 자원."""

    status_code = 404


class AuthzConflictError(AuthzError):
    """이미 사용된 초대처럼 현재 상태와 맞지 않는 요청."""

    status_code = 409


class AuthzConfigError(AuthzError):
    """서버 설정(환경변수) 누락."""

    status_code = 500


class AuthzStoreError(AuthzError):
    """Supabase 조회·저장 실패. 권한 판정이 불가능하므로 허용하지 않고 실패로 처리한다."""

    status_code = 503
