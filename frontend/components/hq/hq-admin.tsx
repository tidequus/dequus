"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Lock, Plus, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  hqApi,
  hqErrorMessage,
  type HqCharacterAssign,
  type HqFloor,
  type HqGrantableRole,
  type HqMe,
  type HqMemberJobTitle,
  type HqOffice,
  type HqOfficeList,
  type HqRoleAssignment,
} from "@/lib/hq-api";
import { HqLoginRequired, HqMessage, JobRoleSelect, OptionSelect } from "./hq-common";
import { OfficialCharacter } from "./official-character";
import { FLOOR_ACCENTS } from "./hq-floor-style";
import { HqManagement, OfficeCreateForm } from "./hq-management";
import { CHARACTER_OPTIONS, DEFAULT_CHARACTER, FLOOR_TITLES, HQ_FLOOR_NUMBERS, OFFICE_TYPE_LABELS, ROLE_LABELS, type SimplifiedCharacterSpec } from "./hq-types";
import { useHqData } from "./use-hq-data";

// /admin/hq: 가상 본사 관리. 층별 사무실 조회·추가·수정·비활성화, 구성원 배정·해제, 캐릭터 지정, 초대·감사 로그.
// 버튼을 보여 주는 것과 무관하게 모든 변경은 서버(/hq API)가 권한을 다시 확인하고 감사 로그를 남긴다.
export function HqAdmin() {
  const me = useHqData<HqMe>("/me");
  const floors = useHqData<{ items: HqFloor[] }>(me.data ? "/floors" : null);
  const [floorNumber, setFloorNumber] = useState(1);

  if (me.unauthorized || floors.unauthorized) return <HqLoginRequired next="/admin/hq" />;
  const loadError = me.error ?? floors.error;
  if (loadError) return <HqMessage tone="error">{loadError}</HqMessage>;
  if (!me.data || !floors.data) return <HqMessage>본사 정보를 불러오는 중입니다…</HqMessage>;

  const isOwner = me.data.roles.some((role) => role.role_key === "owner");
  const current = floors.data.items.find((floor) => floor.floor_number === floorNumber) ?? null;

  return (
    <div className="space-y-6">
      {isOwner && <OwnerCharacterBox me={me.data} onAssigned={me.reload} />}

      <nav aria-label="관리할 층" className="flex flex-wrap gap-2">
        {HQ_FLOOR_NUMBERS.map((number) => {
          const floor = floors.data?.items.find((item) => item.floor_number === number);
          const locked = floor?.is_locked ?? true;
          return (
            <Button
              key={number}
              type="button"
              variant={number === floorNumber ? "default" : "outline"}
              size="sm"
              aria-pressed={number === floorNumber}
              onClick={() => setFloorNumber(number)}
              style={number === floorNumber ? undefined : { borderColor: FLOOR_ACCENTS[number] }}
            >
              {number}F {FLOOR_TITLES[number]}
              {locked && <Lock aria-hidden="true" />}
            </Button>
          );
        })}
      </nav>

      {!current || current.is_locked ? (
        <HqMessage>이 층에 들어갈 권한이 없어 사무실을 표시하지 않습니다.</HqMessage>
      ) : (
        <FloorAdmin key={current.floor_number} floorNumber={current.floor_number} />
      )}

      {isOwner && <MemberJobTitleAdmin />}

      <section aria-label="초대와 감사 로그" className="space-y-3">
        <h2 className="text-xl font-black">초대 · 감사 로그</h2>
        <HqManagement isOwner={isOwner} />
      </section>
    </div>
  );
}

