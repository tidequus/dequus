import Image from "next/image";
import { cn } from "@/lib/utils";
import { OfficialDecoration } from "./official-decoration";

// 공식 메인 캐릭터 용이·마리. 사용자가 쓰기로 한, 원본에서 배경만 뺀 512×512 투명 그림(v1)만 쓴다.
// 다시 그리거나 색·모양을 바꾸거나 늘이지 않는다 (정사각 비율 유지). 출처: design/characters/official/README.md
// 왕관: 오너 계정 한 명의 용이만. 금메달 목걸이: 4층 오너의 에이전트와 1층 안내 NPC 마리만.
// 그 밖의 회원·팀원은 장식 없는 그림이다. 장식은 부르는 쪽이 decoration으로 정하고, 앞모습 그림에만 겹쳐 그린다.
export const OFFICIAL_CHARACTERS = {
  yongi: { name: "용이", species: "파란 드래곤" },
  mari: { name: "마리", species: "흰 유니콘" },
} as const;

export type OfficialCharacterKey = keyof typeof OFFICIAL_CHARACTERS;
type YongiPose = "front" | "front34" | "side" | "back";
type MariPose = "front" | "front34" | "side";

/** 캐릭터 그림 한 장 (용이 4장, 마리 3장만 있다) */
export type OfficialArt = { which: "yongi"; pose: YongiPose } | { which: "mari"; pose: MariPose };

export const CHARACTER_IMAGE_SIZE = 512;

export function officialCharacterSrc(art: OfficialArt): string {
  return `/characters/official/${art.which}/v1/${art.pose}.webp`;
}

type OfficialCharacterProps = {
  art: OfficialArt;
  /** 캐릭터 아래 HTML 이름 (없으면 이름을 쓰지 않는다) */
  caption?: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  /** 오너 용이만 "crown", 4층 에이전트·1층 NPC 마리만 "medal". 없으면 장식 없음 */
  decoration?: "crown" | "medal";
};

export function OfficialCharacter({ art, caption, className, imageClassName, priority, decoration }: OfficialCharacterProps) {
  const character = OFFICIAL_CHARACTERS[art.which];
  return (
    <figure className={cn("flex flex-col items-center gap-1.5 text-center", className)}>
      <span className="relative block w-full">
        <Image
          src={officialCharacterSrc(art)}
          alt={`${character.name} (TIDEQUUS 공식 캐릭터, ${character.species})`}
          width={CHARACTER_IMAGE_SIZE}
          height={CHARACTER_IMAGE_SIZE}
          priority={priority}
          className={cn("aspect-square h-auto w-full object-contain", imageClassName)}
        />
        {art.pose === "front" && decoration && <OfficialDecoration kind={decoration} />}
      </span>
      {caption !== undefined && <figcaption className="text-sm font-black break-keep">{caption}</figcaption>}
    </figure>
  );
}
