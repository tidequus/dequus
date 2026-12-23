"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hqApi, hqErrorMessage, type HqCharacter, type HqMe } from "@/lib/hq-api";
import { HqCharacterView, HqNameTag, OptionSelect, toSimplifiedSpec } from "./hq-common";
import { CHARACTER_OPTIONS, DEFAULT_CHARACTER, NAME_TAG_COLORS, ROLE_LABELS, type SimplifiedCharacterSpec } from "./hq-types";
import { SimplifiedCharacter } from "./simplified-character";

// 내 정보 카드(캐릭터 고르기 포함)와 초대 수락 양식. 건물 화면(/hq/map, hq-map.tsx)에서 쓴다.
function roleText(role: HqMe["roles"][number]): string {
  const where =
    role.scope_type === "global"
      ? "전체"
      : role.scope_type === "floor"
        ? `${role.scope_floor}층`
        : (role.scope_office_name ?? role.scope_office_key ?? "사무실");
  return `${ROLE_LABELS[role.role_key]} · ${where}`;
}

export function MyCard({ me, onSaved }: { me: HqMe; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const isOfficial = me.character?.line === "official";
  // 오너는 공식 캐릭터 용이를 쓴다. 회원용 고르기는 숨기고 본사 관리에서 용이를 지정하도록 안내한다.
  const isOwner = me.roles.some((role) => role.role_key === "owner");
  const canPickSimplified = !isOfficial && !isOwner;
  return (
    <section aria-label="내 정보" className="space-y-4 rounded-3xl border border-border bg-card/80 p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <HqCharacterView character={me.character} label="내 캐릭터" className="size-20 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-lg font-black">{me.display_name ?? "이름 없음"}</p>
          <p className="text-xs text-muted-foreground">
            이름표: <span className="font-bold text-foreground">{isOwner ? "용이" : (me.character_name ?? "아직 없음 (다른 회원에게는 번호로 보여요)")}</span>
          </p>
          {me.status !== "active" && <p className="text-xs font-bold text-destructive">계정 상태: {me.status}</p>}
          <ul className="flex flex-wrap gap-1.5">
            {me.roles.length === 0 ? (
              <li className="text-xs text-muted-foreground">유효한 권한이 없습니다.</li>
            ) : (
              me.roles.map((role) => (
                <li key={role.assignment_id} className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold">
                  {roleText(role)}
                </li>
              ))
            )}
          </ul>
        </div>
        {/* 공식 캐릭터(오너·AI 에이전트)는 오너가 배정한 그림을 그대로 쓴다. 회원용 고르기 화면은 보이지 않는다. */}
        {canPickSimplified && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing((value) => !value)}>
            {editing ? "닫기" : "캐릭터 고르기"}
          </Button>
        )}
      </div>
      {isOwner && !isOfficial && (
        <Link
          href="/admin/hq"
          className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-ring/60 bg-secondary/50 px-3 py-2 text-sm font-bold transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <span className="break-keep">본사 관리(/admin/hq)에서 용이를 지정하세요</span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      )}
      {!isOwner && me.has_profile && <CharacterNameForm current={me.character_name} onSaved={onSaved} />}
      {editing && canPickSimplified && (
        <CharacterEditor
          initial={toSimplifiedSpec(me.character) ?? DEFAULT_CHARACTER}
          displayName={me.character_name ?? "이름 없음"}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
        />
      )}
    </section>
  );
}

