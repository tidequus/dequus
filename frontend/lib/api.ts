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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const data: T & { detail?: string } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.detail);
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

// key는 백엔드 TitanicService.extract_train_data()의 summary 키와 일치해야 한다.
// (backend/syntax/titanic/service/titanic_service.py)
export type TitanicSummary = {
  count: number;
  test_count: number;
  survivor_count: number;
  survival_rate: number;
};

export function sendChat(question: string): Promise<ChatResponse> {
  return postJson<ChatResponse>("/chat", { question });
}

export function login(email: string, password: string): Promise<LoginResponse> {
  return postJson<LoginResponse>("/login", { email, password });
}

export function getTitanicSummary(): Promise<TitanicSummary> {
  return request<TitanicSummary>("/titanic");
}
