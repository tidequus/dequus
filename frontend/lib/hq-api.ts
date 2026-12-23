// 가상 본사(/hq) 백엔드 API 클라이언트. 응답 모양은 backend/spokes/hq/.../schema/hq_schema.py와 같아야 한다.
import { API_BASE_URL, ApiError } from "@/lib/api";
import type { HqRoleKey, OfficeType } from "@/components/hq/hq-types";

export type HqCharacter = {
  line: "official" | "simplified";
  base_key: "yongi" | "mari" | "dragon" | "horse";
  layers: Record<string, string>;
};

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
  display_name: string | null;
  roles: HqRoleSummary[];
  accessible_floors: number[];
  current_floor: number | null;
  character: HqCharacter | null;
};

export type HqFloor = { floor_number: number; floor_key: string; name: string; is_locked: boolean };

export type HqMember = {
  principal_type: "user" | "agent";
  display_name: string;
  job_title: string | null;
  character: HqCharacter | null;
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

async function hqRequest<T>(accessToken: string, path: string, init?: { method?: string; body?: object }): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
  if (init?.body) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API_BASE_URL}/hq${path}`, {
    method: init?.method ?? "GET",
    headers,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data: T & { detail?: unknown } = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, errorDetail(data.detail));
  return data;
}

/** 조회(GET). 화면 훅 useHqData가 쓴다. */
export function hqGet<T>(accessToken: string, path: string): Promise<T> {
  return hqRequest<T>(accessToken, path);
}

/** 변경 요청(POST·PATCH·PUT) */
export const hqApi = {
  createOffice: (token: string, body: HqOfficeCreate) => hqRequest<HqOffice>(token, "/offices", { method: "POST", body }),
  updateOffice: (token: string, officeKey: string, body: HqOfficeUpdate) =>
    hqRequest<HqOffice>(token, `/offices/${encodeURIComponent(officeKey)}`, { method: "PATCH", body }),
  createInvitation: (token: string, body: HqInvitationCreate) =>
    hqRequest<HqInvitationCreated>(token, "/invitations", { method: "POST", body }),
  approveInvitation: (token: string, invitationId: string) =>
    hqRequest<{ ok: boolean }>(token, `/invitations/${invitationId}/approve`, { method: "POST" }),
  revokeInvitation: (token: string, invitationId: string) =>
    hqRequest<{ ok: boolean }>(token, `/invitations/${invitationId}/revoke`, { method: "POST" }),
  acceptInvitation: (token: string, body: { invite_token: string; display_name: string }) =>
    hqRequest<HqInvitationAccepted>(token, "/invitations/accept", { method: "POST", body }),
  updateMyCharacter: (token: string, body: HqCharacterUpdate) =>
    hqRequest<HqCharacter>(token, "/me/character", { method: "PUT", body }),
};

/** 실패를 화면 문장으로. 403·404는 권한 문제로 본다. */
export function hqErrorMessage(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    if (caught.status === 401) return "로그인이 만료되었습니다. 다시 로그인해 주세요.";
    if (caught.status === 503) return "가상 본사 서버 설정이 아직 준비되지 않았습니다.";
    return caught.detail ?? fallback;
  }
  if (caught instanceof TypeError) return "백엔드에 연결할 수 없습니다.";
  return fallback;
}
