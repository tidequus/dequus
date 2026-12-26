// 백엔드(FastAPI) 기본 주소. 배포 환경에서는 NEXT_PUBLIC_API_URL로 지정한다.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://api.tidequus.com"
    : "http://127.0.0.1:8080");

// 백엔드가 실패(4xx/5xx)를 응답한 경우. 네트워크 오류와 구분하기 위해 사용한다.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail?: string
  ) {
    super(detail ?? `요청 실패 (${status})`);
    this.name = "ApiError";
  }
}

// 실패 응답의 detail을 화면에 보일 문장으로 꺼낸다.
// FastAPI 입력 검증 실패(422)는 [{ msg: "Value error, …" }] 목록이라 첫 메시지만 쓴다.
function errorDetail(detail: unknown): string | undefined {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const first: unknown = detail[0];
    if (first && typeof first === "object" && "msg" in first && typeof first.msg === "string") {
      return first.msg.replace(/^Value error, /, "");
    }
  }
  return undefined;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const data: T & { detail?: unknown } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, errorDetail(data.detail));
  return data;
}

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1"];

/**
 * 공통 로그인 세션 쿠키(hq_session)를 싣는 요청의 API 주소.
 * 로컬 개발에서 페이지는 localhost(Google 로그인이 돌아오는 주소)인데 API가 127.0.0.1이면 브라우저는 둘을
 * 서로 다른 사이트로 보아 SameSite=Lax 쿠키를 싣지 않는다. 둘 다 루프백 주소일 때만 호스트 이름을 페이지와 맞춘다.
 * 운영 주소(www.tidequus.com ↔ api.tidequus.com)에는 영향이 없다.
 */
export function sessionApiBase(): string {
  if (typeof window === "undefined") return API_BASE_URL;
  const api = new URL(API_BASE_URL);
  const pageHost = window.location.hostname;
  if (api.hostname === pageHost || !LOOPBACK_HOSTS.includes(api.hostname) || !LOOPBACK_HOSTS.includes(pageHost)) return API_BASE_URL;
  api.hostname = pageHost;
  return `${api.origin}${api.pathname}`.replace(/\/$/, "");
}

