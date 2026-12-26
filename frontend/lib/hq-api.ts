// 가상 본사(/hq) 백엔드 API 클라이언트. 응답 모양은 backend/spokes/hq/.../schema/hq_schema.py와 같아야 한다.
import { ApiError, GOOGLE_LOGIN_URL, sessionApiBase } from "@/lib/api";
import type { HqRoleKey, OfficeType } from "@/components/hq/hq-types";

export type HqCharacter = {
  line: "official" | "simplified";
  base_key: "yongi" | "mari" | "dragon" | "horse";
  layers: Record<string, string>;
};

/** 회원·팀원이 고르는 공식 캐릭터 그림. 저장값은 character.layers.figure, 없으면 마리 */
export type HqMemberFigure = "mari" | "dragon";

export type HqRoleSummary = {
  assignment_id: string;
  role_key: HqRoleKey;
  scope_type: "global" | "floor" | "office";
  scope_floor: number | null;
  scope_office_key: string | null;
  scope_office_name: string | null;
  expires_at: string | null;
};

export type HqMe = {
  principal_id: string;
  has_profile: boolean;
  status: "active" | "suspended" | "left" | "none";
  /** 본인에게만 내려오는 실명(초대 수락 때 적은 이름). 다른 사람에게는 보이지 않는다 */
  display_name: string | null;
  /** 내 캐릭터 이름(이름표). 비어 있으면 다른 사람에게는 "회원 N"으로 보인다 */
  character_name: string | null;
  /** 담당 역할(profiles.job_title). 이름표 아래 작은 글씨로만 쓰고, 층 권한(roles)과는 관계없다 */
  job_title: string | null;
  roles: HqRoleSummary[];
  accessible_floors: number[];
  current_floor: number | null;
  /** 서버 판정: 기존 관리자 화면(/admin)에 들어갈 수 있는가 (오너 또는 관리자 배정) */
  can_access_admin: boolean;
  character: HqCharacter | null;
};

/** 같은 층 다른 접속자 (최근 10초 안에 위치를 보낸 사람). 실명·이메일·user_id는 오지 않는다 */
export type HqPresence = {
  presence_id: string;
  character_name: string;
  job_title: string | null;
  character: HqCharacter | null;
  is_owner: boolean;
  x: number;
  y: number;
};

/** 오너의 담당 역할 관리용 회원 (실명·이메일 없음) */
export type HqMemberJobTitle = { user_id: string; character_name: string; job_title: string | null; is_me: boolean };

/** 업무 역할 다섯 가지 (서버 HqConstants.JOB_ROLES와 같다). 시스템 권한과는 관계없는 표시용이며, 목록 검사는 서버가 한다 */
export const JOB_ROLES = ["Architect", "DBA", "Developer", "Operator", "Publisher"] as const;

export type HqFloor = { floor_number: number; floor_key: string; name: string; is_locked: boolean };

export type HqMember = {
  principal_type: "user" | "agent";
  /** 이름표: 캐릭터 이름, 없으면 "회원 N" (에이전트는 에이전트 이름). 실명·이메일은 오지 않는다 */
  character_name: string;
  job_title: string | null;
  character: HqCharacter | null;
  /** 보는 사람 본인인지 (걷는 방에서는 본인이 걸어 다니므로 자리에서 뺀다) */
  is_me: boolean;
  /** 서버가 확인한 오너인지 (공식 용이·왕관은 이 값으로만 보여 준다) */
  is_owner: boolean;
};

export type HqOffice = {
  office_key: string;
  floor_number: number;
  name: string;
  office_type: OfficeType;
  is_active: boolean;
  is_locked: boolean;
  capacity: number | null;
  guest_capacity: number | null;
  member_count: number | null;
  member_preview: HqMember[];
};

export type HqOfficeList = { floor_number: number; can_manage: boolean; items: HqOffice[] };
export type HqOfficeDetail = { office: HqOffice; members: HqMember[] };

