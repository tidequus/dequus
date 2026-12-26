/**
 * 공식 마리의 금메달 목걸이. 4층 에이전트와 1층 안내 NPC 마리만 건다 (회원·팀원은 장식 없음, 왕관은 오너 용이만).
 * 공식 마리 그림(public/hq/v1/office/mari-front·side.webp)의 턱 아래 가슴에 맞췄다. 뒷모습에서는 갈기에 가려 그리지 않는다.
 * 금색은 왕관(crown-art.ts)과 같은 #f2c14e를 쓴다.
 */

/** 그림 좌표(px): 메달 가운데와 가로·세로 반지름, 줄이 목에 걸리는 두 점, 줄이 처지는 높이 */
export interface MedalView {
  at: [number, number];
  rx: number;
  ry: number;
  ends: [[number, number], [number, number]];
  sag: number;
}

export interface MedalFit {
  front: MedalView;
  side: MedalView;
}

export const MARI_MEDAL: MedalFit = {
  front: { at: [142, 272], rx: 18, ry: 18, ends: [[112, 236], [172, 236]], sag: 258 },
  side: { at: [74, 268], rx: 11, ry: 17, ends: [[118, 236], [118, 236]], sag: 250 },
};

const GOLD = "#f2c14e";
const CHAIN = "#d6a028";
const RIM = "#a8740f";

export function drawMedal(g: CanvasRenderingContext2D, fit: MedalFit, view: "front" | "side") {
  const { at, rx, ry, ends, sag } = fit[view];
  const top: [number, number] = [at[0], at[1] - ry];
  g.save();
  g.strokeStyle = CHAIN;
  g.lineWidth = 3;
  g.lineCap = "round";
  for (const end of ends) {
    g.beginPath();
    g.moveTo(end[0], end[1]);
    g.quadraticCurveTo((end[0] + top[0]) / 2, sag, top[0], top[1]);
    g.stroke();
  }
  const fill = g.createRadialGradient(at[0] - rx * 0.35, at[1] - ry * 0.35, 1, at[0], at[1], Math.max(rx, ry));
  fill.addColorStop(0, "#ffeaa6");
  fill.addColorStop(0.55, GOLD);
  fill.addColorStop(1, "#c99520");
  g.fillStyle = fill;
  g.strokeStyle = RIM;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(at[0], at[1], rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.strokeStyle = "#fff0b8";
  g.beginPath();
  g.ellipse(at[0], at[1], rx * 0.6, ry * 0.6, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}
