/**
 * 용이의 왕관과 마리의 여왕관을 캐릭터 그림 위에 그린다.
 * 용이의 왕관은 옛 관리자 사무실 3D 용(지금은 지운 admin-office/office-models.ts createDragon)의 왕관을 그대로 옮겼다:
 * 금색(#f2c14e), 위가 조금 넓은 띠(반지름 0.22 / 0.19, 높이 0.16), 띠 둘레(반지름 0.17)에 고르게 선 뾰족한 끝 5개(반지름 0.06, 높이 0.16).
 * 마리의 여왕관은 같은 금색·같은 5개 끝을 쓰되, 띠를 가늘게 하고 끝마다 진주를, 앞에는 분홍 보석을 단다.
 * 그림은 한 번만 만들어 두고 캐릭터를 그릴 때마다 머리 위치에 얹는다.
 */

export type CrownKind = "king" | "queen";
/** 캐릭터 그림(앞·뒤·옆)에서 왕관 띠 아래 가운데가 놓이는 곳과 그림에서의 너비(px) */
export interface CrownFit {
  kind: CrownKind;
  w: number;
  front: [number, number];
  back: [number, number];
  side: [number, number];
}

/** 공식 캐릭터 그림(public/hq/v1/office/*-front·back·side.webp)에 맞춘 왕관 자리 */
export const CROWN_FITS: Record<"yongi" | "mari", CrownFit> = {
  yongi: { kind: "king", w: 112, front: [166, 64], back: [166, 62], side: [100, 56] },
  mari: { kind: "queen", w: 94, front: [142, 64], back: [126, 56], side: [72, 58] },
};

const GOLD = "#f2c14e";
/** 위에서 조금 내려다본 각도: 높이는 cos, 앞뒤 깊이는 sin만큼 화면 세로로 옮긴다 */
const TILT_COS = 0.97;
const TILT_SIN = 0.22;
/** 그림 1단위(왕관 반지름 1) = PX 픽셀로 그린다 (크게 그려 두고 줄여 쓴다) */
const PX = 560;

interface Spec {
  /** 띠 위·아래 반지름, 높이 */
  top: number;
  bottom: number;
  band: number;
  /** 끝이 서는 둘레 반지름, 끝 밑면 반지름, 끝 높이(앞 가운데 끝만 center) */
  ring: number;
  tipR: number;
  tip: number;
  center: number;
  pearl: number;
}

const SPECS: Record<CrownKind, Spec> = {
  king: { top: 0.22, bottom: 0.19, band: 0.16, ring: 0.17, tipR: 0.06, tip: 0.16, center: 0.16, pearl: 0 },
  queen: { top: 0.2, bottom: 0.18, band: 0.09, ring: 0.17, tipR: 0.045, tip: 0.12, center: 0.19, pearl: 0.026 },
};

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

const cache = new Map<string, { canvas: HTMLCanvasElement; w: number; base: number }>();

