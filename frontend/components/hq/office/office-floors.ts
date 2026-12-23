/** 층별 세계관과 가구 배치. 위치를 바꾸려면 이 파일만 고치면 된다. */
export type Pt = [number, number];
export type Box = [number, number, number, number];
export type FloorNumber = 1 | 2 | 3 | 4 | 5;

/** 방 전체 크기 */
export const ROOM_WIDTH = 3344;
export const ROOM_HEIGHT = 1200;

/** [그림 이름, 가운데 x, 발 y, 배율] */
export type Furniture = [string, number, number, number];

export interface Seat {
  /** 누르는 곳 */
  hit: Box;
  /** 다가가는 곳 */
  from: Pt;
  /** 앉는 곳 */
  at: Pt;
  z: number;
  s: number;
  typing?: boolean;
  legs?: boolean;
}

export interface FloorLabel {
  text: string;
  x: number;
  y: number;
  color: string;
}

export interface FloorPlan {
  floor: FloorNumber;
  title: string;
  start: Pt;
  npcStart: Pt[];
  furniture: Furniture[];
  blocked: Box[];
  seats: Seat[];
  labels: FloorLabel[];
}

/** 가구와 앉는 자리를 한 묶음으로 다룬다. */
interface Group {
  furniture: Furniture[];
  seats: Seat[];
}

type Side = 1 | -1;
type Tone = "" | "-rose" | "-peach" | "-mint" | "-navy";

/** 가구 종류별 [바닥 너비, 바닥 깊이] (배율 1 기준) */
const FOOTPRINT: Record<string, Pt> = {
  desk: [600, 145],
  "office-chair": [230, 60],
  "round-table": [330, 150],
  sofa: [570, 80],
  armchair: [360, 90],
  "tea-table": [400, 85],
  reception: [660, 180],
  "cafe-counter": [660, 180],
  "server-rack": [190, 50],
  globe: [200, 60],
  "statue-yongi": [290, 90],
  "statue-mari": [290, 90],
  plant: [130, 40],
  partition: [60, 40],
  "cloud-lamp": [90, 30],
};

function blockedBy(furniture: Furniture[]): Box[] {
  return furniture.map(([name, x, y, k]) => {
    const kind = name.replace(/-(rose|peach|mint|navy)$/, "");
    const [w, d] = FOOTPRINT[kind] ?? [100, 40];
    return [x - (w * k) / 2, y - d * k, x + (w * k) / 2, y + 7];
  });
}

const prop = (name: string, x: number, y: number, k: number): Group => ({
  furniture: [[name, x, y, k]],
  seats: [],
});

function sofa(x: number, y: number, k: number, tone: Tone = ""): Group {
  return {
    furniture: [[`sofa${tone}`, x, y, k]],
    seats: ([-1, 1] as Side[]).map((side) => ({
      hit: side < 0 ? [x - 290 * k, y - 320 * k, x, y] : [x, y - 320 * k, x + 290 * k, y],
      from: [x + side * 108 * k, y + 42],
      at: [x + side * 103 * k, y - 33 * k],
      z: y + 2,
      s: 0.68 * k,
      legs: true,
    })),
  };
}

function armchair(x: number, y: number, k: number, tone: Tone = ""): Group {
  return {
    furniture: [[`armchair${tone}`, x, y, k]],
    seats: [
      {
        hit: [x - 178 * k, y - 335 * k, x + 178 * k, y],
        from: [x, y + 36],
        at: [x, y - 30 * k],
        z: y + 2,
        s: 0.68 * k,
        legs: true,
      },
    ],
  };
}

/** 뒤쪽 의자에 앉는 책상. people 2면 두 명이 나란히 앉는다. side: 다가가는 방향 */
function desk(x: number, y: number, k: number, tone: Tone = "", people: 1 | 2 = 1, side: Side = 1): Group {
  const offsets = people === 1 ? [0] : [-125, 125];
  const half = people === 1 ? 300 : 150;
  return {
    furniture: [
      ...offsets.map((o): Furniture => [`office-chair${tone}`, x + o * k, y - 95 * k, 0.86 * k]),
      [`desk${tone}`, x, y, k],
    ],
    seats: offsets.map((o) => ({
      hit: [x + (o - half) * k, y - 470 * k, x + (o + half) * k, y],
      from: [x + side * 385 * k, y - 96 * k],
      at: [x + o * k, y - 199 * k],
      z: y - 80 * k,
      s: 0.72 * k,
      typing: true,
    })),
  };
}

