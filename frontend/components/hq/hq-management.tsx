"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  hqApi,
  hqErrorMessage,
  type HqAuditLog,
  type HqInvitableRole,
  type HqInvitation,
  type HqInvitationCreated,
} from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";
import { HqMessage, OptionSelect } from "./hq-common";
import { OFFICE_TYPE_LABELS, OFFICE_TYPES_BY_FLOOR, ROLE_LABELS, type OfficeType } from "./hq-types";
import { useHqData } from "./use-hq-data";

// 4층 경영 관리: 초대 발급·승인·취소와 (오너만) 감사 로그. 실제 허용 여부는 모두 서버가 다시 판정한다.

const INVITABLE_ROLES: { value: HqInvitableRole; label: string }[] = (
  ["external_guest", "education_member", "team_member", "team_leader", "department_manager"] as const
).map((value) => ({ value, label: ROLE_LABELS[value] }));

const SCOPE_TYPES = [
  { value: "office", label: "사무실" },
  { value: "floor", label: "층 전체" },
] as const;

const FLOOR_OPTIONS = (["1", "2", "3", "4"] as const).map((value) => ({ value, label: `${value}층` }));

const INVITATION_STATUS: Record<HqInvitation["status"], string> = {
  pending_approval: "승인 대기",
  pending: "사용 가능",
  accepted: "사용 완료",
  revoked: "취소됨",
  expired: "만료",
};

