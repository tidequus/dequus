import Image from "next/image";

type IconProps = { className?: string };

/** TIDEQUUS 로고의 용 머리. 배경이 있는 원 안에 넣어 쓴다. */
export function DragonIcon({ className }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="18 46 246 246" className={className}>
      <g fill="#8FB0FF" stroke="#8FB0FF" strokeWidth="8" strokeLinejoin="round">
        <path d="M104 150 L64 152 L80 188 L40 202 L68 234 L28 258 L66 282 L38 314 L82 326 L70 360 L112 356 L130 300 Z" />
        <path d="M128 134 C104 120 88 96 88 62 C106 86 132 94 160 108 Z" />
      </g>
      <path
        fill="#4B74FF"
        stroke="#4B74FF"
        strokeWidth="8"
        strokeLinejoin="round"
        d="M150 108 C172 104 190 118 198 136 C204 154 214 164 226 168 C238 166 246 176 246 190 C248 206 244 226 232 234 C212 244 188 240 172 246 C160 252 156 266 160 282 C172 330 206 372 262 384 C326 394 384 376 424 334 C416 330 408 326 398 324 C424 306 456 300 486 268 C496 312 488 352 462 386 C460 376 456 366 450 358 C404 420 330 454 250 444 C150 428 74 350 70 250 C68 180 96 116 150 108 Z"
      />
      <path d="M234 208C212 214 192 210 176 200" fill="none" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" />
      <circle cx="229" cy="186" r="5" fill="#FFFFFF" />
      <path d="M142 146C156 144 174 154 182 172C164 180 144 170 142 146Z" fill="#FFFFFF" />
      <circle cx="165" cy="162" r="7" fill="#0B1640" />
    </svg>
  );
}

/** 직접 그린 돋보기. */
export function MagnifierIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="10" cy="10" r="6.75" strokeWidth="2.25" />
      <path d="M15.4 15.4L20.5 20.5" strokeWidth="3.25" />
      <path d="M6.9 9.6A3.2 3.2 0 0 1 9.6 6.9" strokeWidth="1.5" />
    </svg>
  );
}

/** 공식 2D 로고의 말 머리 그림. 갈기 색(variant)으로 메뉴를 구분한다 (public/brand/horse-head-{variant}.webp).
 * navy: 피처작업 전용 검은말(짙은 남색 몸통·은회색 갈기). 흰말 3색은 서비스(타이타닉·CCTV·Persona)용. */
export function HorseIcon({ className, variant }: IconProps & { variant: "orange" | "mint" | "violet" | "navy" }) {
  return <Image src={`/brand/horse-head-${variant}.webp`} alt="" aria-hidden="true" width={256} height={256} draggable={false} className={className} />;
}
