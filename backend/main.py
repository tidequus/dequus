import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.parse
import urllib.request

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

try:
    from spokes.workspace.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router
except ImportError:
    from backend.spokes.workspace.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router

try:
    from spokes.launcher.feature.adapter.inbound.api.v1.controller.feature_controller import router as feature_router
except ImportError:
    from backend.spokes.launcher.feature.adapter.inbound.api.v1.controller.feature_controller import router as feature_router

try:
    from spokes.launcher.contact.adapter.inbound.api.v1.controller.contact_controller import router as contact_router
    from spokes.launcher.contact.use_cases.service.contact_service import validate_contact_config
except ImportError:
    from backend.spokes.launcher.contact.adapter.inbound.api.v1.controller.contact_controller import router as contact_router
    from backend.spokes.launcher.contact.use_cases.service.contact_service import validate_contact_config

try:
    from shared.authz.adapter.inbound.api.v1.router.authz_router import request_token, require_owner_session
    from spokes.admin.mail.adapter.inbound.api.v1.controller.mail_controller import MAIL_ERRORS, raise_mail_http_error
    from spokes.admin.mail.adapter.inbound.api.v1.controller.mail_controller import router as mail_router
    from spokes.admin.mail.domain.model.mail_model import MailSendRequest, MailSendResponse
    from spokes.admin.mail.use_cases.interactors.mail_service import MailService
except ImportError:
    from backend.shared.authz.adapter.inbound.api.v1.router.authz_router import request_token, require_owner_session
    from backend.spokes.admin.mail.adapter.inbound.api.v1.controller.mail_controller import MAIL_ERRORS, raise_mail_http_error
    from backend.spokes.admin.mail.adapter.inbound.api.v1.controller.mail_controller import router as mail_router
    from backend.spokes.admin.mail.domain.model.mail_model import MailSendRequest, MailSendResponse
    from backend.spokes.admin.mail.use_cases.interactors.mail_service import MailService

try:
    from spokes.launcher.office.adapter.inbound.api.v1.controller.office_controller import router as office_router
except ImportError:
    from backend.spokes.launcher.office.adapter.inbound.api.v1.controller.office_controller import router as office_router

try:
    from spokes.workspace.seoul.adapter.inbound.api.v1.controller.crime_map_controller import router as crime_map_router
except ImportError:
    from backend.spokes.workspace.seoul.adapter.inbound.api.v1.controller.crime_map_controller import router as crime_map_router

try:
    from spokes.workspace.seoul.adapter.inbound.api.v1.controller.seoul_controller import router as seoul_router
except ImportError:
    from backend.spokes.workspace.seoul.adapter.inbound.api.v1.controller.seoul_controller import router as seoul_router

try:
    from shared.auth.adapter.inbound.api.v1.controller.auth_controller import router as auth_router
except ImportError:
    from backend.shared.auth.adapter.inbound.api.v1.controller.auth_controller import router as auth_router

try:
    from spokes.admin.mail.adapter.inbound.api.v1.controller.admin_controller import router as admin_router
except ImportError:
    from backend.spokes.admin.mail.adapter.inbound.api.v1.controller.admin_controller import router as admin_router

try:
    from spokes.hq.adapter.inbound.api.v1.router.hq_router import router as hq_router
except ImportError:
    from backend.spokes.hq.adapter.inbound.api.v1.router.hq_router import router as hq_router

try:
    from hub.orchestrator.adapter.inbound.api.orchestrator_router import router as orchestrator_router
except ImportError:
    from backend.hub.orchestrator.adapter.inbound.api.orchestrator_router import router as orchestrator_router

try:
    from spokes.office.adapter.inbound.api.v1.router.office_router import router as office_router
except ImportError:
    from backend.spokes.office.adapter.inbound.api.v1.router.office_router import router as office_router

try:
    from spokes.material.adapter.inbound.api.v1.router.material_router import router as material_router
except ImportError:
    from backend.spokes.material.adapter.inbound.api.v1.router.material_router import router as material_router


def load_env(path: Path) -> None:
    if not path.is_file():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_env(Path(__file__).with_name(".env"))
# 문의 메일 환경변수가 비어 있으면 서버를 시작하지 않고 어떤 값이 빠졌는지 알린다.
validate_contact_config()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