function formatTime(value: string): string {
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

export function HqManagement({ isOwner }: { isOwner: boolean }) {
  return (
    <div className="space-y-5">
      <InvitationSection />
      {isOwner && <AuditLogSection />}
    </div>
  );
}

function InvitationSection() {
  const token = useAppStore((state) => state.accessToken);
  const invitations = useHqData<{ items: HqInvitation[] }>(token, "/invitations");
  const [actionError, setActionError] = useState<string | null>(null);

  const act = async (run: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await run();
      invitations.reload();
    } catch (caught) {
      setActionError(hqErrorMessage(caught, "요청을 처리하지 못했습니다."));
    }
  };

  return (
    <section aria-label="초대 관리" className="space-y-4 rounded-3xl border border-border bg-card/80 p-4 sm:p-5">
      <h2 className="text-lg font-black">초대 관리</h2>
      <InvitationCreateForm onCreated={invitations.reload} />
      {actionError && <HqMessage tone="error">{actionError}</HqMessage>}
      {invitations.error ? (
        <HqMessage tone="error">{invitations.error}</HqMessage>
      ) : !invitations.data ? (
        <p className="text-sm text-muted-foreground">초대 목록을 불러오는 중입니다…</p>
      ) : invitations.data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">볼 수 있는 초대가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {invitations.data.items.map((item) => (
            <li key={item.invitation_id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <span className="font-bold">{ROLE_LABELS[item.role_key]}</span>
              <span className="text-muted-foreground">
                {item.scope_type === "floor" ? `${item.scope_floor}층` : item.scope_office_key}
                {item.email ? ` · ${item.email}` : ""}
              </span>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold">{INVITATION_STATUS[item.status]}</span>
              <span className="text-xs text-muted-foreground">
                {item.use_count}/{item.max_uses}회 · 링크 만료 {formatTime(item.link_expires_at)}
              </span>
              <span className="ml-auto flex gap-1.5">
                {item.can_approve && (
                  <Button type="button" size="xs" onClick={() => act(() => hqApi.approveInvitation(token, item.invitation_id))}>
                    승인
                  </Button>
                )}
                {(item.status === "pending" || item.status === "pending_approval") && (
                  <Button type="button" size="xs" variant="outline" onClick={() => act(() => hqApi.revokeInvitation(token, item.invitation_id))}>
                    취소
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InvitationCreateForm({ onCreated }: { onCreated: () => void }) {
  const token = useAppStore((state) => state.accessToken);
  const [roleKey, setRoleKey] = useState<HqInvitableRole>("external_guest");
  const [scopeType, setScopeType] = useState<"office" | "floor">("office");
  const [scopeFloor, setScopeFloor] = useState<(typeof FLOOR_OPTIONS)[number]["value"]>("1");
  const [officeKey, setOfficeKey] = useState("welcome_lounge");
  const [email, setEmail] = useState("");
  const [created, setCreated] = useState<HqInvitationCreated | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setCreated(null);
    setCopied(false);
    try {
      const result = await hqApi.createInvitation(token, {
        email: email.trim() || null,
        role_key: roleKey,
        scope_type: scopeType,
        scope_floor: scopeType === "floor" ? Number(scopeFloor) : null,
        scope_office_key: scopeType === "office" ? officeKey.trim() : null,
        link_valid_hours: 72,
        max_uses: 1,
      });
      setCreated(result);
      onCreated();
    } catch (caught) {
      setError(hqErrorMessage(caught, "초대를 만들지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <OptionSelect id="invite-role" label="역할" value={roleKey} options={INVITABLE_ROLES} onChange={setRoleKey} />
        <OptionSelect id="invite-scope" label="범위" value={scopeType} options={SCOPE_TYPES} onChange={setScopeType} />
        {scopeType === "floor" ? (
          <OptionSelect id="invite-floor" label="층" value={scopeFloor} options={FLOOR_OPTIONS} onChange={setScopeFloor} />
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="invite-office">사무실 키</Label>
            <Input id="invite-office" value={officeKey} onChange={(event) => setOfficeKey(event.target.value)} pattern="[a-z0-9_]{2,50}" required />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="invite-email">받는 사람 이메일 (선택)</Label>
          <Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">이메일을 적으면 그 계정으로 로그인한 사람만 수락할 수 있습니다. 코드는 72시간, 1회 사용할 수 있습니다.</p>
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? "만드는 중…" : "초대 코드 만들기"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {created && (
        <div className="space-y-2 rounded-xl bg-secondary/60 p-3 text-sm">
          <p className="font-bold">
            초대 코드가 만들어졌습니다 ({created.status === "pending_approval" ? "승인 후 사용 가능" : "바로 사용 가능"}). 이 코드는 지금 한 번만 보입니다.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={created.invite_token} aria-label="초대 코드" className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard
                  .writeText(created.invite_token)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false));
              }}
            >
              <Copy aria-hidden="true" />
              {copied ? "복사됨" : "복사"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

function AuditLogSection() {
  const token = useAppStore((state) => state.accessToken);
  const logs = useHqData<{ items: HqAuditLog[] }>(token, "/audit-logs?limit=50");
  return (
    <section aria-label="감사 로그" className="space-y-3 rounded-3xl border border-border bg-card/80 p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black">감사 로그 (최근 50건)</h2>
        <Button type="button" variant="ghost" size="sm" onClick={logs.reload}>
          새로고침
        </Button>
      </div>
      {logs.error ? (
        <HqMessage tone="error">{logs.error}</HqMessage>
      ) : !logs.data ? (
        <p className="text-sm text-muted-foreground">불러오는 중입니다…</p>
      ) : logs.data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">기록이 없습니다.</p>
      ) : (
        <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-2xl border border-border text-sm">
          {logs.data.items.map((log) => (
            <li key={log.audit_id} className="flex flex-wrap gap-x-3 gap-y-1 p-3">
              <span className="text-xs text-muted-foreground">{formatTime(log.occurred_at)}</span>
              <span className="font-mono text-xs font-bold">{log.action}</span>
              <span className={log.result === "allowed" ? "text-xs" : "text-xs font-bold text-destructive"}>{log.result}</span>
              {log.floor_number !== null && <span className="text-xs text-muted-foreground">{log.floor_number}층</span>}
              <span className="text-xs text-muted-foreground">{log.actor_type}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function OfficeCreateForm({ floorNumber, onCreated }: { floorNumber: number; onCreated: () => void }) {
  const token = useAppStore((state) => state.accessToken);
  const types = OFFICE_TYPES_BY_FLOOR[floorNumber] ?? [];
  const typeOptions = types.map((value) => ({ value, label: OFFICE_TYPE_LABELS[value] }));
  const [officeType, setOfficeType] = useState<OfficeType>(types[0] ?? "lounge");
  const [officeKey, setOfficeKey] = useState("");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hqApi.createOffice(token, {
        floor_number: floorNumber,
        office_key: officeKey.trim(),
        name: name.trim(),
        office_type: officeType,
        capacity: capacity ? Number(capacity) : null,
        guest_capacity: null,
        sort_order: 0,
      });
      onCreated();
    } catch (caught) {
      setError(hqErrorMessage(caught, "사무실을 만들지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label="사무실 추가" className="space-y-3 rounded-2xl border border-border bg-card/80 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <OptionSelect id="office-type" label="종류" value={officeType} options={typeOptions} onChange={setOfficeType} />
        <div className="space-y-1.5">
          <Label htmlFor="office-key">사무실 키 (영문 소문자·숫자·_)</Label>
          <Input id="office-key" value={officeKey} onChange={(event) => setOfficeKey(event.target.value)} pattern="[a-z0-9_]{2,50}" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="office-name">이름</Label>
          <Input id="office-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="office-capacity">정원 (선택)</Label>
          <Input id="office-capacity" type="number" min={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? "만드는 중…" : "만들기"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
