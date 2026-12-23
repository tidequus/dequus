"use client";

import Image from "next/image";
import Link from "next/link";
import { LogIn, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { HqCharacter } from "@/lib/hq-api";
import { CHARACTER_OPTIONS, type SimplifiedCharacterSpec } from "./hq-types";
import { OFFICIAL_CHARACTERS } from "./official-character";
import { SimplifiedCharacter } from "./simplified-character";

/** 로그인하지 않았거나 세션이 만료됐을 때. 로그인 후 next 경로(/hq…)로 돌아온다. */
export function HqLoginRequired({ next = "/hq/1" }: { next?: string }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card/80 px-6 py-14 text-center">
      <LogIn aria-hidden="true" className="size-8 text-muted-foreground" />
      <h2 className="text-xl font-black">로그인이 필요합니다</h2>
      <p className="max-w-sm text-sm text-muted-foreground break-keep">
        층 이름과 본사 외관은 누구나 볼 수 있지만, 층 안의 사무실·구성원 정보는 로그인한 뒤 권한에 따라 보입니다.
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

/** 캐릭터 한 명. 공식 캐릭터(용이·마리)는 승인된 원본 파생 에셋을, 사용자 캐릭터는 단순화 캐릭터를 그린다. */
export function HqCharacterView({
  character,
  label,
  className,
}: {
  character: HqCharacter | null;
  label: string;
  className?: string;
}) {
  const spec = toSimplifiedSpec(character);
  if (spec) return <SimplifiedCharacter spec={spec} label={label} className={className} />;
  const official = character?.line === "official" && (character.base_key === "yongi" || character.base_key === "mari") ? character.base_key : null;
  if (official) {
    return (
      <span role="img" aria-label={label} className={cn("overflow-hidden bg-white", className)}>
        <Image src={OFFICIAL_CHARACTERS[official].src} alt="" width={350} height={426} className="size-full object-cover object-top" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={label} className={cn("flex items-center justify-center bg-secondary text-muted-foreground", className)}>
      <UserRound aria-hidden="true" className="size-1/2" />
    </span>
  );
}

/** 정해진 값 중 하나를 고르는 선택 상자 */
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
