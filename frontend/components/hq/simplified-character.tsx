import type { CharacterColor, SimplifiedCharacterSpec } from "./hq-types";

// 라운지·교육생·팀원·AI 에이전트용 "단순화 용·말" 임시 SVG (2단계 목업).
// 공식 캐릭터 용이·마리를 대신하지 않는 별도 라인이다. 확정 원화를 받으면 레이어 파일로 바꾼다.
// 레이어 기준(design/hq/phase1-design.md 6장): 512×512 캔버스, 발 바닥 중앙 (256, 480),
// 그리는 순서 body → wings_tail → mane → face → glasses·hat(accessory) → prop.

type Palette = { body: string; belly: string; accent: string };

const DRAGON_PALETTE: Record<CharacterColor, Palette> = {
  sky: { body: "#5b9bff", belly: "#eef4ff", accent: "#a9c6ff" },
  mint: { body: "#45bf9d", belly: "#ecfbf5", accent: "#9fe3cf" },
  lavender: { body: "#9580e6", belly: "#f3efff", accent: "#c7b9f5" },
  peach: { body: "#f59173", belly: "#fff3ec", accent: "#ffc4ae" },
  cream: { body: "#e8b84f", belly: "#fffaeb", accent: "#f6dc98" },
};

// 말은 몸이 흰색이고 갈기 색으로 구별한다.
const HORSE_MANE: Record<CharacterColor, string> = {
  sky: "#86b4ff",
  mint: "#6fd3b6",
  lavender: "#b49ef0",
  peach: "#ffa552",
  cream: "#efc779",
};

const INK = "#1f2a66";
const LINE = "#3b3560";

type SimplifiedCharacterProps = {
  spec: SimplifiedCharacterSpec;
  label: string;
  className?: string;
};

export function SimplifiedCharacter({ spec, label, className }: SimplifiedCharacterProps) {
  const isDragon = spec.base_key === "dragon";
  const dragon = DRAGON_PALETTE[spec.color_variant];
  const mane = HORSE_MANE[spec.color_variant];
  const body = isDragon ? dragon.body : "#fffdf8";
  const outline = isDragon ? "none" : "#e6def5";

  return (
    <svg role="img" aria-label={label} viewBox="0 0 512 512" className={className}>
      <ellipse cx="256" cy="488" rx="118" ry="14" fill="#2f1c58" opacity="0.12" />

      {/* wings_tail: 몸 뒤 */}
      {isDragon ? (
        <g>
          <path d="M178 360 C120 330 92 290 86 250 C120 262 140 262 160 250 C160 290 172 320 196 340 Z" fill={dragon.accent} />
          <path d="M334 360 C392 330 420 290 426 250 C392 262 372 262 352 250 C352 290 340 320 316 340 Z" fill={dragon.accent} />
          <path d="M320 448 C380 456 420 440 438 396 C442 384 456 384 452 400 C444 452 392 482 318 472 Z" fill={body} />
        </g>
      ) : (
        <g fill={mane}>
          <circle cx="352" cy="430" r="30" />
          <circle cx="384" cy="452" r="26" />
          <circle cx="372" cy="404" r="22" />
        </g>
      )}

      {/* body */}
      <ellipse cx="256" cy="398" rx="90" ry="78" fill={body} stroke={outline} strokeWidth="4" />
      <ellipse cx="172" cy="392" rx="22" ry="30" fill={body} stroke={outline} strokeWidth="4" />
      <ellipse cx="340" cy="392" rx="22" ry="30" fill={body} stroke={outline} strokeWidth="4" />
      {isDragon && <ellipse cx="256" cy="410" rx="56" ry="54" fill={dragon.belly} />}
      <ellipse cx="212" cy="468" rx="34" ry="18" fill={isDragon ? body : "#a99cf0"} />
      <ellipse cx="300" cy="468" rx="34" ry="18" fill={isDragon ? body : "#a99cf0"} />

      {/* 머리 뒤 장식: 용은 가시, 말은 귀 */}
      {isDragon ? (
        <path d="M240 100 L256 64 L272 100 Z" fill={dragon.accent} />
      ) : (
        <g>
          <path d="M164 140 C160 108 168 82 184 64 C200 86 208 110 206 132 Z" fill={body} stroke={outline} strokeWidth="4" />
          <path d="M176 128 C176 108 180 92 186 82 C194 96 198 110 196 124 Z" fill="#ffc6d6" />
          <path d="M348 140 C352 108 344 82 328 64 C312 86 304 110 306 132 Z" fill={body} stroke={outline} strokeWidth="4" />
          <path d="M336 128 C336 108 332 92 326 82 C318 96 314 110 316 124 Z" fill="#ffc6d6" />
        </g>
      )}

      {/* 머리 */}
      <circle cx="256" cy="228" r="132" fill={body} stroke={outline} strokeWidth="4" />
      {!isDragon && <ellipse cx="256" cy="292" rx="62" ry="40" fill="#fff4f0" />}
      {/* 용 뿔: 머리 위에 겹쳐 보이게 머리 다음에 그린다 */}
      {isDragon && (
        <g fill="#fff6e3" stroke={dragon.accent} strokeWidth="4" strokeLinejoin="round">
          <path d="M168 142 C158 112 162 84 178 62 C194 84 204 110 206 132 Z" />
          <path d="M344 142 C354 112 350 84 334 62 C318 84 308 110 306 132 Z" />
        </g>
      )}

      {/* mane: 말 앞머리 (눈을 가리지 않게 이마 위에만) */}
      {!isDragon && (
        <g fill={mane}>
          <circle cx="210" cy="112" r="30" />
          <circle cx="250" cy="100" r="34" />
          <circle cx="292" cy="108" r="30" />
          <circle cx="322" cy="134" r="22" />
          <circle cx="132" cy="214" r="26" />
          <circle cx="126" cy="256" r="22" />
        </g>
      )}

      {/* face */}
      <Face expression={spec.expression} mouthY={isDragon ? 292 : 308} />
      <ellipse cx="172" cy="282" rx="20" ry="12" fill="#ff8fb1" opacity="0.45" />
      <ellipse cx="340" cy="282" rx="20" ry="12" fill="#ff8fb1" opacity="0.45" />
      <circle cx="240" cy={isDragon ? 272 : 288} r="4" fill={isDragon ? INK : "#c9a9b0"} opacity="0.6" />
      <circle cx="272" cy={isDragon ? 272 : 288} r="4" fill={isDragon ? INK : "#c9a9b0"} opacity="0.6" />

      <Accessory kind={spec.accessory} />
      <Prop kind={spec.prop} />
    </svg>
  );
}