export type HqOfficeCreate = {
  floor_number: number;
  office_key: string;
  name: string;
  office_type: OfficeType;
  capacity: number | null;
  guest_capacity: number | null;
  sort_order: number;
};

export type HqOfficeUpdate = {
  name?: string;
  capacity?: number;
  guest_capacity?: number;
  is_active?: boolean;
  sort_order?: number;
};

export type HqInvitableRole = "department_manager" | "team_leader" | "team_member" | "education_member" | "external_guest";

export type HqInvitationCreate = {
  email: string | null;
  role_key: HqInvitableRole;
  scope_type: "floor" | "office";
  scope_floor: number | null;
  scope_office_key: string | null;
  link_valid_hours: number;
  max_uses: number;
};

export type HqInvitationCreated = {
  invitation_id: string;
  status: "pending" | "pending_approval";
  invite_token: string;
  link_expires_at: string;
};

export type HqInvitation = {
  invitation_id: string;
  email: string | null;
  role_key: HqInvitableRole;
  scope_type: "floor" | "office";
  scope_floor: number | null;
  scope_office_key: string | null;
  status: "pending_approval" | "pending" | "accepted" | "revoked" | "expired";
  max_uses: number;
  use_count: number;
  link_expires_at: string;
  access_expires_at: string | null;
  created_at: string;
  can_approve: boolean;
};

export type HqInvitationAccepted = { role_key: HqInvitableRole; scope_floor: number | null; scope_office_key: string | null };

export type HqAuditLog = {
  audit_id: number;
  occurred_at: string;
  actor_type: string;
  actor_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  floor_number: number | null;
  result: string;
  detail: Record<string, unknown>;
};

export type HqRoleAssignment = {
  assignment_id: string;
  principal_type: "user" | "agent";
  principal_id: string;
  character_name: string | null;
  role_key: HqRoleKey;
  scope_type: "global" | "floor" | "office";
  scope_floor: number | null;
  scope_office_key: string | null;
  allowed_actions: string[];
  starts_at: string | null;
  expires_at: string | null;
};

export type HqGrantableRole = Exclude<HqRoleKey, "owner">;

export type HqRoleAssignmentCreate = {
  principal_type: "user" | "agent";
  principal_id: string;
  role_key: HqGrantableRole;
  scope_type: "global" | "floor" | "office";
  scope_floor: number | null;
  scope_office_key: string | null;
  allowed_actions: string[] | null;
  expires_at: string | null;
};

export type HqCharacterAssign = {
  principal_type: "user" | "agent";
  principal_id: string;
  line: "official" | "simplified";
  base_key: "yongi" | "mari" | "dragon" | "horse";
  layers: { color_variant: string; expression: string; accessory: string; prop: string } | null;
};

export type HqCharacterUpdate = {
  base_key: "dragon" | "horse";
  layers: { color_variant: string; expression: string; accessory: string; prop: string };
};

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

// 로그인은 httpOnly 세션 쿠키(hq_session)로 유지한다. 브라우저 자바스크립트는 토큰을 저장하지 않고,
// 모든 요청에 credentials: "include"로 쿠키만 실어 보낸다.
async function hqRequest<T>(path: string, init?: { method?: string; body?: object }): Promise<T> {
  const response = await fetch(`${sessionApiBase()}/hq${path}`, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    credentials: "include",
    cache: "no-store",
  });
  const data: T & { detail?: unknown } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, errorDetail(data.detail));
  return data;
}

/** 조회(GET). 화면 훅 useHqData가 쓴다. */
export function hqGet<T>(path: string): Promise<T> {
  return hqRequest<T>(path);
}

/** 로그인 직후 받은 토큰을 백엔드에 넘겨 가상 본사 세션 쿠키를 만든다. */
export function startHqSession(accessToken: string): Promise<{ ok: boolean; expires_in: number }> {
  return hqRequest("/session", { method: "POST", body: { access_token: accessToken } });
}

/** 세션 쿠키를 지운다 (로그아웃). */
export function endHqSession(): Promise<{ ok: boolean }> {
  return hqRequest("/session", { method: "DELETE" });
}

