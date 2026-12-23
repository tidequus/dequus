import type { HqCharacter } from "@/lib/hq-api";
import { toSimplifiedSpec } from "../hq-common";
import { DEFAULT_CHARACTER } from "../hq-types";
import { officialCharacterSrc } from "../official-character";
import type { WalkDirection } from "./floor-plan";

// 가는 방향에 맞는 캐릭터 그림. 준비된 그림만 쓴다 (새로 그리거나 색을 바꾸지 않는다).
// 아래 = 앞, 위 = 뒤(없으면 앞), 왼쪽 = 옆, 오른쪽 = 옆 그림 좌우 뒤집기, 옆 그림이 없으면 앞.

export type WalkSprite = { src: string; flip: boolean };

export function walkSprite(character: HqCharacter | null, isOwner: boolean, direction: WalkDirection): WalkSprite {
  // 오너는 언제나 공식 캐릭터 용이
  if (isOwner || (character?.line === "official" && character.base_key === "yongi")) {
    const pose = direction === "down" ? "front" : direction === "up" ? "back" : "side";
    return { src: officialCharacterSrc({ which: "yongi", pose }), flip: direction === "right" };
  }
  if (character?.line === "official" && character.base_key === "mari") {
    const pose = direction === "left" || direction === "right" ? "side" : "front";
    return { src: officialCharacterSrc({ which: "mari", pose }), flip: direction === "right" };
  }
  const spec = toSimplifiedSpec(character) ?? DEFAULT_CHARACTER;
  // 회원 캐릭터는 옆 그림이 없어 좌우로 갈 때도 앞 그림. 저장값 calm은 smile 그림으로 보여 준다.
  const pose = direction === "up" ? "back" : spec.expression === "calm" ? "smile" : spec.expression;
  return { src: `/characters/simplified/${spec.base_key}/v1/${pose}.webp`, flip: false };
}