// 로그인이 필요한 API 요청. 공통 세션 쿠키를 함께 보낸다 (토큰은 자바스크립트가 읽지 않는다).
async function sessionRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${sessionApiBase()}${path}`, { ...init, credentials: "include", cache: "no-store" });
  const data: T & { detail?: unknown } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, errorDetail(data.detail));
  return data;
}

function postJson<T>(path: string, body: object): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// --- API 계약: backend/main.py 응답 구조와 일치해야 한다. ---

export type ChatResponse = { answer: string };

export type LoginUser = { email?: string };

export type LoginResponse = {
  ok?: boolean;
  access_token?: string;
  user?: LoginUser | null;
  detail?: string;
};

// backend/main.py의 POST /auth/google/session 응답과 일치해야 한다.
export type GoogleSessionResponse = {
  ok: boolean;
  user: LoginUser;
};

// key는 백엔드 TitanicService.extract_train_data()의 summary 키와 일치해야 한다.
// (backend/titanic/service/extract_service.py)
export type TitanicSummary = {
  count: number;
  test_count: number;
  survivor_count: number;
  survival_rate: number;
};

// 아래 타이타닉 전처리 타입은 백엔드 Pydantic 모델과 일치해야 한다.
// (backend/titanic/controller/titanic_controller.py)
export type MethodOption = { value: string; label: string };

export type MeasurementScale = "nominal" | "ordinal" | "interval" | "ratio";

export type FeatureProfile = {
  key: string;
  column_name: string;
  korean_name: string;
  data_type: "integer" | "float" | "string";
  scale: MeasurementScale;
  is_target: boolean;
  recommended: boolean;
  missing_count: number | null;
  missing_rate: number | null;
  outlier_count: number | null;
  outlier_lower: number | null;
  outlier_upper: number | null;
  default_method: string | null;
  method_options: MethodOption[];
};

export type FeatureProfileResponse = {
  original_features: FeatureProfile[];
  derived_features: FeatureProfile[];
};

export type PclassScale = "ordinal" | "nominal";

export type PreprocessRequest = {
  columns: { key: string; method: string }[];
  pclass_scale: PclassScale;
};

export type PreprocessedColumn = {
  key: string;
  column_name: string;
  korean_name: string;
  missing_count: number;
};

export type PreprocessResponse = {
  row_count: number;
  dropped_row_count: number;
  columns: PreprocessedColumn[];
  preview_rows: Record<string, string | number | null>[];
};

// 모델 학습·예측 타입은 backend/titanic/model/processing_model.py와 일치해야 한다.
export type ModelScore = {
  name: string;
  accuracy: number;
  accuracy_std: number;
  f1: number;
  roc_auc: number;
};

export type BaselineScore = {
  name: string;
  accuracy: number;
  f1: number | null;
  roc_auc: number | null;
};

export type PredictionCount = {
  strategy_name: string;
  survivor_count: number;
  death_count: number;
};

export type ModelScoresResponse = {
  train_count: number;
  test_count: number;
  feature_count: number;
  survivor_count: number;
  death_count: number;
  scores: ModelScore[];
  baselines: BaselineScore[];
  prediction_counts: PredictionCount[];
};

export type PredictedPassenger = {
  passenger_id: number;
  name: string;
  survived: 0 | 1;
};

export type PredictionResponse = {
  strategy_name: string;
  total_count: number;
  survivor_count: number;
  death_count: number;
  survival_rate: number;
  preview_rows: PredictedPassenger[];
};

export type PassengerPredictionRequest = {
  gender: "male" | "female";
  age: number;
  pclass: 1 | 2 | 3;
};

export type PassengerPredictionResponse = {
  strategy_name: string;
  survived: 0 | 1;
};

// backend/launcher/feature/controller/feature_controller.py의 UploadFileResponse와 일치해야 한다.
export type UploadFileResponse = {
  file_name: string;
  size_bytes: number;
  row_count: number;
  column_count: number;
  columns: string[];
  preview_rows: (string | null)[][];
};

// backend/seoul/model/crime_map_model.py의 CrimeMapResponse와 일치해야 한다.
export type CrimeMapMetricKey = "crime" | "crime_per_10k" | "arrest" | "cctv" | "population";

export type CrimeMapMetric = { key: CrimeMapMetricKey; label: string };

export type CrimeMapDistrict = {
  name: string;
  name_eng: string;
  crime: number;
  crime_per_10k: number;
  arrest: number;
  cctv: number;
  population: number;
  /** 지표 key별 5분위 단계 (0 = 낮음 ~ 4 = 높음) */
  levels: Record<CrimeMapMetricKey, number>;
  /** GeoJSON Polygon 좌표: [ring][point] = [longitude, latitude] */
  rings: number[][][];
};

export type PoliceStation = { district: string; latitude: number; longitude: number };

export type CrimeMapResponse = {
  metrics: CrimeMapMetric[];
  districts: CrimeMapDistrict[];
  police_stations: PoliceStation[];
};

// backend/seoul/model/seoul_session_model.py와 일치해야 한다.
export type AllocationStrategy =
  | "equal"
  | "proportional"
  | "weighted"
  | "greedy"
  | "integer_programming"
  | "genetic";

/** 시뮬레이션 설정 화면의 상태값 묶음. 전송 버튼으로 보낸다. */
export type SeoulSessionRequest = {
  year: number;
  target_count: number;
  min_per_district: number;
  max_per_district: number;
  strategy: AllocationStrategy;
};

export type DistrictAllocation = {
  district: string;
  current_cctv: number;
  added_cctv: number;
  /** 검거율 % (검거 ÷ 범죄 × 100) */
  current_arrest_rate: number;
  expected_arrest_rate: number;
};

export type SeoulSessionResponse = {
  ok: boolean;
  year: number;
  strategy: AllocationStrategy;
  strategy_label: string;
  strategy_description: string;
  target_count: number;
  district_count: number;
  min_total: number;
  max_total: number;
  average_per_district: number;
  /** 효과 모델 검거율 = a + b·ln(인구 1만 명당 CCTV)의 b와 상관계수 */
  model_coefficient: number;
  model_correlation: number;
  current_arrest_rate: number;
  expected_arrest_rate: number;
  allocations: DistrictAllocation[];
};

// backend/launcher/office/model/office_model.py와 일치해야 한다.
export type OfficeColor = "orange" | "violet" | "emerald" | "blue" | "coral" | "pink" | "amber";

export type OfficeAgent = { key: string; name: string };

export type OfficeDepartment = {
  key: string;
  name: string;
  color: OfficeColor;
  agents: OfficeAgent[];
};

export type OfficeResponse = {
  title: string;
  motto: string;
  summary: {
    commander_count: number;
    department_count: number;
    agent_count: number;
    infrastructure_count: number;
  };
  commander: { name: string; description: string };
  /** 화면 배치 순서: 위 3개, 가운데 줄 왼쪽·오른쪽, 아래 왼쪽·오른쪽 */
  departments: OfficeDepartment[];
  infrastructure: { key: string; name: string; technology: string }[];
};

// backend/launcher/mail/model/mail_model.py와 일치해야 한다.
export type MailItem = {
  id: number;
  /** inbound = 방문자 문의, outbound = 관리자가 보낸 메일 */
  direction: "inbound" | "outbound";
  from_email: string;
  to_email: string;
  reply_to_email: string | null;
  subject: string;
  body: string;
  attachment_names: string[];
  created_at: string;
};

export type MailListResponse = {
  items: MailItem[];
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
};

export type MailSendRequest = { to_email: string; subject: string; body: string };

export type MailSendResponse = { ok: boolean; message_id: string };

/** 주소록: users 테이블의 회원 한 명 */
export type UserItem = {
  id: number;
  name: string | null;
  email: string | null;
  team: string | null;
  role: string | null;
  last_login_at: string | null;
  created_at: string;
};

export type UserListResponse = { items: UserItem[]; total_count: number };

// backend/launcher/contact/model/contact_model.py와 일치해야 한다.
export type ContactAttachment = { file_name: string; content_base64: string };

export type ContactRequest = {
  reply_email: string;
  message: string;
  attachments: ContactAttachment[];
};

export type ContactResponse = { ok: boolean; message_id: string };

export function sendChat(question: string): Promise<ChatResponse> {
  return postJson<ChatResponse>("/chat", { question });
}

export function login(email: string, password: string): Promise<LoginResponse> {
  return postJson<LoginResponse>("/login", { email, password });
}

// Google 로그인 시작 주소. 백엔드가 Supabase 인증 화면으로 리디렉션한다.
export const GOOGLE_LOGIN_URL = `${API_BASE_URL}/auth/google/login`;

export function verifyGoogleSession(
  accessToken: string
): Promise<GoogleSessionResponse> {
  return postJson<GoogleSessionResponse>("/auth/google/session", {
    access_token: accessToken,
  });
}

export function getTitanicSummary(): Promise<TitanicSummary> {
  return request<TitanicSummary>("/titanic");
}

export function getTitanicFeatures(): Promise<FeatureProfileResponse> {
  return request<FeatureProfileResponse>("/titanic/features");
}

export function getTitanicModelScores(): Promise<ModelScoresResponse> {
  return request<ModelScoresResponse>("/titanic/model-scores");
}

export function getTitanicPredictions(): Promise<PredictionResponse> {
  return request<PredictionResponse>("/titanic/predictions");
}

export function predictPassenger(
  body: PassengerPredictionRequest
): Promise<PassengerPredictionResponse> {
  return postJson<PassengerPredictionResponse>("/titanic/predict", body);
}

// 파일을 저장하지 않고 미리보기만 받는다. 응답 구조는 업로드와 같다.
// 미리보기·업로드는 오너 전용이라 공통 세션 쿠키를 싣는다. 로그인·권한·크기(4MB) 검사는 서버가 한다.
export function previewFile(file: File): Promise<UploadFileResponse> {
  return sessionRequest<UploadFileResponse>(
    `/feature/preview?file_name=${encodeURIComponent(file.name)}`,
    {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    }
  );
}

export function uploadFile(file: File): Promise<UploadFileResponse> {
  return sessionRequest<UploadFileResponse>(
    `/feature/upload?file_name=${encodeURIComponent(file.name)}`,
    {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    }
  );
}

export function preprocessTitanic(
  body: PreprocessRequest
): Promise<PreprocessResponse> {
  return postJson<PreprocessResponse>("/titanic/preprocess", body);
}

export function getSeoulCrimeMap(): Promise<CrimeMapResponse> {
  return request<CrimeMapResponse>("/seoul/crime-map");
}

// 메모리 토큰이 있으면 기존처럼 Bearer로도 보낸다(호환). 없으면 공통 세션 쿠키만으로 인증한다.
function authHeaders(accessToken: string): Record<string, string> {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export function getMails(accessToken: string, page: number): Promise<MailListResponse> {
  return sessionRequest<MailListResponse>(`/mails?page=${page}`, { headers: authHeaders(accessToken) });
}

// 주소록 화면 → GET /mails/users
export function getUsers(accessToken: string): Promise<UserListResponse> {
  return sessionRequest<UserListResponse>("/mails/users", { headers: authHeaders(accessToken) });
}

// 메일 관리 화면의 메일 쓰기 → backend/main.py의 POST /send-email
export function sendMail(accessToken: string, body: MailSendRequest): Promise<MailSendResponse> {
  return sessionRequest<MailSendResponse>("/send-email", {
    method: "POST",
    headers: { ...authHeaders(accessToken), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getOffice(): Promise<OfficeResponse> {
  return request<OfficeResponse>("/office");
}

export function sendContact(body: ContactRequest): Promise<ContactResponse> {
  return postJson<ContactResponse>("/contact", body);
}

export function sendSeoulSession(body: SeoulSessionRequest): Promise<SeoulSessionResponse> {
  return postJson<SeoulSessionResponse>("/seoul/session", body);
}