/** 오너 전용: 승인된 회원의 닉네임(이름표)과 업무 역할 정하기. 둘 다 표시용이며 층 권한(구성원 배정)은 바뀌지 않는다. 이메일은 보이지 않는다. */
function MemberJobTitleAdmin() {
  const members = useHqData<{ items: HqMemberJobTitle[] }>("/members");
  return (
    <section aria-label="회원 닉네임과 업무 역할" className="space-y-3 rounded-3xl border border-border bg-card/85 p-4 sm:p-5">
      <div>
        <h2 className="text-xl font-black">회원 닉네임 · 업무 역할</h2>
        <p className="text-sm text-muted-foreground break-keep">
          닉네임은 사무실 명패·캐릭터 이름표·회의 참석자·채팅에 보입니다. 업무 역할(Architect·DBA·Developer·Operator·Publisher)은 표시용이며, 들어갈 수 있는 층(권한)은 아래 구성원 배정으로만 바뀝니다.
        </p>
      </div>
      {members.error ? (
        <HqMessage tone="error">{members.error}</HqMessage>
      ) : !members.data ? (
        <HqMessage>회원 목록을 불러오는 중입니다…</HqMessage>
      ) : members.data.items.length === 0 ? (
        <HqMessage>회원이 없습니다.</HqMessage>
      ) : (
        <ul className="divide-y divide-border">
          {members.data.items.map((member) => (
            <MemberJobTitleRow key={`${member.user_id}|${member.character_name}|${member.job_title ?? ""}`} member={member} onSaved={members.reload} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MemberJobTitleRow({ member, onSaved }: { member: HqMemberJobTitle; onSaved: () => void }) {
  const [nickname, setNickname] = useState(member.character_name);
  const [jobTitle, setJobTitle] = useState<string | null>(member.job_title);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removed, setRemoved] = useState<string | null>(null);
  const nameId = `nickname-${member.user_id}`;
  const nameChanged = !member.is_me && nickname.trim() !== member.character_name;
  const roleChanged = jobTitle !== member.job_title;

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (nameChanged) await hqApi.setMemberCharacterName(member.user_id, { character_name: nickname.trim() });
      if (roleChanged) await hqApi.setMemberJobTitle(member.user_id, { job_title: jobTitle });
      onSaved();
    } catch (caught) {
      setError(hqErrorMessage(caught, "회원 정보를 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  // 3층에서 내보내기: 두 번 눌러야 실행된다. 서버가 오너인지 다시 확인하고 배정마다 감사 로그를 남긴다
  const removeFromTeamFloor = async () => {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    setSaving(true);
    setError(null);
    setRemoved(null);
    try {
      const result = await hqApi.removeFromTeamFloor(member.user_id);
      setRemoved(`3층 배정 ${result.revoked_count}건을 회수했습니다.`);
    } catch (caught) {
      setError(hqErrorMessage(caught, "3층 배정을 회수하지 못했습니다."));
    } finally {
      setConfirmRemove(false);
      setSaving(false);
    }
  };

  return (
    <li className="py-3">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={nameId}>닉네임{member.is_me && " (나 · 고정)"}</Label>
          <Input id={nameId} value={nickname} maxLength={12} disabled={member.is_me} onChange={(event) => setNickname(event.target.value)} autoComplete="off" className="w-40" />
        </div>
        <div className="w-44">
          <JobRoleSelect id={`job-title-${member.user_id}`} label="업무 역할" value={jobTitle} onChange={setJobTitle} />
        </div>
        <Button type="submit" variant="outline" size="sm" disabled={saving || (!nameChanged && !roleChanged)}>
          {saving ? "저장 중…" : "저장"}
        </Button>
        {!member.is_me && (
          <Button type="button" variant={confirmRemove ? "destructive" : "outline"} size="sm" disabled={saving} onClick={removeFromTeamFloor}>
            <UserMinus aria-hidden="true" /> {confirmRemove ? "한 번 더 누르면 3층에서 내보냅니다" : "3층에서 내보내기"}
          </Button>
        )}
      </form>
      {removed && (
        <p role="status" className="mt-1 text-sm text-muted-foreground">
          {removed}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

function FloorAdmin({ floorNumber }: { floorNumber: number }) {
  const list = useHqData<HqOfficeList>(`/floors/${floorNumber}/offices`);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (list.error) return <HqMessage tone="error">{list.error}</HqMessage>;
  if (!list.data) return <HqMessage>사무실을 불러오는 중입니다…</HqMessage>;
  const data = list.data;
  const selected = data.items.find((office) => office.office_key === selectedKey) ?? null;

  return (
    <div className="space-y-4">
      {data.can_manage ? (
        <div className="space-y-3">
          <Button type="button" variant="outline" size="sm" onClick={() => setCreating((value) => !value)}>
            <Plus aria-hidden="true" />
            {creating ? "사무실 추가 닫기" : "사무실·부서·팀 추가"}
          </Button>
          {creating && (
            <OfficeCreateForm
              floorNumber={floorNumber}
              onCreated={() => {
                setCreating(false);
                list.reload();
              }}
            />
          )}
        </div>
      ) : (
        <HqMessage>이 층은 조회만 할 수 있습니다. 관리 권한은 서버가 판정합니다.</HqMessage>
      )}

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ul aria-label="사무실 목록" className="space-y-2">
          {data.items.length === 0 && <li className="text-sm text-muted-foreground">아직 이 층에 사무실이 없습니다.</li>}
          {data.items.map((office) => (
            <li key={office.office_key}>
              <button
                type="button"
                onClick={() => setSelectedKey(office.office_key)}
                aria-pressed={selected?.office_key === office.office_key}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
                  selected?.office_key === office.office_key && "ring-3 ring-ring/50",
                  !office.is_active && "opacity-60",
                )}
              >
                <Building2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{office.name}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {OFFICE_TYPE_LABELS[office.office_type]} · {office.office_key}
                    {!office.is_active && " · 비활성"}
                  </span>
                </span>
                {office.is_locked && <Lock aria-hidden="true" className="size-4 shrink-0" />}
              </button>
            </li>
          ))}
        </ul>

        {selected ? (
          <OfficeAdmin key={selected.office_key} office={selected} canManage={data.can_manage} onChanged={list.reload} />
        ) : (
          <HqMessage>왼쪽에서 사무실을 고르면 정보 수정, 구성원 배정, 캐릭터 지정을 할 수 있습니다.</HqMessage>
        )}
      </div>
    </div>
  );
}

/** 입력이 비어 있으면 그 항목은 보내지 않는다 (서버는 보내지 않은 항목을 바꾸지 않는다) */
function numberField<K extends string>(key: K, value: string): Partial<Record<K, number>> {
  const trimmed = value.trim();
  return trimmed === "" ? {} : ({ [key]: Number(trimmed) } as Partial<Record<K, number>>);
}

function OfficeAdmin({ office, canManage, onChanged }: { office: HqOffice; canManage: boolean; onChanged: () => void }) {
  const [name, setName] = useState(office.name);
  const [capacity, setCapacity] = useState(office.capacity?.toString() ?? "");
  const [guestCapacity, setGuestCapacity] = useState(office.guest_capacity?.toString() ?? "");
  const [sortOrder, setSortOrder] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(done);
      onChanged();
    } catch (caught) {
      setError(hqErrorMessage(caught, "저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run(
      () =>
        hqApi.updateOffice(office.office_key, {
          name: name.trim(),
          ...numberField("capacity", capacity),
          ...numberField("guest_capacity", guestCapacity),
          ...numberField("sort_order", sortOrder),
        }),
      "사무실 정보를 저장했습니다.",
    );
  };

  return (
    <div className="space-y-4">
      <section aria-label={`${office.name} 정보 수정`} className="space-y-3 rounded-3xl border border-border bg-card/85 p-4 sm:p-5">
        <h2 className="text-lg font-black">{office.name}</h2>
        {canManage ? (
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="office-name">이름</Label>
              <Input id="office-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={40} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="office-capacity">정원</Label>
              <Input id="office-capacity" type="number" min={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="office-guest">외부인 정원</Label>
              <Input id="office-guest" type="number" min={0} value={guestCapacity} onChange={(event) => setGuestCapacity(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="office-sort">표시 순서 (바꿀 때만 입력)</Label>
              <Input id="office-sort" type="number" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={saving}>
                저장
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() =>
                  void run(
                    () => hqApi.updateOffice(office.office_key, { is_active: !office.is_active }),
                    office.is_active ? "사무실을 비활성화했습니다." : "사무실을 다시 열었습니다.",
                  )
                }
              >
                {office.is_active ? "비활성화" : "다시 열기"}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            정원 {office.capacity ?? "제한 없음"} · 외부인 {office.guest_capacity ?? "제한 없음"}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      </section>

      <AssignmentAdmin office={office} />
    </div>
  );
}

const GRANTABLE_ROLES: { value: HqGrantableRole; label: string }[] = (
  ["team_member", "team_leader", "department_manager", "education_member", "external_guest", "ai_agent"] as const
).map((value) => ({ value, label: ROLE_LABELS[value] }));

const PRINCIPAL_TYPES = [
  { value: "user", label: "사람" },
  { value: "agent", label: "AI 에이전트" },
] as const;

const AGENT_ACTIONS = ["enter", "view", "create", "update", "download"] as const;

function AssignmentAdmin({ office }: { office: HqOffice }) {
  const assignments = useHqData<{ items: HqRoleAssignment[] }>(`/role-assignments?office_key=${encodeURIComponent(office.office_key)}`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const revoke = async (assignmentId: string) => {
    setBusy(true);
    setError(null);
    try {
      await hqApi.revokeRoleAssignment(assignmentId);
      assignments.reload();
    } catch (caught) {
      setError(hqErrorMessage(caught, "배정을 해제하지 못했습니다."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="구성원 배정" className="space-y-3 rounded-3xl border border-border bg-card/85 p-4 sm:p-5">
      <h3 className="text-lg font-black">구성원 배정</h3>
      {assignments.error ? (
        <HqMessage tone="error">{assignments.error}</HqMessage>
      ) : !assignments.data ? (
        <p className="text-sm text-muted-foreground">배정을 불러오는 중입니다…</p>
      ) : assignments.data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">이 사무실에 배정된 구성원이 없습니다.</p>
      ) : (
        <ul className="space-y-2">
          {assignments.data.items.map((item) => (
            <AssignmentRow key={item.assignment_id} item={item} busy={busy} onRevoke={() => void revoke(item.assignment_id)} />
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <GrantForm officeKey={office.office_key} onGranted={assignments.reload} />
    </section>
  );
}

function AssignmentRow({ item, busy, onRevoke }: { item: HqRoleAssignment; busy: boolean; onRevoke: () => void }) {
  const [editingCharacter, setEditingCharacter] = useState(false);
  return (
    <li className="space-y-2 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold">{item.character_name ?? "이름 없음"}</span>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold">{ROLE_LABELS[item.role_key]}</span>
        {item.principal_type === "agent" && <span className="text-[11px] text-muted-foreground">AI · {item.allowed_actions.join(", ")}</span>}
        {item.expires_at && <span className="text-[11px] text-muted-foreground">만료 {new Date(item.expires_at).toLocaleDateString("ko-KR")}</span>}
        <span className="ml-auto flex gap-1.5">
          <Button type="button" size="xs" variant="outline" onClick={() => setEditingCharacter((value) => !value)}>
            {editingCharacter ? "닫기" : "캐릭터 지정"}
          </Button>
          <Button type="button" size="xs" variant="outline" disabled={busy} onClick={onRevoke}>
            <UserMinus aria-hidden="true" />
            해제
          </Button>
        </span>
      </div>
      {editingCharacter && <CharacterAssignForm principalType={item.principal_type} principalId={item.principal_id} />}
    </li>
  );
}

function GrantForm({ officeKey, onGranted }: { officeKey: string; onGranted: () => void }) {
  const [principalType, setPrincipalType] = useState<"user" | "agent">("user");
  const [principalId, setPrincipalId] = useState("");
  const [roleKey, setRoleKey] = useState<HqGrantableRole>("team_member");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hqApi.createRoleAssignment({
        principal_type: principalType,
        principal_id: principalId.trim(),
        role_key: roleKey,
        scope_type: "office",
        scope_floor: null,
        scope_office_key: officeKey,
        allowed_actions: roleKey === "ai_agent" ? [...AGENT_ACTIONS.slice(0, 2)] : null,
        expires_at: null,
      });
      setPrincipalId("");
      onGranted();
    } catch (caught) {
      setError(hqErrorMessage(caught, "배정하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label="구성원 배정 추가" className="space-y-3 border-t border-border pt-3">
      <p className="text-xs text-muted-foreground break-keep">
        새 사람은 보통 초대(아래)로 들어옵니다. 이미 가입한 계정의 ID(UUID)를 알면 여기서 바로 배정할 수 있습니다. 오너 권한은 화면에서 줄 수 없습니다.
      </p>
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr_10rem_auto] sm:items-end">
        <OptionSelect id="grant-type" label="대상" value={principalType} options={PRINCIPAL_TYPES} onChange={setPrincipalType} />
        <div className="space-y-1.5">
          <Label htmlFor="grant-id">계정 ID (UUID)</Label>
          <Input id="grant-id" value={principalId} onChange={(event) => setPrincipalId(event.target.value)} required autoComplete="off" />
        </div>
        <OptionSelect id="grant-role" label="역할" value={roleKey} options={GRANTABLE_ROLES} onChange={setRoleKey} />
        <Button type="submit" disabled={saving}>
          배정
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

const CHARACTER_LINES = [
  { value: "simplified", label: "단순화 캐릭터" },
  { value: "official", label: "공식 캐릭터 (오너만)" },
] as const;

const OFFICIAL_BASES = [
  { value: "yongi", label: "용이" },
  { value: "mari", label: "마리" },
] as const;

/**
 * 오너 전용 "내 캐릭터": 오너(나)는 공식 캐릭터 용이만 쓴다. 종류 선택 없이 용이만 지정한다.
 * 저장은 기존 지정 API(POST /hq/characters/assign)를 쓰고, 서버가 오너 본인인지 다시 확인한다.
 */
function OwnerCharacterBox({ me, onAssigned }: { me: HqMe; onAssigned: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isAssigned = me.character?.line === "official" && me.character.base_key === "yongi";

  const assignYongi = async () => {
    setSaving(true);
    setError(null);
    try {
      await hqApi.assignCharacter({ principal_type: "user", principal_id: me.principal_id, line: "official", base_key: "yongi", layers: null });
      onAssigned();
    } catch (caught) {
      setError(hqErrorMessage(caught, "용이를 지정하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="내 캐릭터" className="flex flex-wrap items-center gap-4 rounded-3xl border border-border bg-card/85 p-4 sm:p-5">
      <OfficialCharacter art={{ which: "yongi", pose: "front" }} className="w-20 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="text-lg font-black">내 캐릭터</h2>
        <p className="text-sm text-muted-foreground break-keep">오너(나)는 공식 캐릭터 용이를 씁니다.</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      {isAssigned ? (
        <span className="rounded-full bg-secondary px-3 py-1.5 text-sm font-black">지정됨</span>
      ) : (
        <Button type="button" onClick={() => void assignYongi()} disabled={saving}>
          {saving ? "지정 중…" : "지정"}
        </Button>
      )}
    </section>
  );
}

function CharacterAssignForm({ principalType, principalId }: { principalType: "user" | "agent"; principalId: string }) {
  const [line, setLine] = useState<"simplified" | "official">("simplified");
  const [official, setOfficial] = useState<"yongi" | "mari">("yongi");
  const [spec, setSpec] = useState<SimplifiedCharacterSpec>(DEFAULT_CHARACTER);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    const body: HqCharacterAssign =
      line === "official"
        ? { principal_type: principalType, principal_id: principalId, line, base_key: official, layers: null }
        : {
            principal_type: principalType,
            principal_id: principalId,
            line,
            base_key: spec.base_key,
            layers: { color_variant: spec.color_variant, expression: spec.expression, accessory: spec.accessory, prop: spec.prop },
          };
    try {
      await hqApi.assignCharacter(body);
      setNotice("캐릭터를 지정했습니다.");
    } catch (caught) {
      setError(hqErrorMessage(caught, "캐릭터를 지정하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  const id = principalId.slice(0, 8);
  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/50 p-3 sm:grid-cols-4">
      <OptionSelect id={`line-${id}`} label="종류" value={line} options={CHARACTER_LINES} onChange={setLine} />
      {line === "official" ? (
        <OptionSelect id={`official-${id}`} label="공식 캐릭터" value={official} options={OFFICIAL_BASES} onChange={setOfficial} />
      ) : (
        <>
          <OptionSelect id={`base-${id}`} label="캐릭터" value={spec.base_key} options={CHARACTER_OPTIONS.base_key} onChange={(base_key) => setSpec({ ...spec, base_key })} />
          <OptionSelect id={`color-${id}`} label="이름표 색" value={spec.color_variant} options={CHARACTER_OPTIONS.color_variant} onChange={(color_variant) => setSpec({ ...spec, color_variant })} />
          <OptionSelect id={`face-${id}`} label="표정" value={spec.expression} options={CHARACTER_OPTIONS.expression_choices} onChange={(expression) => setSpec({ ...spec, expression })} />
        </>
      )}
      <div className="col-span-full flex items-center gap-3">
        <Button type="button" size="sm" onClick={() => void save()} disabled={saving}>
          지정
        </Button>
        {notice && <span className="text-xs text-muted-foreground">{notice}</span>}
        {error && (
          <span role="alert" className="text-xs text-destructive">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}

export function HqAdminBackLink() {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href="/admin">
        <ArrowLeft aria-hidden="true" />
        관리자 화면으로
      </Link>
    </Button>
  );
}
