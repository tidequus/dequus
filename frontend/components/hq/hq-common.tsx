"use client";

import Image from "next/image";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { JOB_ROLES, type HqCharacter, type HqMemberFigure } from "@/lib/hq-api";
import { CHARACTER_OPTIONS, NAME_TAG_COLORS, type SimplifiedCharacterSpec } from "./hq-types";
import { CHARACTER_IMAGE_SIZE, officialCharacterSrc } from "./official-character";
import { OfficialDecoration } from "./official-decoration";

/** 로그인하지 않았거나 세션이 만료됐을 때. 로그인 후 next 경로(/hq…)로 돌아온다. */
export function HqLoginRequired({ next = "/hq/map" }: { next?: string }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card/80 px-6 py-14 text-center">
      <LogIn aria-hidden="true" className="size-8 text-muted-foreground" />
      <h2 className="text-xl font-black">로그인이 필요합니다</h2>
      <p className="max-w-sm text-sm text-muted-foreground break-keep">
        본사 건물과 층 이름은 누구나 볼 수 있지만, 층 안의 사무실·구성원 정보는 로그인한 뒤 권한에 따라 보입니다.
      </p>
      <Button asChild>
        <Link href={`/login?next=${encodeURIComponent(next)}`}>로그인하기</Link>
      </Button>
    </section>
  );
}

export function HqMessage({ tone = "muted", children }: { tone?: "muted" | "error"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "rounded-2xl border p-4 text-sm",
        tone === "error" ? "border-destructive/40 text-destructive" : "border-border text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}

function pick<V extends string>(value: string | undefined, options: readonly { value: V }[]): V | undefined {
  return options.find((option) => option.value === value)?.value;
}

/** 백엔드 캐릭터 응답을 단순화 캐릭터 그림 입력으로 (허용 값이 아니면 null) */
export function toSimplifiedSpec(character: HqCharacter | null): SimplifiedCharacterSpec | null {
  if (!character || character.line !== "simplified") return null;
  const base_key = pick(character.base_key, CHARACTER_OPTIONS.base_key);
  const color_variant = pick(character.layers.color_variant, CHARACTER_OPTIONS.color_variant);
  const expression = pick(character.layers.expression, CHARACTER_OPTIONS.expression);
  const accessory = pick(character.layers.accessory, CHARACTER_OPTIONS.accessory);
  const prop = pick(character.layers.prop, CHARACTER_OPTIONS.prop);
  if (!base_key || !color_variant || !expression || !accessory || !prop) return null;
  return { base_key, color_variant, expression, accessory, prop };
}

/** 회원이 고른 그림: 서버가 저장한 layers.figure가 "dragon"일 때만 용, 그 밖(미선택·공식 캐릭터·모르는 값)은 마리 */
export function memberFigure(character: HqCharacter | null | undefined): HqMemberFigure {
  return character?.line === "simplified" && character.layers.figure === "dragon" ? "dragon" : "mari";
}

/**
 * 캐릭터 한 명 (공식 캐릭터 정책). 그림과 장식은 따로 정한다.
 * - 서버가 오너로 확인한 계정(owner): 저장값과 상관없이 공식 용이 + 왕관.
 * - 회원·팀원: 자기가 고른 공식 용 또는 공식 마리(기본 마리), 장식 없음.
 * - medal: 4층 AI 에이전트만 (공식 마리 + 금메달). 1층 안내 NPC는 3D 방에서 따로 그린다.
 * 512×512 그림을 비율 그대로 그린다.
 */
export function HqCharacterView({ owner = false, medal = false, character, label, className }: { owner?: boolean; medal?: boolean; character?: HqCharacter | null; label: string; className?: string }) {
  const which = owner ? "yongi" : medal ? "mari" : memberFigure(character) === "dragon" ? "yongi" : "mari";
  const decoration = owner ? "crown" : medal ? "medal" : null;
  return (
    <span role="img" aria-label={label} className={cn("relative block overflow-hidden", className)}>
      <Image src={officialCharacterSrc({ which, pose: "front" })} alt="" width={CHARACTER_IMAGE_SIZE} height={CHARACTER_IMAGE_SIZE} className="size-full object-contain" />
      {decoration && <OfficialDecoration kind={decoration} />}
    </span>
  );
}

/** 캐릭터 이름표 색: 회원이 고른 색 (공식 캐릭터·미지정은 기본 라일락) */
export function nameTagColor(character: HqCharacter | null): string {
  return NAME_TAG_COLORS[toSimplifiedSpec(character)?.color_variant ?? "lavender"];
}

/** 캐릭터 아래 HTML 이름표. 이메일은 쓰지 않는다 (서버도 내려주지 않는다). */
export function HqNameTag({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span
      className={cn("block max-w-full truncate rounded-full border-2 bg-card px-2 py-0.5 text-center text-xs font-black text-foreground", className)}
      style={{ borderColor: color }}
    >
      {name}
    </span>
  );
}

/** 정해진 값 중 하나를 고르는 선택 상자 */
const NO_ROLE = "none";

/** 업무 역할 고르기 (다섯 가지 + 미지정). 목록에 없는 예전 값은 "(예전 값)"으로 보여 주고, 다시 저장하려면 목록에서 골라야 한다 */
export function JobRoleSelect({ id, label, value, onChange }: { id: string; label: string; value: string | null; onChange: (value: string | null) => void }) {
  const legacy = value !== null && !(JOB_ROLES as readonly string[]).includes(value) ? value : null;
  const options = [
    { value: NO_ROLE, label: "미지정" },
    ...JOB_ROLES.map((role) => ({ value: role as string, label: role as string })),
    ...(legacy ? [{ value: legacy, label: `${legacy} (예전 값)` }] : []),
  ];
  return <OptionSelect id={id} label={label} value={value ?? NO_ROLE} options={options} onChange={(next) => onChange(next === NO_ROLE ? null : next)} />;
}

export function OptionSelect<V extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (value: V) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        onValueChange={(next) => {
          const found = options.find((option) => option.value === next);
          if (found) onChange(found.value);
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