# API 문서(/docs, /redoc, /openapi.json)는 로컬 개발에서만 연다. Vercel 배포(VERCEL 환경변수가 있는 곳)에서는 끈다.
API_DOCS_ENABLED = not os.getenv("VERCEL")
app = FastAPI(
    docs_url="/docs" if API_DOCS_ENABLED else None,
    redoc_url="/redoc" if API_DOCS_ENABLED else None,
    openapi_url="/openapi.json" if API_DOCS_ENABLED else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "https://tidequus.com", "https://www.tidequus.com"],
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    # 공통 로그인 세션 쿠키(hq_session)를 주고받는다. 허용 출처를 위처럼 명시했을 때만 켤 수 있다.
    allow_credentials=True,
    # Authorization: 관리자 API(/mails)에 로그인 토큰을 보낸다. (공통 세션 쿠키로도 보낼 수 있다)
    allow_headers=["Content-Type", "Authorization"],
)
app.include_router(titanic_router)
app.include_router(feature_router)
app.include_router(contact_router)
app.include_router(mail_router)
app.include_router(office_router)
app.include_router(crime_map_router)
app.include_router(seoul_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(hq_router)
app.include_router(orchestrator_router)
app.include_router(office_router)
app.include_router(material_router)


class Question(BaseModel):
    question: str


class LoginRequest(BaseModel):
    email: str
    password: str

CAPITALS = {
"한국": "서울",
"대한민국": "서울",
"미국": "워싱턴 D.C.",
"일본": "도쿄",
"중국": "베이징",
}

PLANETS = {
"수성": "1번째",
"금성": "2번째",
"지구": "3번째",
"화성": "4번째",
"목성": "5번째",
"토성": "6번째",
"천왕성": "7번째",
"해왕성": "8번째",
}
# '한국 수도는 어디야?'와 같은 짧은 질문 형식만 받습니다.
CAPITAL_QUESTION = re.compile(
r"(대한민국|한국|미국|일본|중국)(?:\s*의)?\s*수도"
r"(?:\s*[는|은])?\s*(?:어디(?:야|예요|인가요|입니까|인지\s*알려\s*줘)?|"
r"뭐(?:야|예요|죠)?|알려\s*줘)?\s*[?!.]*"
)
# '수성은 어디야?'와 같은 짧은 질문 형식만 받습니다.
PLANET_QUESTION = re.compile(
r"(수성|금성|지구|화성|목성|토성|천왕성|해왕성)(?:\s*는|은)?\s*(?:어디(?:야|예요|인가요|입니까|인지\s*알려\s*줘)?|"
r"뭐(?:야|예요|죠)?|알려\s*줘)?\s*[?!.]*"
)


@app.post("/login")
def login(data: LoginRequest):
    email = data.email.strip()
    if not email or not data.password:
        raise HTTPException(status_code=400, detail="이메일과 비밀번호를 입력해 주세요.")

    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(status_code=500, detail="Supabase 설정이 누락되었습니다.")

    req = urllib.request.Request(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        data=json.dumps({"email": email, "password": data.password}).encode("utf-8"),
        headers={
            "apikey": SUPABASE_KEY,
            "Content-Type": "application/json",
            "User-Agent": "mini-claude-backend/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=10.0) as response:
            status_code = response.status
            body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        detail = "이메일 또는 비밀번호가 올바르지 않습니다."
        try:
            error_payload = json.loads(exc.read().decode("utf-8"))
            if error_payload.get("error_code") == "email_not_confirmed":
                detail = "이메일 인증이 완료되지 않았습니다."
        except (ValueError, UnicodeDecodeError):
            pass
        raise HTTPException(status_code=401, detail=detail) from exc
    except urllib.error.URLError as exc:
        raise HTTPException(status_code=502, detail="인증 서버에 연결할 수 없습니다.") from exc

    if status_code != 200:
        raise HTTPException(status_code=401, detail="이메일 또는 비밀번호가 올바르지 않습니다.")

    payload = json.loads(body)
    if not payload.get("access_token"):
        raise HTTPException(status_code=401, detail="Supabase 로그인 승인을 받지 못했습니다.")

    return {
        "ok": True,
        "access_token": payload["access_token"],
        "user": payload.get("user"),
    }


class GoogleSessionRequest(BaseModel):
    access_token: str = Field(min_length=1)


@app.get("/auth/google/login")
def google_login():
    if not SUPABASE_URL:
        raise HTTPException(status_code=500, detail="Supabase 설정이 누락되었습니다.")

    query = urllib.parse.urlencode({
        "provider": "google",
        "redirect_to": f"{FRONTEND_URL}/auth/callback",
    })
    return RedirectResponse(f"{SUPABASE_URL}/auth/v1/authorize?{query}")


@app.post("/auth/google/session")
def google_session(data: GoogleSessionRequest):
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(status_code=500, detail="Supabase 설정이 누락되었습니다.")

    req = urllib.request.Request(
        f"{SUPABASE_URL}/auth/v1/user",
        headers={
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {data.access_token}",
            "User-Agent": "mini-claude-backend/1.0",
        },
        method="GET",
    )

    try:
        with urllib.request.urlopen(req, timeout=10.0) as response:
            body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise HTTPException(status_code=401, detail="Google 로그인 정보가 유효하지 않습니다.") from exc
        raise HTTPException(status_code=502, detail="인증 서버에서 오류가 발생했습니다.") from exc
    except urllib.error.URLError as exc:
        raise HTTPException(status_code=502, detail="인증 서버에 연결할 수 없습니다.") from exc

    try:
        email = json.loads(body).get("email")
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=502, detail="인증 서버 응답을 해석할 수 없습니다.") from exc
    if not email:
        raise HTTPException(status_code=401, detail="Google 계정의 이메일을 확인할 수 없습니다.")

    return {"ok": True, "user": {"email": email}}

@app.post("/chat")
def chat(data: Question):
    match = PLANET_QUESTION.fullmatch(data.question.strip())
    if match:
        country = match.group(1)
        return {"answer": f"{PLANETS[country]}입니다."}

    return {"answer": "해당 정보가 없습니다."}

@app.post("/send-email", response_model=MailSendResponse, dependencies=[Depends(require_owner_session)])
def send_email(request: MailSendRequest, access_token: str = Depends(request_token)):
    """관리자 메일 쓰기: 메일 관리 화면에서 작성한 메일을 보낸다.

    입구는 다른 관리자 API와 같이 오너 역할(require_owner_session)로 먼저 막는다.

    관리자 확인, Resend 발송, Supabase 기록은 MailService.send_mail()이 맡는다.
    로그인 토큰은 Authorization 헤더 또는 공통 세션 쿠키에서 받는다 (쿠키일 때는 신뢰 출처만 허용).
    """
    try:
        return MailService().send_mail(access_token, request.to_email, request.subject, request.body)
    except MAIL_ERRORS as error:
        raise_mail_http_error(error)