/** 왕관 그림: 띠 아래 가운데(base)를 기준으로 쓴다. w는 띠 위 지름에 해당하는 그림 너비. gems: 띠 앞 보석(뒷모습에서는 뺀다) */
function art(kind: CrownKind, gems: boolean) {
  const key = `${kind}|${gems}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const s = SPECS[kind];
  const cw = Math.ceil((s.top * 2 + 0.06) * PX);
  const ch = Math.ceil((s.band + s.center + s.pearl * 2 + 0.16) * PX);
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
  const g: CanvasRenderingContext2D = ctx;
  const cx = cw / 2;
  const base = ch - 0.08 * PX;
  // 왕관 좌표(x 오른쪽, y 위, z 앞) → 그림 좌표
  const P = (x: number, y: number, z: number): [number, number] => [cx + x * PX, base - y * TILT_COS * PX + z * TILT_SIN * PX];
  const ry = (r: number) => r * TILT_SIN * PX;

  // 끝: 둘레에 72도 간격, 하나는 정면을 본다
  const tips = Array.from({ length: 5 }, (_, i) => {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    return { x: Math.cos(a) * s.ring, z: Math.sin(a) * s.ring, h: i === 0 ? s.center : s.tip, front: i === 0 };
  }).sort((p, q) => p.z - q.z);
  const tipBase = s.band * 0.55;

  function drawTip(t: (typeof tips)[number]) {
    const back = t.z < 0;
    const [bx, by] = P(t.x, tipBase, t.z);
    const [ax, ay] = P(t.x, tipBase + t.h, t.z);
    const r = s.tipR * PX * (t.front ? 1.1 : 1);
    // 육각뿔: 빛 받는 왼쪽 면과 그늘진 오른쪽 면
    g.fillStyle = shade(GOLD, back ? -0.3 : 0.12);
    g.beginPath();
    g.moveTo(bx - r, by);
    g.lineTo(ax, ay);
    g.lineTo(bx + r * 0.15, by + ry(s.tipR) * 0.6);
    g.closePath();
    g.fill();
    g.fillStyle = shade(GOLD, back ? -0.42 : -0.16);
    g.beginPath();
    g.moveTo(bx + r * 0.15, by + ry(s.tipR) * 0.6);
    g.lineTo(ax, ay);
    g.lineTo(bx + r, by);
    g.closePath();
    g.fill();
    if (!back) {
      g.strokeStyle = "rgba(255,248,220,0.85)";
      g.lineWidth = PX * 0.006;
      g.beginPath();
      g.moveTo(bx - r * 0.55, by - 1);
      g.lineTo(ax, ay + PX * 0.01);
      g.stroke();
    }
    if (s.pearl) {
      const pr = s.pearl * PX * (t.front ? 1.25 : 1);
      const pg = g.createRadialGradient(ax - pr * 0.35, ay - pr * 0.4, pr * 0.1, ax, ay, pr);
      pg.addColorStop(0, "#ffffff");
      pg.addColorStop(0.7, back ? "#e6dcef" : "#fbf4ff");
      pg.addColorStop(1, back ? "#bfb2d2" : "#d9cbe8");
      g.fillStyle = pg;
      g.beginPath();
      g.arc(ax, ay, pr, 0, Math.PI * 2);
      g.fill();
    }
  }

  // 1) 뒤쪽 끝
  for (const t of tips) if (t.z < 0) drawTip(t);
  // 2) 띠 안쪽(뒷벽)
  const [, topY] = P(0, s.band, 0);
  g.fillStyle = shade(GOLD, -0.45);
  g.beginPath();
  g.ellipse(cx, topY, s.top * PX, ry(s.top), 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = shade(GOLD, -0.6);
  g.beginPath();
  g.ellipse(cx, topY + ry(s.top) * 0.15, s.top * PX * 0.9, ry(s.top) * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  // 3) 앞쪽 끝: 띠 안쪽에서 솟으므로 밑동은 띠 앞면이 가린다
  for (const t of tips) if (t.z >= 0) drawTip(t);
  // 4) 띠 앞면: 아래 타원 앞 반쪽 ~ 위 타원 앞 반쪽, 원통처럼 가로로 명암
  const [, botY] = P(0, 0, 0);
  const band = g.createLinearGradient(cx - s.top * PX, 0, cx + s.top * PX, 0);
  band.addColorStop(0, shade(GOLD, -0.35));
  band.addColorStop(0.28, shade(GOLD, 0.35));
  band.addColorStop(0.4, shade(GOLD, 0.55));
  band.addColorStop(0.62, GOLD);
  band.addColorStop(1, shade(GOLD, -0.42));
  g.fillStyle = band;
  g.beginPath();
  g.ellipse(cx, topY, s.top * PX, ry(s.top), 0, Math.PI, 0, true);
  g.ellipse(cx, botY, s.bottom * PX, ry(s.bottom), 0, 0, Math.PI, false);
  g.closePath();
  g.fill();
  // 위 테두리 빛, 아래 테두리 그늘
  g.lineWidth = PX * 0.012;
  g.strokeStyle = shade(GOLD, 0.6);
  g.beginPath();
  g.ellipse(cx, topY, s.top * PX, ry(s.top), 0, 0, Math.PI);
  g.stroke();
  g.strokeStyle = shade(GOLD, -0.4);
  g.beginPath();
  g.ellipse(cx, botY, s.bottom * PX, ry(s.bottom), 0, 0.15, Math.PI - 0.15);
  g.stroke();
  // 여왕관: 띠 앞의 분홍 보석과 양옆 하늘색 작은 보석
  if (kind === "queen" && gems) {
    const gem = (x: number, r: number, c: string) => {
      const z = Math.sqrt(Math.max(0, s.bottom * s.bottom - x * x));
      const [gx, gy] = P(x, s.band * 0.5, z);
      const rg = g.createRadialGradient(gx - r * 0.3, gy - r * 0.35, r * 0.1, gx, gy, r);
      rg.addColorStop(0, "#ffffff");
      rg.addColorStop(0.45, c);
      rg.addColorStop(1, shade(c, -0.35));
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(gx, gy, r * (z / s.bottom) ** 0.5, r, 0, 0, Math.PI * 2);
      g.fill();
    };
    gem(0, PX * 0.046, "#ff8fc0");
    gem(-0.11, PX * 0.028, "#8fc4ff");
    gem(0.11, PX * 0.028, "#8fc4ff");
  }

  const out = { canvas, w: s.top * 2 * PX, base };
  cache.set(key, out);
  return out;
}

/** 지금 좌표계(캐릭터 그림 좌표)에 왕관을 얹는다. view: 앞·뒤·옆 그림 중 어느 것 위인지 */
export function drawCrown(g: CanvasRenderingContext2D, fit: CrownFit, view: "front" | "back" | "side") {
  const a = art(fit.kind, view !== "back");
  const k = fit.w / a.w;
  const [x, y] = fit[view];
  g.drawImage(a.canvas, x - (a.canvas.width / 2) * k, y - a.base * k, a.canvas.width * k, a.canvas.height * k);
}