function Face({ expression, mouthY }: { expression: SimplifiedCharacterSpec["expression"]; mouthY: number }) {
  const openEye = (cx: number) => (
    <g key={cx}>
      <ellipse cx={cx} cy="232" rx="22" ry={expression === "calm" ? 18 : 27} fill={INK} />
      <circle cx={cx + 7} cy="222" r="7" fill="#ffffff" />
    </g>
  );
  const happyEye = (cx: number) => (
    <path key={cx} d={`M${cx - 22} 238 Q${cx} 210 ${cx + 22} 238`} fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
  );

  const eyes =
    expression === "joy"
      ? [happyEye(206), happyEye(306)]
      : expression === "wink"
        ? [openEye(206), happyEye(306)]
        : [openEye(206), openEye(306)];

  const mouth =
    expression === "joy" ? (
      <path d={`M232 ${mouthY - 6} Q256 ${mouthY + 34} 280 ${mouthY - 6} Z`} fill="#e9536f" />
    ) : (
      <path
        d={`M236 ${mouthY - 4} Q256 ${mouthY + (expression === "calm" ? 8 : 16)} 276 ${mouthY - 4}`}
        fill="none"
        stroke={INK}
        strokeWidth="7"
        strokeLinecap="round"
      />
    );

  return (
    <g>
      {eyes}
      {mouth}
    </g>
  );
}

function Accessory({ kind }: { kind: SimplifiedCharacterSpec["accessory"] }) {
  switch (kind) {
    case "glasses":
      return (
        <g fill="#ffffff" fillOpacity="0.15" stroke={LINE} strokeWidth="6">
          <circle cx="206" cy="232" r="34" />
          <circle cx="306" cy="232" r="34" />
          <path d="M240 232 H272" fill="none" />
        </g>
      );
    case "ribbon":
      return (
        <g fill="#ff8fb1">
          <path d="M326 96 L292 74 L296 118 Z" />
          <path d="M326 96 L360 74 L356 118 Z" />
          <circle cx="326" cy="96" r="12" fill="#ff6f9a" />
        </g>
      );
    case "headset":
      return (
        <g>
          <path d="M128 228 C128 120 384 120 384 228" fill="none" stroke="#4a4970" strokeWidth="12" strokeLinecap="round" />
          <rect x="112" y="210" width="30" height="52" rx="12" fill="#4a4970" />
          <rect x="370" y="210" width="30" height="52" rx="12" fill="#4a4970" />
          <path d="M130 258 C140 300 176 310 214 306" fill="none" stroke="#4a4970" strokeWidth="6" strokeLinecap="round" />
          <circle cx="216" cy="306" r="8" fill="#4a4970" />
        </g>
      );
    case "cap":
      return (
        <g fill="#5b3fa3">
          <path d="M196 116 C200 70 312 70 316 116 Z" />
          <path d="M300 112 C330 108 356 112 372 122 C350 128 324 126 300 122 Z" />
          <circle cx="256" cy="76" r="8" fill="#f3c969" />
        </g>
      );
    default:
      return null;
  }
}

function Prop({ kind }: { kind: SimplifiedCharacterSpec["prop"] }) {
  switch (kind) {
    case "laptop":
      return (
        <g>
          <rect x="192" y="388" width="128" height="74" rx="8" fill="#d9ccf5" stroke="#5b3fa3" strokeWidth="5" />
          <rect x="176" y="458" width="160" height="12" rx="6" fill="#5b3fa3" />
          <circle cx="256" cy="424" r="8" fill="#ffffff" />
        </g>
      );
    case "book":
      return (
        <g>
          <rect x="206" y="384" width="100" height="80" rx="6" fill="#5b9bff" stroke="#2f4fa8" strokeWidth="5" />
          <path d="M256 388 V460" stroke="#eef4ff" strokeWidth="4" />
          <circle cx="282" cy="412" r="9" fill="#f3c969" />
        </g>
      );
    case "coffee":
      return (
        <g>
          <path d="M330 376 H370 L364 432 H336 Z" fill="#fff6e3" stroke="#a0714f" strokeWidth="5" strokeLinejoin="round" />
          <rect x="324" y="366" width="52" height="12" rx="6" fill="#a0714f" />
          <rect x="334" y="398" width="32" height="14" fill="#c9a07a" />
        </g>
      );
    default:
      return null;
  }
}
