// /hq 첫 화면의 본사 외관 그림 (장식용 SVG). 디자인 기준: 사용자가 제공한 "구름 위 TIDEQUUS 본사 광장" 시안.
// 시안의 건물 형태(5층 곡선 테라스 건물, 아치 입구와 중앙 탑), 파스텔 색감, 구름·정원·분수 분위기만 옮겨 그렸다.
// 시안 속 캐릭터·로고·글자는 쓰지 않는다. 로고·공식 캐릭터·버튼은 이 그림 위에 실제 HTML로 겹쳐 놓는다.
// 좌표계: viewBox 1200×780, 지면 y=640, 층 높이 84 (1F 556–640 … 5F 220–304). hq-exterior.tsx의 겹침 위치와 맞춘다.

export const ART_WIDTH = 1200;
export const ART_HEIGHT = 780;
export const GROUND_Y = 640;
export const FLOOR_HEIGHT = 84;

const CREAM = "#fffaf1";
const CREAM_SHADE = "#f1e6d2";
const TRIM = "#e9d9bb";
const GOLD = "#dcb259";
const LEAF = "#86c98f";
const LEAF_DARK = "#5fae74";

/** f층 슬래브의 위쪽 y */
export function floorTop(floor: number): number {
  return GROUND_Y - floor * FLOOR_HEIGHT;
}

function Cloud({ x, y, s = 1, opacity = 0.95 }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#ffffff" opacity={opacity}>
      <ellipse cx="0" cy="0" rx="70" ry="26" />
      <ellipse cx="-42" cy="-10" rx="38" ry="28" />
      <ellipse cx="8" cy="-28" rx="44" ry="36" />
      <ellipse cx="52" cy="-8" rx="34" ry="26" />
    </g>
  );
}

function FloatingIsland({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-70 0 Q0 18 70 0 L18 92 Q0 112 -14 86 Z" fill="#cfc6e6" />
      <path d="M-70 0 Q0 18 70 0 L40 34 Q0 46 -44 30 Z" fill="#b9b0d8" opacity="0.6" />
      <ellipse cx="0" cy="0" rx="72" ry="16" fill={LEAF} />
      <rect x="-22" y="-46" width="44" height="44" rx="6" fill={CREAM} />
      <rect x="-34" y="-30" width="16" height="28" rx="4" fill={CREAM} />
      <rect x="18" y="-34" width="16" height="32" rx="4" fill={CREAM} />
      <path d="M-26 -46 L0 -78 L26 -46 Z" fill="#9fc0f5" />
      <path d="M-38 -30 L-26 -50 L-14 -30 Z" fill="#9fc0f5" />
      <path d="M14 -34 L26 -54 L38 -34 Z" fill="#9fc0f5" />
      <circle cx="-48" cy="-6" r="12" fill={LEAF_DARK} />
      <circle cx="50" cy="-6" r="10" fill={LEAF_DARK} />
    </g>
  );
}

function Airship({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="0" rx="74" ry="30" fill="#f3efff" stroke="#c9bdf0" strokeWidth="3" />
      <path d="M-74 0 H74" stroke="#d8cff6" strokeWidth="3" />
      <path d="M62 -6 L92 -24 L90 22 L62 6 Z" fill="#c9bdf0" />
      <path d="M-26 28 L-18 44 H18 L26 28" fill="none" stroke={GOLD} strokeWidth="3" />
      <rect x="-22" y="44" width="44" height="14" rx="6" fill={CREAM} stroke={GOLD} strokeWidth="2" />
    </g>
  );
}

function Shrubs({ x1, x2, y, step = 58 }: { x1: number; x2: number; y: number; step?: number }) {
  const items: number[] = [];
  for (let x = x1; x <= x2; x += step) items.push(x);
  return (
    <g>
      {items.map((x, index) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx="20" ry="13" fill={index % 2 ? LEAF : LEAF_DARK} />
          <circle cx={x + 10} cy={y - 6} r="7" fill={index % 3 === 0 ? "#f6e9ff" : "#ffffff"} opacity="0.9" />
        </g>
      ))}
    </g>
  );
}