/** 변경 요청(POST·PATCH·PUT) */
export const hqApi = {
  createOffice: (body: HqOfficeCreate) => hqRequest<HqOffice>("/offices", { method: "POST", body }),
  updateOffice: (officeKey: string, body: HqOfficeUpdate) =>
    hqRequest<HqOffice>(`/offices/${encodeURIComponent(officeKey)}`, { method: "PATCH", body }),
  createInvitation: (body: HqInvitationCreate) => hqRequest<HqInvitationCreated>("/invitations", { method: "POST", body }),
  approveInvitation: (invitationId: string) =>
    hqRequest<{ ok: boolean }>(`/invitations/${encodeURIComponent(invitationId)}/approve`, { method: "POST" }),
  revokeInvitation: (invitationId: string) =>
    hqRequest<{ ok: boolean }>(`/invitations/${encodeURIComponent(invitationId)}/revoke`, { method: "POST" }),
  acceptInvitation: (body: { invite_token: string; display_name: string }) =>
    hqRequest<HqInvitationAccepted>("/invitations/accept", { method: "POST", body }),
  createRoleAssignment: (body: HqRoleAssignmentCreate) => hqRequest<HqRoleAssignment>("/role-assignments", { method: "POST", body }),
  revokeRoleAssignment: (assignmentId: string) =>
    hqRequest<{ ok: boolean }>(`/role-assignments/${encodeURIComponent(assignmentId)}/revoke`, { method: "POST" }),
  updateMyCharacter: (body: HqCharacterUpdate) => hqRequest<HqCharacter>("/me/character", { method: "PUT", body }),
  assignCharacter: (body: HqCharacterAssign) => hqRequest<HqCharacter>("/characters/assign", { method: "POST", body }),
  /** 회원 본인의 캐릭터 그림(공식 마리 / 공식 용, 장식 없음). 대상은 언제나 로그인한 본인이고 오너는 403이다 */
  setMyFigure: (body: { figure: HqMemberFigure }) => hqRequest<HqCharacter>("/me/character-figure", { method: "PUT", body }),
  updatePresence: (floorNumber: number, body: { x: number; y: number }) =>
    hqRequest<{ items: HqPresence[] }>(`/floors/${floorNumber}/presence`, { method: "POST", body }),
  setMyJobTitle: (body: { job_title: string | null }) => hqRequest<{ job_title: string | null }>("/me/job-title", { method: "PUT", body }),
  setMemberJobTitle: (userId: string, body: { job_title: string | null }) =>
    hqRequest<{ job_title: string | null }>(`/members/${encodeURIComponent(userId)}/job-title`, { method: "PUT", body }),
  setMemberCharacterName: (userId: string, body: { character_name: string }) =>
    hqRequest<{ character_name: string }>(`/members/${encodeURIComponent(userId)}/character-name`, { method: "PUT", body }),
  /** 오너 전용: 그 회원의 3층 배정을 모두 회수한다 (회의 기록·감사 로그·다른 층 권한은 그대로) */
  removeFromTeamFloor: (userId: string) =>
    hqRequest<{ revoked_count: number }>(`/members/${encodeURIComponent(userId)}/remove-from-team-floor`, { method: "POST" }),
};

// ---------------------------------------------------------------- 3층 업무 자료 (backend/spokes/material/.../material_schema.py와 같은 모양)
export type HqMaterialVisibility = "private" | "team" | "members" | "withdrawn";
export type HqMaterialRecipient = { user_id: string; character_name: string };
export type HqMaterialFile = { file_name: string; extension: string; size_bytes: number; malware_scan: "not_scanned" };
export type HqMaterial = {
  material_id: string;
  title: string;
  description: string;
  work_area: string;
  guidance: string;
  visibility: HqMaterialVisibility;
  shared_with: HqMaterialRecipient[];
  uploaded_by_name: string;
  created_at: string;
  updated_at: string;
  file: HqMaterialFile | null;
  downloadable: boolean;
};
export type HqMaterialList = { can_manage: boolean; items: HqMaterial[] };
export type HqMaterialCreate = { title: string; description: string; work_area: string; guidance: string };
export type HqMaterialUpdate = Partial<HqMaterialCreate> & { visibility?: HqMaterialVisibility; shared_with?: string[] };

