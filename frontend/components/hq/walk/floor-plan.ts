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
  /** 구성원이 앉는 바닥 칸 (앞에서부터 채운다) */
  seats?: readonly WalkCell[];
  /** 오너(용이) 자리 (3F) */
  ownerSeat?: WalkCell;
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

const row = (y: number, xs: number[]): WalkCell[] => xs.map((x) => ({ x, y }));

/** 2F 회원 라운지: 책상 섬 6개, 자리 24개 (정원 30명 중 자리 밖 회원은 아래 목록에만 보인다) */
export const FLOOR2_PLAN: FloorPlan = {
  cols: 18,
  rows: 11,
  tiles: [
    "##################",
    "#................#",
    "#..dd..dd..dd..p.#",
    "#................#",
    "#................#",
    "#..dd..dd..dd....#",
    "#................#",
    "#p...........sss.#",
    "#................#",
    "#................#",
    "########..########",
  ],
  start: { x: 8, y: 9 },
  seats: [...row(3, [3, 4, 7, 8, 11, 12]), ...row(1, [3, 4, 7, 8, 11, 12]), ...row(6, [3, 4, 7, 8, 11, 12]), ...row(4, [3, 4, 7, 8, 11, 12])],
};

/** 3F 팀 작업장: 팀원 책상 두 줄과 가운데 큰 책상, 오너(용이) 자리 */
export const FLOOR3_PLAN: FloorPlan = {
  cols: 16,
  rows: 10,
  tiles: [
    "################",
    "#..............#",
    "#..dddd..dddd..#",
    "#..............#",
    "#.p..........b.#",
    "#....dddddd....#",
    "#..............#",
    "#..............#",
    "#p...........p.#",
    "#######..#######",
  ],
  start: { x: 7, y: 8 },
  seats: [...row(3, [3, 5, 10, 12]), ...row(6, [5, 10])],
  ownerSeat: { x: 7, y: 6 },
};

/** 5F 총괄 · 데이터 보안실: 큰 책상과 서버 책장 */
export const FLOOR5_PLAN: FloorPlan = {
  cols: 16,
  rows: 10,
  tiles: [
    "################",
    "#bb..........bb#",
    "#..............#",
    "#....dddddd....#",
    "#..............#",
    "#p............p#",
    "#..ss......ss..#",
    "#..............#",
    "#..............#",
    "#######..#######",
  ],
  start: { x: 7, y: 8 },
};