/** 둥근 테이블. 뒤쪽에 1명 또는 2명이 앉는다. */
function table(x: number, y: number, k: number, tone: Tone = "", people: 1 | 2 = 2): Group {
  const offsets = people === 1 ? [0] : [-122, 122];
  return {
    furniture: [
      ...offsets.map((o): Furniture => [`office-chair${tone}`, x + o * k, y - 128 * k, 0.86 * k]),
      [`round-table${tone}`, x, y, k],
    ],
    seats: offsets.map((o) => {
      const side = o > 0 ? 1 : -1;
      return {
        hit: [
          o > 0 ? x : x - 270 * k,
          y - 480 * k,
          o < 0 ? x : x + 270 * k,
          y,
        ],
        from: [x + side * ((people === 1 ? 165 : 225) * k + 48), y - 110 * k],
        at: [x + o * k, y - 212 * k],
        z: y - 100 * k,
        s: 0.74 * k,
      };
    }),
  };
}

type Draft = Pick<FloorPlan, "floor" | "title" | "start" | "npcStart"> & {
  groups: Group[];
  labels?: FloorLabel[];
};

function plan({ groups, labels = [], ...rest }: Draft): FloorPlan {
  const furniture = groups.flatMap((g) => g.furniture);
  return { ...rest, labels, furniture, blocked: blockedBy(furniture), seats: groups.flatMap((g) => g.seats) };
}

/** 3층 팀 구역 5개: 책상 2개, 네 자리씩 */
const TEAMS: { x: number; y: number; k: number; tone: Tone; color: string }[] = [
  { x: 560, y: 700, k: 0.58, tone: "", color: "#3f8fe8" },
  { x: 1672, y: 700, k: 0.58, tone: "-peach", color: "#e08128" },
  { x: 2784, y: 700, k: 0.58, tone: "-mint", color: "#2a9d69" },
  { x: 1060, y: 1090, k: 0.66, tone: "-rose", color: "#dd5c88" },
  { x: 2284, y: 1090, k: 0.66, tone: "", color: "#8063dd" },
];

const teamDesks = TEAMS.flatMap(({ x, y, k, tone }) => [
  desk(x - 325 * k, y, k, tone, 2, -1),
  desk(x + 325 * k, y, k, tone, 2, 1),
]);