/** 3층 업무 자료. 오너인지·공유받았는지는 서버가 매 요청 판정한다 (화면은 결과만 보여 준다). */
export const materialApi = {
  list: () => hqRequest<HqMaterialList>("/materials"),
  recipients: () => hqRequest<{ items: HqMaterialRecipient[] }>("/materials/recipients"),
  create: (body: HqMaterialCreate) => hqRequest<HqMaterial>("/materials", { method: "POST", body }),
  update: (materialId: string, body: HqMaterialUpdate) =>
    hqRequest<HqMaterial>(`/materials/${encodeURIComponent(materialId)}`, { method: "PATCH", body }),
  /** 파일 한 개를 원본 바이트로 보낸다. 진행률을 보여 주려고 XMLHttpRequest를 쓴다 */
  upload: (materialId: string, file: File, onProgress: (percent: number) => void) =>
    new Promise<HqMaterial>((resolve, reject) => {
      const request = new XMLHttpRequest();
      const query = new URLSearchParams({ filename: file.name });
      request.open("PUT", `${sessionApiBase()}/hq/materials/${encodeURIComponent(materialId)}/file?${query.toString()}`);
      request.withCredentials = true;
      request.setRequestHeader("Content-Type", "application/octet-stream");
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
      request.onload = () => {
        let data: { detail?: unknown } = {};
        try {
          data = JSON.parse(request.responseText) as { detail?: unknown };
        } catch {
          data = {};
        }
        if (request.status >= 200 && request.status < 300) resolve(data as HqMaterial);
        else reject(new ApiError(request.status, errorDetail(data.detail)));
      };
      request.onerror = () => reject(new TypeError("network"));
      request.send(file);
    }),
  /** 내려받기: 서버가 다시 권한을 확인한 뒤 보낸 파일을 브라우저 저장으로 넘긴다 (화면에서 열지 않는다) */
  download: async (materialId: string): Promise<Blob> => {
    const response = await fetch(`${sessionApiBase()}/hq/materials/${encodeURIComponent(materialId)}/download`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!response.ok) {
      const data: { detail?: unknown } = await response.json().catch(() => ({}));
      throw new ApiError(response.status, errorDetail(data.detail));
    }
    return response.blob();
  },
};

/** 실패를 화면 문장으로. */
export function hqErrorMessage(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    if (caught.status === 401) return "로그인이 필요하거나 만료되었습니다. 다시 로그인해 주세요.";
    if (caught.status === 503) return "본사 서버 설정이 아직 준비되지 않았습니다.";
    return caught.detail ?? fallback;
  }
  if (caught instanceof TypeError) return "백엔드에 연결할 수 없습니다.";
  return fallback;
}

/** 401이면 로그인하지 않은 상태로 본다 (오류가 아니라 로그인 안내를 보여 준다). */
export function isUnauthorized(caught: unknown): boolean {
  return caught instanceof ApiError && caught.status === 401;
}

// ---------------------------------------------------------------- 로그인 후 돌아갈 곳
// 로그인하러 갔다가 돌아올 주소. 다른 사이트로 보내지 않도록 /hq, /hq/1~5만 허용한다.
// 로그인 뒤에는 누구든 본사(/hq)로 가고, 관리자 화면(/admin)은 오너가 /hq의 링크로 연다.
const LOGIN_NEXT_KEY = "hq_login_next";
const SAFE_NEXT = /^\/hq(\/[1-5])?$/;

export function isSafeHqPath(path: string | null): path is string {
  return path !== null && SAFE_NEXT.test(path);
}