/** 한쪽 날개의 한 층. side=-1 왼쪽, 1 오른쪽. 위층으로 갈수록 바깥쪽이 조금씩 들어간다. */
function WingFloor({ floor, side }: { floor: number; side: -1 | 1 }) {
  const top = floorTop(floor);
  const inset = (floor - 1) * 18;
  const outer = side === -1 ? 200 + inset : 1000 - inset;
  const inner = side === -1 ? 520 : 680;
  const x = Math.min(outer, inner);
  const width = Math.abs(inner - outer);
  const glassX = side === -1 ? x + 30 : x + 10;
  const glassWidth = width - 40;
  const mullions: number[] = [];
  for (let mx = glassX + 36; mx < glassX + glassWidth - 10; mx += 36) mullions.push(mx);
  return (
    <g>
      <rect x={x} y={top} width={width} height={FLOOR_HEIGHT} rx="40" fill="url(#hq-cream)" stroke={TRIM} strokeWidth="2" />
      <rect x={glassX} y={top + 12} width={glassWidth} height="48" rx="10" fill="url(#hq-glass)" />
      {mullions.map((mx) => (
        <line key={mx} x1={mx} y1={top + 12} x2={mx} y2={top + 60} stroke="#ffffff" strokeWidth="3" opacity="0.85" />
      ))}
      <rect x={glassX} y={top + 12} width={glassWidth} height="10" rx="5" fill="#ffffff" opacity="0.35" />
      {/* 테라스 난간과 화단 */}
      <rect x={x - 6} y={top + 64} width={width + 12} height="16" rx="8" fill="#fffdf8" stroke={TRIM} strokeWidth="2" />
      <rect x={x + 4} y={top + 56} width={width - 8} height="9" rx="4" fill="#cfe3ff" opacity="0.55" />
      <Shrubs x1={x + 30} x2={x + width - 20} y={top + 64} step={side === -1 ? 62 : 66} />
    </g>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-5" y="-6" width="10" height="34" rx="4" fill="#b48a63" />
      <circle cx="0" cy="-30" r="30" fill={LEAF_DARK} />
      <circle cx="-18" cy="-14" r="20" fill={LEAF} />
      <circle cx="18" cy="-16" r="22" fill={LEAF} />
    </g>
  );
}

function LampPost({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 5} y="470" width="10" height="210" rx="4" fill={GOLD} />
      <circle cx={x} cy="462" r="24" fill="#fff6dc" stroke={GOLD} strokeWidth="4" />
      <circle cx={x} cy="462" r="40" fill="#fff3c4" opacity="0.35" />
      <path d={`M${x + 6} 500 h46 v86 l-23 -14 l-23 14 Z`} fill="#7fa6ec" />
      <g transform={`translate(${x + 29} 536) scale(0.32)`} fill="#ffffff">
        <ellipse cx="0" cy="0" rx="40" ry="18" />
        <ellipse cx="-16" cy="-12" rx="22" ry="18" />
        <ellipse cx="14" cy="-16" rx="24" ry="20" />
      </g>
    </g>
  );
}

function FlowerBed({ x, y, width, flip = false }: { x: number; y: number; width: number; flip?: boolean }) {
  const colors = ["#c9b6f2", "#ffffff", "#b6d2ff", "#f3d9ff", "#ffffff"];
  const dots: { cx: number; cy: number; color: string }[] = [];
  for (let i = 0; i < Math.floor(width / 22); i += 1) {
    dots.push({ cx: x + 12 + i * 22, cy: y - 6 - ((i * 7) % 12), color: colors[i % colors.length] });
  }
  return (
    <g transform={flip ? `translate(${2 * x + width} 0) scale(-1 1)` : undefined}>
      <rect x={x} y={y - 18} width={width} height="40" rx="20" fill={LEAF_DARK} />
      <rect x={x} y={y - 24} width={width} height="26" rx="13" fill={LEAF} />
      {dots.map((dot) => (
        <circle key={dot.cx} cx={dot.cx} cy={dot.cy} r="8" fill={dot.color} />
      ))}
    </g>
  );
}