export const FLOOR_PLANS: Record<FloorNumber, FloorPlan> = {
  1: plan({
    floor: 1,
    title: "공용 로비 & 이벤트 공간",
    start: [1250, 960],
    npcStart: [[2050, 960], [1000, 1080], [2350, 1120], [700, 900], [2700, 1100]],
    groups: [
      prop("statue-yongi", 1140, 700, 0.8),
      prop("reception", 1672, 720, 0.94),
      prop("statue-mari", 2204, 700, 0.8),
      prop("globe", 1672, 1090, 1.05),
      sofa(400, 680, 0.7, "-rose"),
      prop("tea-table-rose", 400, 830, 0.6),
      armchair(790, 880, 0.7, "-rose"),
      sofa(480, 1110, 0.78),
      sofa(2920, 680, 0.7, "-rose"),
      prop("tea-table-rose", 2920, 830, 0.6),
      armchair(2560, 880, 0.7, "-rose"),
      sofa(2880, 1110, 0.78),
      prop("plant", 90, 760, 0.8),
      prop("plant", 3254, 760, 0.8),
      prop("plant", 1290, 1130, 0.8),
      prop("plant", 2060, 1130, 0.8),
    ],
  }),
  2: plan({
    floor: 2,
    title: "외부인 라운지",
    start: [1560, 900],
    npcStart: [[1200, 850], [2100, 1000], [900, 1100], [2650, 860], [500, 800]],
    groups: [
      prop("cafe-counter", 679, 620, 0.72),
      table(300, 880, 0.58, "-peach"),
      table(1090, 760, 0.56),
      armchair(740, 930, 0.68, "-peach"),
      sofa(480, 1105, 0.74, "-peach"),
      prop("cloud-lamp", 200, 1080, 0.8),
      table(1180, 1100, 0.66, "-rose"),
      sofa(1672, 660, 0.68, "-peach"),
      prop("tea-table-peach", 1672, 800, 0.58),
      armchair(1680, 1090, 0.74),
      table(2200, 760, 0.56, "-peach"),
      sofa(2665, 660, 0.68),
      prop("tea-table-peach", 2665, 800, 0.58),
      table(2180, 1100, 0.66),
      armchair(2640, 1080, 0.72, "-rose"),
      table(3040, 900, 0.58, "-rose"),
      armchair(3060, 1118, 0.72, "-peach"),
      prop("plant", 90, 700, 0.74),
      prop("plant", 3254, 720, 0.74),
      prop("plant", 1420, 640, 0.66),
      prop("plant", 1930, 640, 0.66),
    ],
  }),
  3: plan({
    floor: 3,
    title: "교육·프로젝트 구역",
    start: [1672, 850],
    npcStart: [[1100, 830], [2250, 830], [420, 900], [2900, 900], [1672, 1100]],
    groups: [
      ...teamDesks,
      prop("partition", 1116, 690, 0.8),
      prop("partition", 2228, 690, 0.8),
      prop("partition", 1672, 1090, 0.92),
      armchair(230, 1070, 0.66, "-mint"),
      prop("plant", 460, 1000, 0.62),
      armchair(3110, 1070, 0.66, "-mint"),
      prop("plant", 2890, 1000, 0.62),
      prop("plant", 80, 700, 0.66),
      prop("plant", 3264, 700, 0.66),
    ],
    labels: TEAMS.map(({ x, y, color }, i) => ({ text: `${i + 1}구역`, x, y: y + 42, color })),
  }),
  4: plan({
    floor: 4,
    title: "전문가 협업 구역",
    start: [1200, 940],
    npcStart: [[2100, 1100], [1672, 1000], [900, 860], [2700, 1060], [600, 1090]],
    groups: [
      desk(340, 700, 0.66),
      desk(880, 700, 0.66),
      desk(400, 1060, 0.76),
      desk(980, 1110, 0.78),
      table(1672, 780, 0.86),
      prop("plant", 1360, 640, 0.7),
      prop("plant", 1984, 640, 0.7),
      sofa(2560, 690, 0.74),
      prop("tea-table", 2560, 850, 0.68),
      armchair(2160, 900, 0.74),
      armchair(2990, 860, 0.74),
      table(1672, 1130, 0.7),
      table(2480, 1130, 0.74),
      prop("cloud-lamp", 3200, 760, 0.8),
      prop("plant", 3230, 1120, 0.84),
    ],
  }),
  5: plan({
    floor: 5,
    title: "데이터 & 핵심보안 구역",
    start: [1672, 1010],
    npcStart: [[1250, 1000], [2100, 1000], [800, 860], [2500, 1080], [600, 1090]],
    groups: [
      ...[130, 262, 394].map((x) => prop("server-rack", x, 545, 0.68)),
      ...[2950, 3082, 3214].map((x) => prop("server-rack", x, 545, 0.68)),
      desk(1672, 830, 0.98, "-navy"),
      desk(1040, 720, 0.7, "-navy"),
      desk(2304, 720, 0.7, "-navy"),
      prop("globe", 2830, 860, 1.15),
      armchair(330, 830, 0.74, "-navy"),
      prop("tea-table-navy", 600, 850, 0.6),
      sofa(480, 1120, 0.8, "-navy"),
      table(2560, 1130, 0.76, "-navy"),
      prop("cloud-lamp", 130, 960, 0.8),
      prop("plant", 1260, 1130, 0.8),
      prop("plant", 2090, 1130, 0.8),
      prop("server-rack", 3240, 960, 0.82),
      prop("server-rack", 3240, 1090, 0.88),
    ],
  }),
};
