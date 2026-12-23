"use client";

import Link from "next/link";
import { LogIn, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { HqCharacter } from "@/lib/hq-api";
import { CHARACTER_OPTIONS, type SimplifiedCharacterSpec } from "./hq-types";
import { SimplifiedCharacter } from "./simplified-character";

/** 로그인 토큰이 없을 때 (토큰은 메모리에만 있어 새로고침하면 다시 로그인해야 한다) */
export function HqLoginRequired() {
  return (
    <section className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card/80 px-6 py-14 text-center">
      <LogIn aria-hidden="true" className="size-8 text-muted-foreground" />
      <h2 className="text-xl font-black">로그인이 필요합니다</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        가상 본사는 로그인한 구성원만 들어올 수 있습니다. 로그인한 뒤 상단 메뉴의 가상 본사로 이동해 주세요.
      </p>
      <Button asChild>
        <Link href="/login">로그인하기</Link>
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

const OFFICIAL_NAMES: Record<string, string> = { yongi: "용이", mari: "마리" };

/** 캐릭터 한 명. 공식 캐릭터는 원본 에셋이 준비될 때까지 자리 표시만 한다. */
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
  const officialName = character?.line === "official" ? OFFICIAL_NAMES[character.base_key] : undefined;
  return (
    <span role="img" aria-label={label} className={cn("flex items-center justify-center bg-secondary text-muted-foreground", className)}>
      {officialName ? (
        <span className="flex flex-col items-center text-[10px] font-bold">
          <Sparkles aria-hidden="true" className="size-4" />
          {officialName}
        </span>
      ) : (
        <UserRound aria-hidden="true" className="size-1/2" />
      )}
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
