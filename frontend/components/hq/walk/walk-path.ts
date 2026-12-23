import type { FloorArt, WalkDirection, WalkPoint } from "./floor-plan";

// 걷는 영역(다각형) 안에서만 움직이는 길찾기. 계산은 그림 픽셀 단위로 해서 가로·세로 비율이 달라도 거리가 맞게 한다.
// 다각형이 오목할 수 있어, 곧장 못 가면 다각형 꼭짓점을 거쳐 가는 가장 짧은 길을 찾는다 (꼭짓점 20개 미만이라 충분히 빠르다).

const EDGE_TOLERANCE_PX = 2;

export const ARROW_KEYS: Record<string, WalkDirection> = {
  ArrowDown: "down",
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowRight: "right",
};

type Px = { x: number; y: number };

const toPx = (art: FloorArt, point: WalkPoint): Px => ({ x: (point.x / 100) * art.width, y: (point.y / 100) * art.height });
const toPercent = (art: FloorArt, px: Px): WalkPoint => ({ x: (px.x / art.width) * 100, y: (px.y / art.height) * 100 });
const polygonPx = (art: FloorArt): Px[] => art.walkArea.map(([x, y]) => toPx(art, { x, y }));

/** 두 점 사이 거리 (그림 픽셀) */
export function distancePx(art: FloorArt, a: WalkPoint, b: WalkPoint): number {
  const pa = toPx(art, a);
  const pb = toPx(art, b);
  return Math.hypot(pa.x - pb.x, pa.y - pb.y);
}

function distanceToSegment(p: Px, a: Px, b: Px): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** 다각형 안이거나 테두리 위인가 */
function insidePx(polygon: Px[], p: Px): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (distanceToSegment(p, a, b) <= EDGE_TOLERANCE_PX) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function isInsideWalkArea(art: FloorArt, point: WalkPoint): boolean {
  return insidePx(polygonPx(art), toPx(art, point));
}

function segmentInside(polygon: Px[], a: Px, b: Px): boolean {
  const samples = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    if (!insidePx(polygon, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false;
  }
  return true;
}

/** from에서 to까지 영역 안으로만 가는 꺾은선 (출발점 제외). to가 영역 밖이거나 갈 수 없으면 null */
export function findWalkRoute(art: FloorArt, from: WalkPoint, to: WalkPoint): WalkPoint[] | null {
  const polygon = polygonPx(art);
  const start = toPx(art, from);
  const goal = toPx(art, to);
  if (!insidePx(polygon, goal)) return null;
  if (segmentInside(polygon, start, goal)) return [to];

  // 노드: 0 = 출발, 1 = 도착, 2.. = 다각형 꼭짓점. 다익스트라.
  const nodes = [start, goal, ...polygon];
  const cost = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const done = nodes.map(() => false);
  cost[0] = 0;
  for (;;) {
    let current = -1;
    nodes.forEach((_, i) => {
      if (!done[i] && cost[i] < Infinity && (current === -1 || cost[i] < cost[current])) current = i;
    });
    if (current === -1) return null;
    if (current === 1) break;
    done[current] = true;
    nodes.forEach((node, i) => {
      if (done[i] || i === current) return;
      const length = Math.hypot(node.x - nodes[current].x, node.y - nodes[current].y);
      if (cost[current] + length < cost[i] && segmentInside(polygon, nodes[current], node)) {
        cost[i] = cost[current] + length;
        previous[i] = current;
      }
    });
  }
  const route: WalkPoint[] = [];
  for (let i = 1; i > 0; i = previous[i]) route.unshift(i === 1 ? to : toPercent(art, nodes[i]));
  return route;
}

/** 돌아다니는 에이전트의 다음 목적지: 지금 위치에서 너무 멀지 않은 영역 안의 임의의 점. 못 찾으면 null */
export function randomNearbyPoint(art: FloorArt, from: WalkPoint, maxPx: number): WalkPoint | null {
  const xs = art.walkArea.map(([x]) => x);
  const ys = art.walkArea.map(([, y]) => y);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = {
      x: Math.min(...xs) + Math.random() * (Math.max(...xs) - Math.min(...xs)),
      y: Math.min(...ys) + Math.random() * (Math.max(...ys) - Math.min(...ys)),
    };
    const distance = distancePx(art, from, candidate);
    if (distance >= 30 && distance <= maxPx && isInsideWalkArea(art, candidate)) return candidate;
  }
  return null;
}

/** 방향키 한 번에 가는 거리 (그림 픽셀) */
export const KEY_STEP_PX = 14;

/** 방향키 한 걸음 뒤의 위치. 영역 밖이면 null */
export function keyStep(art: FloorArt, from: WalkPoint, direction: WalkDirection): WalkPoint | null {
  const px = toPx(art, from);
  const next = {
    x: px.x + (direction === "left" ? -KEY_STEP_PX : direction === "right" ? KEY_STEP_PX : 0),
    y: px.y + (direction === "up" ? -KEY_STEP_PX : direction === "down" ? KEY_STEP_PX : 0),
  };
  return insidePx(polygonPx(art), next) ? toPercent(art, next) : null;
}

/** 이동 방향 (그림 픽셀 기준으로 가로·세로 중 더 크게 움직인 쪽) */
export function moveDirection(art: FloorArt, from: WalkPoint, to: WalkPoint): WalkDirection {
  const a = toPx(art, from);
  const b = toPx(art, to);
  if (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)) return b.x >= a.x ? "right" : "left";
  return b.y < a.y ? "up" : "down";
}
