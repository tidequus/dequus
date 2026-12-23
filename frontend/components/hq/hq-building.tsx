"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hqApi, hqErrorMessage, type HqMe } from "@/lib/hq-api";
import { HqCharacterView, OptionSelect, toSimplifiedSpec } from "./hq-common";
import { CHARACTER_OPTIONS, DEFAULT_CHARACTER, ROLE_LABELS, type SimplifiedCharacterSpec } from "./hq-types";
import { SimplifiedCharacter } from "./simplified-character";

// 내 정보 카드(캐릭터 꾸미기 포함)와 초대 수락 양식. 1F 웰컴 라운지(hq-lounge.tsx)에서 쓴다.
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
  const [spec, setSpec] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await hqApi.updateMyCharacter({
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
