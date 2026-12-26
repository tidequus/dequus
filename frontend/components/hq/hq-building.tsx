"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hqApi, hqErrorMessage, type HqCharacter, type HqMe, type HqMemberFigure } from "@/lib/hq-api";
import { cn } from "@/lib/utils";
import { HqCharacterView, HqNameTag, JobRoleSelect, memberFigure, OptionSelect, toSimplifiedSpec } from "./hq-common";
import { CHARACTER_IMAGE_SIZE, officialCharacterSrc } from "./official-character";
import { CHARACTER_OPTIONS, DEFAULT_CHARACTER, NAME_TAG_COLORS, ROLE_LABELS, type SimplifiedCharacterSpec } from "./hq-types";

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
        <HqCharacterView owner={isOwner} character={me.character} label="내 캐릭터" className="size-20 shrink-0 rounded-2xl" />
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
      {!isOwner && me.has_profile && <NicknameNotice current={me.character_name} />}
      {editing && canPickSimplified && (
        <CharacterEditor
          initial={toSimplifiedSpec(me.character) ?? DEFAULT_CHARACTER}
          initialFigure={memberFigure(me.character)}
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
/** 닉네임(이름표)은 오너가 회원별로 정한다. 회원 화면에서는 보여 주기만 한다 (서버도 본인 변경을 거부한다). */
export function NicknameNotice({ current }: { current: string | null }) {
  return (
    <p className="rounded-2xl border border-border p-3 text-xs text-muted-foreground break-keep">
      닉네임(이름표): <span className="font-bold text-foreground">{current ?? "아직 없음"}</span>
      <br />
      닉네임은 오너가 정해 줘요. 바꾸고 싶으면 오너에게 요청하세요. 캐릭터를 바꿔도 닉네임은 그대로예요.
    </p>
  );
}

/** 업무 역할(이름표 아래 작은 글씨) 고르기: Architect·DBA·Developer·Operator·Publisher 또는 미지정.
 * 업무 역할은 시스템 권한과 별개다. 어떤 역할을 골라도 권한이 생기거나 오르지 않는다. 검사는 서버가 하고 실패 이유를 그대로 보여 준다. */
export function JobTitleForm({ current, onSaved }: { current: string | null; onSaved: (jobTitle: string | null) => void }) {
  const [jobTitle, setJobTitle] = useState<string | null>(current);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await hqApi.setMyJobTitle({ job_title: jobTitle });
      setJobTitle(saved.job_title);
      onSaved(saved.job_title);
    } catch (caught) {
      setError(hqErrorMessage(caught, "업무 역할을 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-1.5 rounded-2xl border border-border p-3">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <JobRoleSelect id="job-title" label="업무 역할" value={jobTitle} onChange={setJobTitle} />
        </div>
        <Button type="submit" variant="outline" disabled={saving || jobTitle === current}>
          {saving ? "저장 중…" : "저장"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground break-keep">이름표 아래 작게 보이는 표시용 역할이에요. 어떤 역할을 골라도 들어갈 수 있는 층이나 권한은 바뀌지 않아요.</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

// 공식 캐릭터 정책: 회원·팀원은 공식 마리(기본) 또는 공식 용 중 하나와 이름표 색을 고른다. 둘 다 장식이 없다.
// 왕관(오너)·금메달(4층 에이전트·1층 NPC)은 고를 수 없다. 그림은 /me/character-figure, 이름표 색은 /me/character로 저장하고,
// 허용값·본인 여부는 서버가 다시 확인한다. 어떤 캐릭터를 골라도 권한은 바뀌지 않는다.
const FIGURE_CHOICES: { value: HqMemberFigure; label: string; art: "mari" | "yongi" }[] = [
  { value: "mari", label: "공식 마리", art: "mari" },
  { value: "dragon", label: "공식 용", art: "yongi" },
];

export function CharacterEditor({ initial, initialFigure, displayName, onSaved }: { initial: SimplifiedCharacterSpec; initialFigure: HqMemberFigure; displayName: string; onSaved: (character: HqCharacter) => void }) {
  const [spec, setSpec] = useState(initial);
  const [figure, setFigure] = useState(initialFigure);
  const [saved, setSaved] = useState({ color: initial.color_variant, figure: initialFigure });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const colorChanged = spec.color_variant !== saved.color;
  const figureChanged = figure !== saved.figure;

  const save = async () => {
    setSaving(true);
    setError(null);
    setDone(false);
    let result: HqCharacter | null = null;
    try {
      if (colorChanged) {
        result = await hqApi.updateMyCharacter({
          base_key: spec.base_key,
          layers: { color_variant: spec.color_variant, expression: spec.expression, accessory: spec.accessory, prop: spec.prop },
        });
        setSaved((value) => ({ ...value, color: spec.color_variant }));
      }
      if (figureChanged) {
        result = await hqApi.setMyFigure({ figure });
        setSaved((value) => ({ ...value, figure }));
      }
      setDone(true);
    } catch (caught) {
      setError(hqErrorMessage(caught, "캐릭터를 저장하지 못했습니다."));
    } finally {
      setSaving(false);
      if (result) onSaved(result);
    }
  };

  const preview = FIGURE_CHOICES.find((choice) => choice.value === figure) ?? FIGURE_CHOICES[0];
  return (
    <div className="grid gap-4 rounded-2xl border border-border p-4 sm:grid-cols-[8rem_1fr]">
      <div className="mx-auto flex w-32 flex-col items-center gap-1.5">
        <span role="img" aria-label={`캐릭터 미리보기 (${preview.label})`} className="block size-32 overflow-hidden rounded-2xl bg-secondary">
          <Image src={officialCharacterSrc({ which: preview.art, pose: "front" })} alt="" width={CHARACTER_IMAGE_SIZE} height={CHARACTER_IMAGE_SIZE} className="size-full object-contain" />
        </span>
        <HqNameTag name={displayName} color={NAME_TAG_COLORS[spec.color_variant]} />
      </div>
      <div className="grid gap-3">
        <div role="radiogroup" aria-label="캐릭터 고르기" className="grid grid-cols-2 gap-2">
          {FIGURE_CHOICES.map((choice) => {
            const selected = choice.value === figure;
            return (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setFigure(choice.value);
                  setDone(false);
                }}
                className={cn(
                  "relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-sm font-bold transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
                  selected ? "border-primary bg-secondary" : "border-border hover:bg-secondary/60",
                )}
              >
                {selected && (
                  <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check aria-hidden="true" className="size-3.5" />
                  </span>
                )}
                <Image src={officialCharacterSrc({ which: choice.art, pose: "front" })} alt="" width={CHARACTER_IMAGE_SIZE} height={CHARACTER_IMAGE_SIZE} className="size-20 object-contain" />
                {choice.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <OptionSelect
            id="char-color"
            label="이름표 색"
            value={spec.color_variant}
            options={CHARACTER_OPTIONS.color_variant}
            onChange={(color_variant) => {
              setSpec({ ...spec, color_variant });
              setDone(false);
            }}
          />
          <div className="flex items-end">
            <Button type="button" className="w-full" onClick={save} disabled={saving || (!colorChanged && !figureChanged)}>
              {saving ? "저장 중…" : "저장"}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground break-keep">왕관과 금메달은 고를 수 없어요. 어떤 캐릭터를 골라도 들어갈 수 있는 층이나 권한은 바뀌지 않아요.</p>
        {done && !error && (
          <p role="status" className="text-sm font-bold text-foreground">
            저장했어요. 다른 회원에게도 이 캐릭터로 보여요.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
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