export function rememberLoginNext(path: string | null): void {
  if (isSafeHqPath(path)) window.sessionStorage.setItem(LOGIN_NEXT_KEY, path);
  else window.sessionStorage.removeItem(LOGIN_NEXT_KEY);
}

export function takeLoginNext(): string | null {
  const path = window.sessionStorage.getItem(LOGIN_NEXT_KEY);
  window.sessionStorage.removeItem(LOGIN_NEXT_KEY);
  return isSafeHqPath(path) ? path : null;
}

/** 기존 Google 로그인(백엔드 /auth/google/login)을 시작하고, 끝나면 next(/hq…)로 돌아오게 한다. */
export function startGoogleLogin(next: string): void {
  rememberLoginNext(next);
  window.location.assign(GOOGLE_LOGIN_URL);
}

// ---- 가상 사무실 실시간 싱크 (WebSocket /ws/office/{층}). 모양은 backend/spokes/office/.../presenter/office_presenter.py와 같아야 한다.
/** 3층 채팅 채널: team은 3층 전체, meeting은 회의실 안에 있는 사람만 */
export type OfficeChatChannel = "team" | "meeting";

/** 실시간 싱크 접속자: 3층 의자 번호(앉지 않았으면 null) */
export type OfficeMember = HqPresence & { seat: number | null };

/** 채팅 한 줄. body는 일반 글자로만 보여 준다 */
export type OfficeChat = { message_id: string; presence_id: string; character_name: string; body: string; created_at: string };

/** 3층 개인 사무실 하나: 방 번호(1~5), 사무실 이름(오너가 만든 사무실, 없으면 null), 내가 들어갈 수 있는가 */
/** 3층 방: name은 오너가 만든 사무실 이름, occupant는 명패에 올릴 사람의 닉네임 (없으면 null) */
export type OfficeRoom = { room: number; name: string | null; allowed: boolean; occupant: string | null };

export type OfficeServerEvent =
  | {
      type: "snapshot";
      me: string;
      /** 3층 내 사무실 방 번호. 배정이 없으면 null */
      home_room: number | null;
      /** 내가 걸을 수 있는 칸들 [왼쪽, 위, 오른쪽, 아래]. 비어 있으면 방 전체 */
      areas: [number, number, number, number][];
      start: { x: number; y: number } | null;
      rooms: OfficeRoom[];
      members: OfficeMember[];
      /** 팀 공용 채팅 최근 기록 */
      chats: OfficeChat[];
      /** 회의실 안에 있는 사람의 presence_id */
      meeting_members: string[];
      /** 서버가 확인한 오너인가 (오너 관리 버튼을 보여 줄지만 정한다. 실제 허용은 서버가 매번 다시 확인한다) */
      is_owner: boolean;
      /** 오너가 회의실을 잠갔는가 (잠기면 오너가 아닌 사람은 새로 들어갈 수 없다) */
      meeting_locked: boolean;
    }
  | { type: "joined"; member: OfficeMember }
  | { type: "moved"; presence_id: string; x: number; y: number }
  | { type: "left"; presence_id: string }
  | { type: "seated"; presence_id: string; seat: number }
  | { type: "stood"; presence_id: string }
  | { type: "chat"; channel: OfficeChatChannel; message: OfficeChat }
  | { type: "meeting_members"; presence_ids: string[] }
  /** 나에게만: 회의실에 들어감(최근 회의실 채팅)·나감 */
  | { type: "meeting"; inside: boolean; chats: OfficeChat[] }
  | { type: "meeting_lock"; locked: boolean }
  /** 나에게만: 이동이 거부되어 서버가 마지막으로 받아들인 자리로 되돌린다 */
  | { type: "correction"; x: number; y: number }
  | { type: "error"; detail: string };

/** 층 싱크 소켓 주소. 공통 세션 쿠키가 실리도록 sessionApiBase()와 같은 호스트를 쓴다 */
export function officeSocketUrl(floorNumber: number): string {
  return `${sessionApiBase().replace(/^http/, "ws")}/ws/office/${floorNumber}`;
}
