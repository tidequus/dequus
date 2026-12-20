import type { ReactNode } from "react";
import Image from "next/image";
import type { PersonaVisual } from "./persona-data";

// Persona 카드 그림: 사진 대신 TIDEQUUS 캐릭터(용·흰말)와 SVG 소품을 겹쳐 그린다.
// 바탕은 라이트에서 라벤더, 다크에서 청록(도메인 배경색)이고 소품 선은 currentColor를 따른다.

const BLUE = "#4B74FF";
const ORANGE = "#FF8A3D";
const MINT = "#3ED6A8";
const VIOLET = "#8B7BFF";
const NAVY = "#1C2A6B";

type HorseVariant = "orange" | "mint" | "violet";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 300 200" aria-hidden="true" className="absolute inset-0 size-full text-foreground">
      {children}
    </svg>
  );
}

function HorseHead({ variant, className }: { variant: HorseVariant; className: string }) {
  return <Image src={`/brand/horse-head-${variant}.webp`} alt="" width={256} height={256} sizes="120px" className={`absolute h-auto ${className}`} />;
}

function BrandSymbol({ className }: { className: string }) {
  return <Image src="/brand/tidequus-symbol-2d.webp" alt="" width={498} height={384} sizes="140px" className={`absolute h-auto ${className}`} />;
}

