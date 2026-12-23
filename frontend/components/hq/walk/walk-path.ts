import { TILE_KINDS, type FloorPlan, type WalkCell, type WalkDirection } from "./floor-plan";

// 걷는 방의 길찾기. 칸 수가 적어(16×10 정도) 너비 우선 탐색으로 충분하다.

export const DIRECTION_STEPS: Record<WalkDirection, WalkCell> = {
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const ARROW_KEYS: Record<string, WalkDirection> = {
  ArrowDown: "down",
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export function cellKey(cell: WalkCell): string {
  return `${cell.x},${cell.y}`;
}

/** 지나갈 수 없는 칸: 바닥이 아닌 칸 + 자리(에이전트·구성원)가 놓인 칸 */
export function blockedCells(plan: FloorPlan, occupied: readonly WalkCell[]): Set<string> {
  const blocked = new Set(occupied.map(cellKey));
  plan.tiles.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile in TILE_KINDS) blocked.add(cellKey({ x, y }));
    });
  });
  return blocked;
}

export function isWalkable(plan: FloorPlan, blocked: Set<string>, cell: WalkCell): boolean {
  return cell.x >= 0 && cell.y >= 0 && cell.x < plan.cols && cell.y < plan.rows && !blocked.has(cellKey(cell));
}

/** from에서 to까지 막힌 칸을 피해 가는 가장 짧은 길 (출발 칸 제외). 갈 수 없으면 null */
export function findPath(plan: FloorPlan, blocked: Set<string>, from: WalkCell, to: WalkCell): WalkCell[] | null {
  if (!isWalkable(plan, blocked, to)) return null;
  const previous = new Map<string, WalkCell | null>([[cellKey(from), null]]);
  const queue: WalkCell[] = [from];
  while (queue.length > 0) {
    const current = queue.shift() as WalkCell;
    if (current.x === to.x && current.y === to.y) {
      const path: WalkCell[] = [];
      for (let cell: WalkCell | null = current; cell && cellKey(cell) !== cellKey(from); cell = previous.get(cellKey(cell)) ?? null) {
        path.unshift(cell);
      }
      return path;
    }
    for (const step of Object.values(DIRECTION_STEPS)) {
      const next = { x: current.x + step.x, y: current.y + step.y };
      if (!previous.has(cellKey(next)) && isWalkable(plan, blocked, next)) {
        previous.set(cellKey(next), current);
        queue.push(next);
      }
    }
  }
  return null;
}

/** 한 칸 이동의 방향 */
export function stepDirection(from: WalkCell, to: WalkCell): WalkDirection {
  if (to.x > from.x) return "right";
  if (to.x < from.x) return "left";
  return to.y < from.y ? "up" : "down";
}
