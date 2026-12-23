// 층별 걷는 방 배치. 한 글자 = 한 칸. 화면 표시용 정보만 담는다 (권한·업무 데이터 없음).
// '.' 바닥, '#' 벽, 'd' 책상, 'p' 화분, 'b' 책장, 's' 소파. 바닥이 아닌 칸은 지나갈 수 없다.

export type WalkCell = { x: number; y: number };
export type WalkDirection = "down" | "up" | "left" | "right";
export type TileKind = "wall" | "desk" | "plant" | "shelf" | "sofa";

export type FloorPlan = {
  cols: number;
  rows: number;
  tiles: readonly string[];
  /** 내 캐릭터가 처음 서는 칸 (바닥이어야 한다) */
  start: WalkCell;
};

export const TILE_KINDS: Record<string, TileKind> = { "#": "wall", d: "desk", p: "plant", b: "shelf", s: "sofa" };

/** 4F 메일 · AI 에이전트실: 위쪽 책상 줄에 에이전트 자리, 가운데 회의 책상, 아래 문 */
export const FLOOR4_PLAN: FloorPlan = {
  cols: 16,
  rows: 10,
  tiles: [
    "################",
    "#..dd....dd..bb#",
    "#..............#",
    "#.p..........p.#",
    "#....dddd......#",
    "#....dddd......#",
    "#..............#",
    "#.ss........p..#",
    "#..............#",
    "#######..#######",
  ],
  start: { x: 7, y: 8 },
};
