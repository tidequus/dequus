import Image from "next/image";
import { cn } from "@/lib/utils";
import type { CharacterExpression, SimplifiedCharacterSpec } from "./hq-types";
import { CHARACTER_IMAGE_SIZE } from "./official-character";

// 일반회원·팀원용 "단순화 용·말". 사용자가 쓰기로 한, 원본에서 배경만 뺀 512×512 투명 그림만 쓴다.
// 그림의 색은 바꾸지 않는다 (color_variant는 이름표 색). 모자·안경·소품은 분리된 원화가 없어 그리지 않는다.
// 저장값 calm은 smile 그림으로 보여 준다.
type SimplifiedPose = "smile" | "joy" | "wink";

const POSE_BY_EXPRESSION: Record<CharacterExpression, SimplifiedPose> = {
  smile: "smile",
  joy: "joy",
  wink: "wink",
  calm: "smile",
};

type SimplifiedCharacterProps = {
  spec: Pick<SimplifiedCharacterSpec, "base_key" | "expression">;
  label: string;
  className?: string;
};

export function SimplifiedCharacter({ spec, label, className }: SimplifiedCharacterProps) {
  const pose = POSE_BY_EXPRESSION[spec.expression];
  return (
    <span role="img" aria-label={label} className={cn("block overflow-hidden", className)}>
      <Image
        src={`/characters/simplified/${spec.base_key}/v1/${pose}.webp`}
        alt=""
        width={CHARACTER_IMAGE_SIZE}
        height={CHARACTER_IMAGE_SIZE}
        className="size-full object-contain"
      />
    </span>
  );
}
