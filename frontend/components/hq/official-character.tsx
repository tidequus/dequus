import Image from "next/image";
import { cn } from "@/lib/utils";

// 공식 메인 캐릭터 용이·마리. 승인된 공식 시트의 정면 그림을 그대로 잘라 쓴 파생 에셋(v1)만 쓴다.
// 다시 그리거나 색·모양을 바꾸지 않는다. 출처: design/characters/official/README.md
export const OFFICIAL_CHARACTERS = {
  yongi: { name: "용이", species: "파란 드래곤", src: "/characters/official/v1/yongi-front.webp" },
  mari: { name: "마리", species: "흰 유니콘", src: "/characters/official/v1/mari-front.webp" },
} as const;

export type OfficialCharacterKey = keyof typeof OFFICIAL_CHARACTERS;

type OfficialCharacterProps = {
  which: OfficialCharacterKey;
  caption?: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

export function OfficialCharacter({ which, caption, className, imageClassName, priority }: OfficialCharacterProps) {
  const character = OFFICIAL_CHARACTERS[which];
  return (
    <figure className={cn("flex flex-col items-center gap-1.5 text-center", className)}>
      <Image
        src={character.src}
        alt={`${character.name} (TIDEQUUS 공식 캐릭터, ${character.species})`}
        width={350}
        height={426}
        priority={priority}
        className={cn("h-auto w-full rounded-[1.4rem] bg-white shadow-[0_10px_24px_rgba(70,90,170,0.18)] ring-1 ring-white", imageClassName)}
      />
      {caption !== undefined && (
        <figcaption className="space-y-0.5">
          <span className="block text-sm font-black">{character.name}</span>
          {caption && <span className="block text-[11px] font-semibold text-muted-foreground break-keep">{caption}</span>}
        </figcaption>
      )}
    </figure>
  );
}
