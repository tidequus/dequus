import { Sparkles } from "lucide-react";

// 공식 메인 캐릭터(용이·마리)가 들어갈 자리. 원본 시트를 임의로 다시 그리거나 잘라 쓰지 않고,
// 승인된 원본 기반 에셋(design/characters/official → public/characters/official/v1)이 준비되면 그 그림을 넣는다.
type OfficialCharacterSlotProps = {
  name: "용이" | "마리";
  role: string;
};

const SLOT_COLORS: Record<OfficialCharacterSlotProps["name"], string> = {
  용이: "#5b9bff",
  마리: "#ffa552",
};

export function OfficialCharacterSlot({ name, role }: OfficialCharacterSlotProps) {
  const color = SLOT_COLORS[name];
  return (
    <figure
      className="flex w-32 shrink-0 flex-col items-center gap-2 rounded-2xl border-2 border-dashed bg-card/70 p-3 text-center"
      style={{ borderColor: `color-mix(in oklch, ${color} 55%, transparent)` }}
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full"
        style={{ backgroundColor: `color-mix(in oklch, ${color} 18%, transparent)`, color }}
      >
        <Sparkles className="size-7" />
      </span>
      <figcaption className="space-y-0.5">
        <span className="block text-sm font-black">{name}</span>
        <span className="block text-[11px] font-semibold text-muted-foreground">공식 캐릭터</span>
        <span className="block text-[11px] font-semibold break-keep">{role}</span>
        <span className="block text-[10px] text-muted-foreground">원본 기반 에셋 준비 중</span>
      </figcaption>
    </figure>
  );
}