/** 캐릭터 이름(이름표) 짓기·바꾸기. 규칙 검사와 중복 확인은 서버가 하고, 실패 이유를 그대로 보여 준다. */
export function CharacterNameForm({ current, onSaved }: { current: string | null; onSaved: (characterName: string) => void }) {
  const [name, setName] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await hqApi.setMyCharacterName({ character_name: name.trim() });
      onSaved(saved.character_name);
    } catch (caught) {
      setError(hqErrorMessage(caught, "캐릭터 이름을 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-1.5 rounded-2xl border border-border p-3">
      <Label htmlFor="character-name">캐릭터 이름 (이름표)</Label>
      <div className="flex gap-2">
        <Input id="character-name" value={name} maxLength={12} onChange={(event) => setName(event.target.value)} placeholder="예: 바다별" autoComplete="off" />
        <Button type="submit" variant="outline" disabled={saving || name.trim() === (current ?? "")}>
          {saving ? "저장 중…" : current ? "바꾸기" : "짓기"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground break-keep">2~12자, 한글·영문·숫자만 쓸 수 있어요. 다른 회원과 같은 이름은 쓸 수 없고, 실명·이메일은 이름표에 나오지 않아요.</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

/** 담당 역할(이름표 아래 작은 글씨) 정하기·지우기. 층 권한과는 관계없다. 규칙 검사는 서버가 하고, 실패 이유를 그대로 보여 준다. */
export function JobTitleForm({ current, onSaved }: { current: string | null; onSaved: (jobTitle: string | null) => void }) {
  const [jobTitle, setJobTitle] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await hqApi.setMyJobTitle({ job_title: jobTitle.trim() || null });
      setJobTitle(saved.job_title ?? "");
      onSaved(saved.job_title);
    } catch (caught) {
      setError(hqErrorMessage(caught, "담당 역할을 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-1.5 rounded-2xl border border-border p-3">
      <Label htmlFor="job-title">담당 역할</Label>
      <div className="flex gap-2">
        <Input id="job-title" value={jobTitle} maxLength={12} onChange={(event) => setJobTitle(event.target.value)} placeholder="예: 백엔드 개발" autoComplete="off" />
        <Button type="submit" variant="outline" disabled={saving || jobTitle.trim() === (current ?? "")}>
          {saving ? "저장 중…" : jobTitle.trim() ? "저장" : "지우기"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground break-keep">2~12자, 한글·영문·숫자·띄어쓰기만 쓸 수 있어요. 이름표 아래 작게 보이며, 들어갈 수 있는 층(권한)은 바뀌지 않아요.</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

// 회원은 용·말과 표정(미소·기쁨·윙크)만 고르고, 색은 이름표 색으로 쓴다.
// 모자·안경·소품은 분리된 원화가 없어 선택을 숨기고, 저장된 값은 그대로 다시 보낸다 (API 형식 유지).
export function CharacterEditor({ initial, displayName, onSaved }: { initial: SimplifiedCharacterSpec; displayName: string; onSaved: (character: HqCharacter) => void }) {
  const [spec, setSpec] = useState(initial);
  // 예전 저장값 calm은 smile 그림과 같으므로 선택 상자에서는 미소로 보여 준다
  const shownExpression = spec.expression === "calm" ? "smile" : spec.expression;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await hqApi.updateMyCharacter({
        base_key: spec.base_key,
        layers: { color_variant: spec.color_variant, expression: spec.expression, accessory: spec.accessory, prop: spec.prop },
      });
      onSaved(saved);
    } catch (caught) {
      setError(hqErrorMessage(caught, "캐릭터를 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 rounded-2xl border border-border p-4 sm:grid-cols-[8rem_1fr]">
      <div className="mx-auto flex w-32 flex-col items-center gap-1.5">
        <SimplifiedCharacter spec={spec} label="캐릭터 미리보기" className="size-32 rounded-2xl bg-secondary" />
        <HqNameTag name={displayName} color={NAME_TAG_COLORS[spec.color_variant]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <OptionSelect id="char-base" label="캐릭터" value={spec.base_key} options={CHARACTER_OPTIONS.base_key} onChange={(base_key) => setSpec({ ...spec, base_key })} />
        <OptionSelect id="char-face" label="표정" value={shownExpression} options={CHARACTER_OPTIONS.expression_choices} onChange={(expression) => setSpec({ ...spec, expression })} />
        <OptionSelect id="char-color" label="이름표 색" value={spec.color_variant} options={CHARACTER_OPTIONS.color_variant} onChange={(color_variant) => setSpec({ ...spec, color_variant })} />
        <div className="flex items-end">
          <Button type="button" className="w-full" onClick={save} disabled={saving}>
            {saving ? "저장 중…" : "저장"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="col-span-full text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

// 아직 가상 본사 구성원이 아닌 계정: 초대 코드를 받아야만 들어올 수 있다.
export function AcceptInvitation({ onAccepted }: { onAccepted: () => void }) {
  const [inviteToken, setInviteToken] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hqApi.acceptInvitation({ invite_token: inviteToken.trim(), display_name: displayName.trim() });
      onAccepted();
    } catch (caught) {
      setError(hqErrorMessage(caught, "초대를 수락하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label="초대 수락" className="space-y-3 rounded-3xl border border-border bg-card/80 p-4 sm:p-5">
      <div>
        <h2 className="text-lg font-black">초대 코드로 입장하기</h2>
        <p className="text-sm text-muted-foreground">라운지는 누구나 둘러볼 수 있고, 다른 층은 초대받은 구성원만 들어갈 수 있습니다. 받은 초대 코드와 표시할 이름을 입력해 주세요.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="invite-token">초대 코드</Label>
          <Input id="invite-token" value={inviteToken} onChange={(event) => setInviteToken(event.target.value)} autoComplete="off" required minLength={20} maxLength={200} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-name">표시 이름</Label>
          <Input id="invite-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required maxLength={40} />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "확인 중…" : "입장"}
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