/** 반짝이는 별 */
function Sparkle({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return <path d={`M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28}Z`} fill={color} />;
}

function Scene({ visual }: { visual: PersonaVisual }) {
  switch (visual) {
    case "saju":
      // 여의주를 든 용 + 천간지지 판
      return (
        <>
          <Svg>
            <rect x="150" y="58" width="132" height="92" rx="10" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.2" />
            {["甲", "乙", "丙", "丁", "子", "丑", "寅", "卯"].map((ch, i) => (
              <g key={ch}>
                <rect x={160 + (i % 4) * 30} y={i < 4 ? 70 : 110} width="24" height="28" rx="5" fill={i < 4 ? NAVY : "currentColor"} fillOpacity={i < 4 ? 0.85 : 0.1} />
                <text x={172 + (i % 4) * 30} y={i < 4 ? 89 : 129} textAnchor="middle" fontSize="13" fontWeight="700" fill={i < 4 ? "#FFFFFF" : "currentColor"} fillOpacity={i < 4 ? 1 : 0.75}>
                  {ch}
                </text>
              </g>
            ))}
            <Sparkle x={270} y={40} s={7} color={ORANGE} />
          </Svg>
          <Image src="/brand/home-dragon.webp" alt="" width={665} height={439} sizes="200px" className="absolute bottom-0 -left-[6%] h-auto w-[62%]" />
        </>
      );
    case "personality":
      // 3색 흰말이 성향별로 줄지어 선 격자
      return (
        <>
          <Svg>
            {[0, 1, 2].map((c) => (
              <rect key={c} x={22 + c * 90} y="30" width="76" height="140" rx="14" fill={[ORANGE, MINT, VIOLET][c]} fillOpacity="0.14" />
            ))}
            {["E", "N", "F"].map((t, c) => (
              <text key={t} x={60 + c * 90} y="160" textAnchor="middle" fontSize="16" fontWeight="800" fill={[ORANGE, MINT, VIOLET][c]}>
                {t}
              </text>
            ))}
          </Svg>
          <HorseHead variant="orange" className="top-[20%] left-[9%] w-[22%]" />
          <HorseHead variant="mint" className="top-[20%] left-[39%] w-[22%]" />
          <HorseHead variant="violet" className="top-[20%] left-[69%] w-[22%]" />
        </>
      );
    case "tarot":
      // 타로 카드 3장, 가운데 카드에 용·말 심볼
      return (
        <>
          <Svg>
            <g transform="rotate(-12 88 110)">
              <rect x="56" y="56" width="64" height="104" rx="8" fill={NAVY} />
              <circle cx="88" cy="100" r="16" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2" />
              <path d="M94 88 a14 14 0 1 0 0 24 a11 11 0 1 1 0 -24z" fill="#F6C152" />
            </g>
            <g transform="rotate(12 212 110)">
              <rect x="180" y="56" width="64" height="104" rx="8" fill={NAVY} />
              <Sparkle x={212} y={104} s={16} color="#F6C152" />
            </g>
            <rect x="112" y="36" width="76" height="124" rx="9" fill={NAVY} stroke="#F6C152" strokeWidth="2" />
            <rect x="119" y="43" width="62" height="110" rx="6" fill="none" stroke="#FFFFFF" strokeOpacity="0.3" />
            <Sparkle x={30} y={46} s={6} color={MINT} />
          </Svg>
          <BrandSymbol className="top-[34%] left-[39.5%] w-[21%]" />
        </>
      );
    case "compatibility":
      // 용과 말이 마주 안은 심볼 + 하트
      return (
        <>
          <Svg>
            <circle cx="150" cy="104" r="70" fill={ORANGE} fillOpacity="0.1" />
            <circle cx="150" cy="104" r="50" fill="none" stroke={ORANGE} strokeOpacity="0.35" strokeDasharray="4 6" />
            <path d="M150 52 c-8-14-30-10-28 6 c2 12 28 24 28 24 s26-12 28-24 c2-16-20-20-28-6z" fill="#FF6B8A" />
            <Sparkle x={70} y={60} s={7} color={MINT} />
            <Sparkle x={236} y={150} s={6} color={BLUE} />
          </Svg>
          <BrandSymbol className="top-[34%] left-[29%] w-[42%]" />
        </>
      );
    case "dream":
      // 구름 위에서 잠든 흰말 + 달
      return (
        <>
          <Image src="/brand/home-horse.webp" alt="" width={656} height={431} sizes="200px" className="absolute -right-[4%] bottom-0 h-auto w-[60%]" />
          <Svg>
            <path d="M74 50 a24 24 0 1 0 22 34 a19 19 0 1 1 -22 -34z" fill="#F6C152" />
            <text x="118" y="70" fontSize="18" fontWeight="800" fill={VIOLET}>Z</text>
            <text x="134" y="54" fontSize="13" fontWeight="800" fill={VIOLET} fillOpacity="0.8">z</text>
            <text x="146" y="42" fontSize="10" fontWeight="800" fill={VIOLET} fillOpacity="0.6">z</text>
            <Sparkle x={40} y={120} s={5} color={MINT} />
            <Sparkle x={150} y={110} s={4} color={BLUE} />
          </Svg>
        </>
      );
    case "numerology":
      // 1~9 숫자 원 가운데 5, 그 위에 말
      return (
        <>
          <Svg>
            <circle cx="150" cy="100" r="74" fill="none" stroke="currentColor" strokeOpacity="0.15" />
            {[1, 2, 3, 4, 6, 7, 8, 9].map((n, i) => {
              const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
              const x = 150 + Math.cos(a) * 74;
              const y = 100 + Math.sin(a) * 74;
              return (
                <g key={n}>
                  <circle cx={x} cy={y} r="13" fill="currentColor" fillOpacity="0.08" stroke={[BLUE, MINT, ORANGE, VIOLET][i % 4]} strokeWidth="2" />
                  <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor" fillOpacity="0.8">
                    {n}
                  </text>
                </g>
              );
            })}
            <circle cx="150" cy="100" r="34" fill={NAVY} />
            <text x="150" y="114" textAnchor="middle" fontSize="40" fontWeight="900" fill="#F6C152">5</text>
          </Svg>
          <HorseHead variant="mint" className="right-[4%] bottom-[2%] w-[20%]" />
        </>
      );
    case "zodiac":
      // 별자리 원판 + 별 잇기, 가운데 용 심볼
      return (
        <>
          <Svg>
            <circle cx="150" cy="100" r="80" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
            <circle cx="150" cy="100" r="60" fill={NAVY} fillOpacity="0.9" />
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return (
                <line key={i} x1={150 + Math.cos(a) * 60} y1={100 + Math.sin(a) * 60} x2={150 + Math.cos(a) * 80} y2={100 + Math.sin(a) * 80} stroke="currentColor" strokeOpacity="0.2" />
              );
            })}
            {Array.from({ length: 12 }, (_, i) => {
              const a = ((i + 0.5) / 12) * Math.PI * 2;
              return <circle key={`d${i}`} cx={150 + Math.cos(a) * 70} cy={100 + Math.sin(a) * 70} r="3" fill={[BLUE, MINT, ORANGE][i % 3]} />;
            })}
            <polyline points="30,40 52,58 44,84 66,96" fill="none" stroke={MINT} strokeOpacity="0.7" />
            {[[30, 40], [52, 58], [44, 84], [66, 96]].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill={MINT} />
            ))}
            <Sparkle x={262} y={46} s={8} color="#F6C152" />
          </Svg>
          <BrandSymbol className="top-[35%] left-[37%] w-[26%]" />
        </>
      );
    case "career":
      // 갈림길 앞에 선 흰말
      return (
        <>
          <Svg>
            <path d="M150 200 L150 120 L70 40" fill="none" stroke={BLUE} strokeOpacity="0.35" strokeWidth="18" strokeLinecap="round" />
            <path d="M150 120 L150 30" fill="none" stroke={MINT} strokeOpacity="0.35" strokeWidth="18" strokeLinecap="round" />
            <path d="M150 120 L230 40" fill="none" stroke={ORANGE} strokeOpacity="0.35" strokeWidth="18" strokeLinecap="round" />
            {[
              [66, 34, BLUE],
              [150, 24, MINT],
              [234, 34, ORANGE],
            ].map(([x, y, c]) => (
              <g key={x as number}>
                <rect x={(x as number) - 18} y={(y as number) - 12} width="36" height="22" rx="6" fill={c as string} />
                <rect x={(x as number) - 10} y={(y as number) - 3} width="20" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.85" />
              </g>
            ))}
          </Svg>
          <HorseHead variant="orange" className="bottom-[2%] left-[38%] w-[24%]" />
        </>
      );
    case "self":
      // 거울 속 자신을 마주한 흰말
      return (
        <>
          <Svg>
            <rect x="168" y="28" width="96" height="148" rx="48" fill={VIOLET} fillOpacity="0.14" stroke={VIOLET} strokeOpacity="0.5" strokeWidth="3" />
            <path d="M190 52 L204 44 M186 70 L210 56" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
            <text x="96" y="52" fontSize="22" fontWeight="800" fill={BLUE} fillOpacity="0.7">?</text>
            <Sparkle x={140} y={34} s={6} color={MINT} />
          </Svg>
          <HorseHead variant="violet" className="top-[30%] left-[10%] w-[32%]" />
          <HorseHead variant="violet" className="top-[30%] left-[60%] w-[26%] -scale-x-100 opacity-60" />
        </>
      );
  }
}

export function PersonaVisualArt({ visual, label }: { visual: PersonaVisual; label: string }) {
  return (
    <div role="img" aria-label={label} className="relative size-full overflow-hidden bg-linear-to-b from-[#ece6ff] to-[#f8f5ff] dark:from-[#2b5c5a] dark:to-[#21494a]">
      <Scene visual={visual} />
    </div>
  );
}