export function HqExteriorArt({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${ART_WIDTH} ${ART_HEIGHT}`} className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hq-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9d0ff" />
          <stop offset="0.55" stopColor="#e3eeff" />
          <stop offset="1" stopColor="#f5effe" />
        </linearGradient>
        <radialGradient id="hq-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hq-cream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={CREAM} />
          <stop offset="1" stopColor={CREAM_SHADE} />
        </linearGradient>
        <linearGradient id="hq-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fc6fb" />
          <stop offset="1" stopColor="#dcebff" />
        </linearGradient>
        <linearGradient id="hq-warm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d8" />
          <stop offset="1" stopColor="#ffd9a3" />
        </linearGradient>
        <linearGradient id="hq-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe0ff" />
          <stop offset="1" stopColor="#8fc2f5" />
        </linearGradient>
      </defs>

      {/* 하늘·햇빛·구름 */}
      <rect width={ART_WIDTH} height={ART_HEIGHT} fill="url(#hq-sky)" />
      <circle cx="930" cy="120" r="210" fill="url(#hq-sun)" />
      <Cloud x={120} y={90} s={1.2} />
      <Cloud x={420} y={60} s={0.7} opacity={0.85} />
      <Cloud x={1110} y={190} s={1.1} />
      <Cloud x={760} y={70} s={0.6} opacity={0.8} />
      <FloatingIsland x={150} y={265} s={0.9} />
      <FloatingIsland x={1070} y={330} s={0.8} />
      <Airship x={960} y={110} />

      {/* 뒤쪽 숲과 구름 띠 */}
      <Tree x={150} y={600} s={1.2} />
      <Tree x={1050} y={600} s={1.2} />
      <Tree x={90} y={620} />
      <Tree x={1115} y={620} />
      <Cloud x={70} y={560} s={1.4} opacity={0.75} />
      <Cloud x={1140} y={560} s={1.4} opacity={0.75} />

      {/* 날개 (1F~5F) */}
      {[5, 4, 3, 2, 1].map((floor) => (
        <g key={floor}>
          <WingFloor floor={floor} side={-1} />
          <WingFloor floor={floor} side={1} />
        </g>
      ))}
      {/* 옥상 정원 */}
      <Shrubs x1={300} x2={500} y={floorTop(5) - 2} step={50} />
      <Shrubs x1={700} x2={900} y={floorTop(5) - 2} step={50} />
      <Tree x={330} y={floorTop(5) - 6} s={0.55} />
      <Tree x={870} y={floorTop(5) - 6} s={0.55} />
      {/* 오른쪽 작은 돔 탑 */}
      <rect x="868" y="168" width="64" height="56" rx="10" fill="url(#hq-cream)" stroke={TRIM} strokeWidth="2" />
      <path d="M864 172 Q900 120 936 172 Z" fill={CREAM} stroke={TRIM} strokeWidth="2" />
      <rect x="884" y="182" width="32" height="30" rx="8" fill="url(#hq-glass)" />
      <line x1="900" y1="132" x2="900" y2="112" stroke={GOLD} strokeWidth="3" />

      {/* 중앙 탑 */}
      <path d="M505 640 V220 Q505 120 600 112 Q695 120 695 220 V640 Z" fill="url(#hq-cream)" stroke={GOLD} strokeWidth="3" />
      <path d="M520 640 V226 Q520 136 600 129 Q680 136 680 226 V640" fill="none" stroke={TRIM} strokeWidth="2" />
      {/* 엠블럼 자리 (HTML 로고가 겹쳐진다) */}
      <circle cx="600" cy="178" r="54" fill="#ffffff" stroke={GOLD} strokeWidth="4" />
      <circle cx="600" cy="178" r="46" fill="#eef4ff" />
      {/* 꼭대기 별 */}
      <path d="M600 52 L610 84 L642 90 L610 98 L600 130 L590 98 L558 90 L590 84 Z" fill="#f6d77a" stroke={GOLD} strokeWidth="2" />
      {/* 큰 아치 창 (2F~4F) */}
      <path d="M538 548 V340 Q538 270 600 266 Q662 270 662 340 V548 Z" fill="url(#hq-glass)" stroke={GOLD} strokeWidth="3" />
      {[562, 586, 614, 638].map((mx) => (
        <line key={mx} x1={mx} y1="290" x2={mx} y2="548" stroke="#ffffff" strokeWidth="3" opacity="0.85" />
      ))}
      {[340, 400, 460, 510].map((my) => (
        <line key={my} x1="538" y1={my} x2="662" y2={my} stroke="#ffffff" strokeWidth="3" opacity="0.85" />
      ))}

      {/* 1F 아치 입구 */}
      <path d="M540 640 V598 Q540 560 600 556 Q660 560 660 598 V640 Z" fill="url(#hq-warm)" stroke={GOLD} strokeWidth="4" />
      <line x1="600" y1="560" x2="600" y2="640" stroke={GOLD} strokeWidth="3" />
      <path d="M400 640 V604 Q400 578 436 576 Q472 578 472 604 V640 Z" fill="url(#hq-warm)" stroke={GOLD} strokeWidth="3" />
      <path d="M728 640 V604 Q728 578 764 576 Q800 578 800 604 V640 Z" fill="url(#hq-warm)" stroke={GOLD} strokeWidth="3" />
      {/* 입구 위 구름 차양 */}
      <Cloud x={600} y={556} s={1.55} />
      <Cloud x={470} y={566} s={0.8} opacity={0.9} />
      <Cloud x={730} y={566} s={0.8} opacity={0.9} />

      {/* 광장·분수 */}
      <ellipse cx="600" cy="712" rx="560" ry="86" fill="#f3eee6" />
      <ellipse cx="600" cy="706" rx="420" ry="58" fill="none" stroke="#e6dccb" strokeWidth="3" />
      <ellipse cx="600" cy="702" rx="300" ry="40" fill="none" stroke="#e6dccb" strokeWidth="3" />
      <rect x="560" y="640" width="80" height="22" rx="4" fill="#f7f1e6" stroke={TRIM} strokeWidth="2" />
      <ellipse cx="600" cy="700" rx="150" ry="30" fill="#f7f1e6" stroke={GOLD} strokeWidth="3" />
      <ellipse cx="600" cy="696" rx="132" ry="22" fill="url(#hq-water)" />
      <ellipse cx="560" cy="692" rx="26" ry="5" fill="#ffffff" opacity="0.6" />
      <ellipse cx="648" cy="698" rx="20" ry="4" fill="#ffffff" opacity="0.6" />

      {/* 정원·가로등 */}
      <FlowerBed x={20} y={720} width={300} />
      <FlowerBed x={880} y={720} width={300} flip />
      <LampPost x={250} />
      <LampPost x={900} />
    </svg>
  );
}
