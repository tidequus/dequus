"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Lock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { hqApi, hqErrorMessage, type HqFloor, type HqMe } from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";
import { HqCharacterView, HqLoginRequired, HqMessage, OptionSelect, toSimplifiedSpec } from "./hq-common";
import { FLOOR_ACCENTS } from "./hq-floor-style";
import { CHARACTER_OPTIONS, DEFAULT_CHARACTER, FLOOR_SUMMARIES, ROLE_LABELS, type SimplifiedCharacterSpec } from "./hq-types";
import { SimplifiedCharacter } from "./simplified-character";
import { useHqData } from "./use-hq-data";

// /hq: 5층 건물 단면도와 내 정보. 층 잠금·내 역할은 모두 백엔드(/hq/me, /hq/floors)가 판정한 값이다.
export function HqBuilding() {
  const token = useAppStore((state) => state.accessToken);
  const me = useHqData<HqMe>(token, "/me");
  const floors = useHqData<{ items: HqFloor[] }>(token, "/floors");

  if (!token) return <HqLoginRequired />;
  if (me.error || floors.error) return <HqMessage tone="error">{me.error ?? floors.error}</HqMessage>;
  if (!me.data || !floors.data) return <HqMessage>가상 본사 정보를 불러오는 중입니다…</HqMessage>;

  const reloadAll = () => {
    me.reload();
    floors.reload();
  };

  return (
    <div className="space-y-5">
      {me.data.has_profile ? <MyCard me={me.data} onSaved={me.reload} /> : <AcceptInvitation onAccepted={reloadAll} />}

      <ol
        aria-label="본사 층 목록"
        className="relative space-y-3 rounded-[2rem] border border-white/70 bg-white/45 p-3 shadow-[0_18px_40px_rgba(90,70,160,0.12)] backdrop-blur-sm sm:p-4 dark:border-white/10 dark:bg-white/5"
      >
        {[...floors.data.items].reverse().map((floor) => (
          <FloorRow key={floor.floor_number} floor={floor} me={me.data} />
        ))}
      </ol>
    </div>
  );
}

function FloorRow({ floor, me }: { floor: HqFloor; me: HqMe | null }) {
  const accent = FLOOR_ACCENTS[floor.floor_number];
  const isOpen = !floor.is_locked;
  const isHere = me?.current_floor === floor.floor_number;
  return (
    <li>
      <Link
        href={`/hq/${floor.floor_number}`}
        aria-current={isHere ? "location" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-3xl border p-3 transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none sm:gap-4 sm:p-4",
          isOpen ? "bg-card hover:bg-card/80" : "bg-muted/60 text-muted-foreground",
        )}
        style={{ borderColor: `color-mix(in oklch, ${accent} ${isOpen ? 55 : 25}%, transparent)` }}
      >
        <span
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-black sm:size-14"
          style={{ backgroundColor: `color-mix(in oklch, ${accent} ${isOpen ? 30 : 12}%, transparent)` }}
        >
          {floor.floor_number}F
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-black sm:text-lg">{floor.name}</span>
            {isHere && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                <MapPin aria-hidden="true" className="size-3" />
                현재 위치
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs sm:text-sm">
            {isOpen ? FLOOR_SUMMARIES[floor.floor_number] : "접근 권한이 없는 층입니다"}
          </span>
        </span>
        {isHere && me?.character && (
          <HqCharacterView character={me.character} label="내 캐릭터" className="hidden size-14 shrink-0 rounded-2xl sm:flex" />
        )}
        {isOpen ? (
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-1 text-[11px] font-bold">
            <Lock aria-hidden="true" className="size-3" />
            잠김
          </span>
        )}
      </Link>
    </li>
  );
}

function roleText(role: HqMe["roles"][number]): string {
  const where =
    role.scope_type === "global"
      ? "전체"
      : role.scope_type === "floor"
        ? `${role.scope_floor}층`
        : (role.scope_office_name ?? role.scope_office_key ?? "사무실");
  return `${ROLE_LABELS[role.role_key]} · ${where}`;
}

function MyCard({ me, onSaved }: { me: HqMe; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-label="내 정보" className="space-y-4 rounded-3xl border border-border bg-card/80 p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <HqCharacterView character={me.character} label="내 캐릭터" className="size-20 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-lg font-black">{me.display_name ?? "이름 없음"}</p>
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
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing((value) => !value)}>
          {editing ? "닫기" : "캐릭터 꾸미기"}
        </Button>
      </div>
      {editing && (
        <CharacterEditor
          initial={toSimplifiedSpec(me.character) ?? DEFAULT_CHARACTER}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
        />
      )}
    </section>
  );
}

function CharacterEditor({ initial, onSaved }: { initial: SimplifiedCharacterSpec; onSaved: () => void }) {
  const token = useAppStore((state) => state.accessToken);
  const [spec, setSpec] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await hqApi.updateMyCharacter(token, {
        base_key: spec.base_key,
        layers: { color_variant: spec.color_variant, expression: spec.expression, accessory: spec.accessory, prop: spec.prop },
      });
      onSaved();
    } catch (caught) {
      setError(hqErrorMessage(caught, "캐릭터를 저장하지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 rounded-2xl border border-border p-4 sm:grid-cols-[8rem_1fr]">
      <SimplifiedCharacter spec={spec} label="캐릭터 미리보기" className="mx-auto size-32 rounded-2xl bg-secondary" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <OptionSelect id="char-base" label="캐릭터" value={spec.base_key} options={CHARACTER_OPTIONS.base_key} onChange={(base_key) => setSpec({ ...spec, base_key })} />
        <OptionSelect id="char-color" label="색" value={spec.color_variant} options={CHARACTER_OPTIONS.color_variant} onChange={(color_variant) => setSpec({ ...spec, color_variant })} />
        <OptionSelect id="char-face" label="표정" value={spec.expression} options={CHARACTER_OPTIONS.expression} onChange={(expression) => setSpec({ ...spec, expression })} />
        <OptionSelect id="char-acc" label="소품" value={spec.accessory} options={CHARACTER_OPTIONS.accessory} onChange={(accessory) => setSpec({ ...spec, accessory })} />
        <OptionSelect id="char-prop" label="손에 든 것" value={spec.prop} options={CHARACTER_OPTIONS.prop} onChange={(prop) => setSpec({ ...spec, prop })} />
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
function AcceptInvitation({ onAccepted }: { onAccepted: () => void }) {
  const token = useAppStore((state) => state.accessToken);
  const [inviteToken, setInviteToken] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await hqApi.acceptInvitation(token, { invite_token: inviteToken.trim(), display_name: displayName.trim() });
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
        <p className="text-sm text-muted-foreground">가상 본사는 초대받은 계정만 들어올 수 있습니다. 받은 초대 코드와 표시할 이름을 입력해 주세요.</p>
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
