/** 층별 세계관과 가구 배치. 위치를 바꾸려면 이 파일만 고치면 된다. */
import { STUDIO_HUB_CENTER, studioHubLinks } from "../agent-studio-layout";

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
  /** 테이블 앞쪽 의자: 등을 보이고 앉는다 (테이블 쪽을 본다) */
  back?: boolean;
  /** 3층 3D: 앉았을 때 캐릭터가 놓이는 깊이(y) = 의자 가운데. 의자 가구의 발 y − 깊이 절반에서 계산한다 */
  sitY?: number;
}

export interface FloorLabel {
  text: string;
  x: number;
  y: number;
  color: string;
  /** 있으면 누를 수 있는 이름표. 누르면 onSelect(id)를 부른다 */
  id?: string;
}

/**
 * 그림 파일 없이 캔버스로 그리는 장식. 부딪히지 않는다(바닥에 깔리거나 벽·천장에 뜬다).
 * rug·emblem은 바닥, hologram은 벽 위 공중, star는 발 y 기준으로 가구와 앞뒤를 가린다.
 */
export type Decor =
  | { kind: "rug"; x: number; y: number; rx: number; ry: number; color: string }
  /** text: 바닥 문양 가운데 글자 */
  | { kind: "emblem"; x: number; y: number; rx: number; ry: number; text: string }
  | { kind: "hologram"; x: number; y: number; r: number }
  /** lift: 발 y에서 위로 띄우는 높이 (테이블 위 조명 등) */
  | { kind: "star"; x: number; y: number; lift: number; s: number }
  /** 낮은 발표 무대. 위로 걸어 올라갈 수 있다 */
  | { kind: "stage"; x: number; y: number; rx: number; ry: number }
  /** 바닥에 깔린 빛 연결선 (x·y → x2·y2). 4층 허브와 구역을 잇는 표시일 뿐 실행 상태가 아니다 */
  | { kind: "link"; x: number; y: number; x2: number; y2: number };

/** 3D 벽·공중 화면의 그림 종류 (부딪히지 않는다). showcase는 showcase-display.ts가 그린다 */
export type PanelArt = "showcase" | "learning-sign" | "careers-sign" | "lecture" | "dream" | "career-menu" | "join" | "world-map";

/** 3D 층의 벽 화면·간판. 크기·높이는 3D 길이(방 좌표 x와 같은 눈금) */
export interface Panel {
  art: PanelArt;
  /** 가운데 x (방 좌표) */
  x: number;
  /** 가운데 높이 */
  lift: number;
  w: number;
  h: number;
  /** 없으면 뒷벽에 붙는다. 있으면 그 깊이(방 좌표 y)에 세운다 */
  y?: number;
  /** 세로축 회전 (라디안) */
  turn?: number;
}

export interface FloorPlan {
  floor: FloorNumber;
  /** "3d"면 three.js 3D로 그린다 (브라우저가 3D를 못 그리면 그림 배경으로 그린다) */
  scene?: "3d";
  /** 배경 그림 층 번호 (room-{art}.webp). 없으면 floor */
  art?: FloorNumber;
  title: string;
  start: Pt;
  npcStart: Pt[];
  furniture: Furniture[];
  blocked: Box[];
  seats: Seat[];
  labels: FloorLabel[];
  decor?: Decor[];
  /** 3D로 그릴 때만 쓰는 벽 화면·간판 */
  panels?: Panel[];
  /** 칸막이 벽 [왼쪽, 위, 오른쪽, 아래] (방 좌표). 부딪히고, 3D 화면이 벽으로 세운다 */
  walls?: Box[];
  /** 3D에서 누르면 onSelect(id)를 부르는 가구 자리 [왼쪽, 위, 오른쪽, 아래] (누른 가구의 발 자리로 판정) */
  hotspots?: { id: string; box: Box }[];
}

/** 가구와 앉는 자리를 한 묶음으로 다룬다. */
interface Group {
  furniture: Furniture[];
  seats: Seat[];
}

type Side = 1 | -1;
type Tone = "" | "-rose" | "-peach" | "-mint" | "-navy" | "-lavender";

/** 가구 종류별 [바닥 너비, 바닥 깊이] (배율 1 기준) */
export const FOOTPRINT: Record<string, Pt> = {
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
  bookcase: [300, 60],
  "career-board": [240, 50],
  "portfolio-stand": [220, 50],
  pouf: [100, 36],
  "display-table": [300, 50],
  "work-desk": [600, 145],
  cabinet: [240, 50],
  "visitor-chair": [130, 50],
  "doc-table": [260, 70],
  "meeting-table": [640, 90],
  "meeting-chair": [120, 40],
  "meeting-chair-front": [120, 40],
  credenza: [200, 46],
  // 4층 AI Agent Studio
  "hub-platform": [560, 110],
  capsule: [170, 50],
  "robot-arm": [180, 50],
  "monitor-wall": [620, 40],
  "lock-kiosk": [70, 26],
  "sign-vault": [420, 12],
  "sign-collab": [460, 12],
  "sign-tools": [500, 12],
  "sign-sandbox": [500, 12],
  "sign-security": [500, 12],
  // 5층 Executive & Data Security
  "exec-desk": [520, 120],
  "exec-chair": [170, 60],
  "command-wall": [620, 40],
  "sign-command": [520, 12],
  "sign-5f": [260, 40],
};

/** 부딪히지 않는 가구: 회의 테이블 의자 (의자 사이로 다니며 앉는다) */
const PASSABLE = new Set(["meeting-chair", "meeting-chair-front"]);

function blockedBy(furniture: Furniture[]): Box[] {
  return furniture.filter(([name]) => !PASSABLE.has(name)).map(([name, x, y, k]) => {
    const kind = name.replace(/-(rose|peach|mint|navy|lavender)$/, "");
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
      // 의자(발 y − 95k, 깊이 60 × 0.86k)의 가운데보다 3k 앞
      sitY: y - 118 * k,
    })),
  };
}

/** 5층 오너 집무 책상: 뒤쪽 높은 집무 의자에 한 명이 앉는다. 앉는 자리 계산은 desk()와 같다 */
function execDesk(x: number, y: number, k: number): Group {
  return {
    furniture: [
      ["exec-chair", x, y - 95 * k, k],
      ["exec-desk", x, y, k],
    ],
    seats: [
      {
        hit: [x - 260 * k, y - 470 * k, x + 260 * k, y],
        from: [x + 330 * k, y - 96 * k],
        at: [x, y - 199 * k],
        z: y - 80 * k,
        s: 0.72 * k,
        typing: true,
        // 의자(발 y − 95k, 깊이 60k)의 가운데보다 3k 앞
        sitY: y - 122 * k,
      },
    ],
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

/** 그룹 스터디 테이블: 큰 둥근 테이블 뒤로 네 명이 둘러앉는다. 가운데 둘은 뒤에서, 양 끝은 앞 모서리에서 다가간다. */
function groupTable(x: number, y: number, k: number, tone: Tone = ""): Group {
  const chairs = [
    { o: -210, back: 170 },
    { o: -75, back: 222 },
    { o: 75, back: 222 },
    { o: 210, back: 170 },
  ];
  return {
    furniture: [
      ...chairs.map(({ o, back }): Furniture => [`office-chair${tone}`, x + o * k, y - (back - 84) * k, 0.8 * k]),
      [`round-table${tone}`, x, y, k],
    ],
    seats: chairs.map(({ o, back }) => {
      const outer = Math.abs(o) > 100;
      const side = o > 0 ? 1 : -1;
      return {
        hit: [x + Math.min(o * k, side * 30 * k) - (outer ? 120 : 70) * k, y - 470 * k, x + Math.max(o * k, side * 30 * k) + (outer ? 120 : 70) * k, y],
        from: outer ? [x + side * 190 * k, y + 40] : [x + o * k, y - 230 * k - 30],
        at: [x + o * k, y - back * k],
        // 의자 앞보다 조금 앞 (그 의자 다음, 테이블 전에 그린다)
        z: y - (back - 84) * k + 10,
        s: 0.74 * k,
      };
    }),
  };
}

type Draft = Pick<FloorPlan, "floor" | "scene" | "art" | "title" | "start" | "npcStart" | "decor" | "panels" | "walls" | "hotspots"> & {
  groups: Group[];
  labels?: FloorLabel[];
};

function plan({ groups, labels = [], ...rest }: Draft): FloorPlan {
  const furniture = groups.flatMap((g) => g.furniture);
  return { ...rest, labels, furniture, blocked: [...blockedBy(furniture), ...(rest.walls ?? [])], seats: groups.flatMap((g) => g.seats) };
}

/**
 * 3층 Team Headquarters (3층 디자인 그림 기준): 뒤 가운데 오너 사무실(01), 네 모서리 개인 사무실(02~05),
 * 가운데 유리 회의실, 그 둘레 복도와 앞 가운데 입구. 모서리 사무실 사이는 화분을 둔 벽감(걸을 수 없다).
 * 방 번호·칸·의자 순서는 서버 OfficeConstants(ROOMS·CORRIDORS·MEETING_AREA·SEAT_ROOMS)와 같아야 한다.
 * 칸막이 벽은 문 자리만 비운다. 벽 두께는 6.
 */
export interface TeamDoor {
  /** 문 가운데 [x, y] */
  at: Pt;
  /** 문 폭의 반 */
  half: number;
  /** 세로 벽(왼쪽·오른쪽 벽)에 난 문이면 true */
  vertical: boolean;
}
export interface TeamRoom {
  room: number;
  /** 방 안쪽 [왼쪽, 위, 오른쪽, 아래] */
  box: Box;
  door: TeamDoor;
  /** 방 자리: 오너 사무실, 왼쪽 위·아래, 오른쪽 위·아래 */
  place: "owner" | "left-back" | "left-front" | "right-back" | "right-front";
  tone: Tone;
}
/** 같은 가구에 색만 조금씩 다르게 (그림의 방 러그 색): 오너 더스티 블루, 라벤더, 로즈, 세이지, 피치 */
export const TEAM_ROOMS: TeamRoom[] = [
  { room: 1, box: [1112, 446, 2232, 680], door: { at: [1672, 680], half: 110, vertical: false }, place: "owner", tone: "-navy" },
  { room: 2, box: [60, 446, 1112, 790], door: { at: [1112, 730], half: 40, vertical: true }, place: "left-back", tone: "-lavender" },
  { room: 3, box: [2232, 446, 3284, 790], door: { at: [2232, 730], half: 40, vertical: true }, place: "right-back", tone: "-rose" },
  { room: 4, box: [60, 870, 1112, 1170], door: { at: [1112, 950], half: 40, vertical: true }, place: "left-front", tone: "-mint" },
  { room: 5, box: [2232, 870, 3284, 1170], door: { at: [2232, 950], half: 40, vertical: true }, place: "right-front", tone: "-peach" },
];
/** 회의실: 앞 가운데 유리문과 왼쪽·오른쪽 유리벽 앞쪽의 문 (서버 OfficeConstants.DOOR_ZONES와 같아야 한다) */
export const TEAM_MEETING = {
  box: [1250, 770, 2094, 1090] as Box,
  door: { at: [1672, 1090] as Pt, half: 130, vertical: false } satisfies TeamDoor,
  sides: [
    { at: [1250, 1045] as Pt, half: 40, vertical: true },
    { at: [2094, 1045] as Pt, half: 40, vertical: true },
  ] satisfies TeamDoor[],
};
/** 걸을 수 있는 복도: 오너 사무실 앞, 회의실 왼쪽·오른쪽, 앞 입구 */
export const TEAM_CORRIDORS: Box[] = [
  [1112, 680, 2232, 770],
  [1112, 680, 1250, 1170],
  [2094, 680, 2232, 1170],
  [1112, 1090, 2232, 1170],
];
/** 모서리 사무실 사이 벽감 (y 위·아래) */
export const TEAM_ALCOVE = { top: 790, bottom: 870 };

/** 벽 한 줄: 문 자리(가운데, 반폭)만 비운다. vertical이면 x가 고정이고 y를 따라 간다 */
function wallLine(fixed: number, from: number, to: number, gaps: [number, number][], vertical = false): Box[] {
  const out: Box[] = [];
  const seg = (a: number, b: number) => {
    if (b - a > 1) out.push(vertical ? [fixed - 3, a, fixed + 3, b] : [a, fixed - 3, b, fixed + 3]);
  };
  let at = from;
  for (const [c, half] of [...gaps].sort((p, q) => p[0] - q[0])) {
    seg(at, c - half);
    at = c + half;
  }
  seg(at, to);
  return out;
}

const doorGap = (room: number): [number, number] => {
  const r = TEAM_ROOMS[room - 1];
  return [r.door.vertical ? r.door.at[1] : r.door.at[0], r.door.half];
};
const [MX0, MY0, MX1, MY1] = TEAM_MEETING.box;
const TEAM_WALLS: Box[] = [
  // 오너 사무실 앞 벽 (가운데 넓은 문)
  ...wallLine(680, 1112, 2232, [doorGap(1)]),
  // 왼쪽·오른쪽 사무실 줄의 안쪽 세로 벽 (사무실 문)
  ...wallLine(1112, 446, 1170, [doorGap(2), doorGap(4)], true),
  ...wallLine(2232, 446, 1170, [doorGap(3), doorGap(5)], true),
  // 위 사무실 앞 벽, 아래 사무실 뒤 벽 (그 사이가 벽감)
  ...wallLine(TEAM_ALCOVE.top, 60, 1112, []),
  ...wallLine(TEAM_ALCOVE.bottom, 60, 1112, []),
  ...wallLine(TEAM_ALCOVE.top, 2232, 3284, []),
  ...wallLine(TEAM_ALCOVE.bottom, 2232, 3284, []),
  // 회의실: 뒤 흡음 벽(화면), 양옆·앞 유리 (앞 가운데 유리문, 왼쪽·오른쪽 유리문)
  ...wallLine(MY0, MX0, MX1, []),
  ...wallLine(MX0, MY0, MY1, [[TEAM_MEETING.sides[0].at[1], TEAM_MEETING.sides[0].half]], true),
  ...wallLine(MX1, MY0, MY1, [[TEAM_MEETING.sides[1].at[1], TEAM_MEETING.sides[1].half]], true),
  ...wallLine(MY1, MX0, MX1, [[TEAM_MEETING.door.at[0], TEAM_MEETING.door.half]]),
];

/** 업무용 책상: 모니터·본체·서류함이 놓인 1인 책상과 뒤쪽 의자 */
function workDesk(x: number, y: number, k: number, tone: Tone, side: Side): Group {
  const g = desk(x, y, k, tone, 1, side);
  return { furniture: g.furniture.map(([name, fx, fy, fk]): Furniture => [name.startsWith("desk") ? `work-${name}` : name, fx, fy, fk]), seats: g.seats };
}

/** 방 안 x를 왼쪽 줄 기준으로 적고, 오른쪽 줄은 좌우를 뒤집는다 */
const mirror = (right: boolean, x: number) => (right ? ROOM_WIDTH - x : x);

/** 개인 사무실의 책상 의자 (방마다 하나, 방 번호 순서로 의자 0~4). 오너는 넓은 임원 책상 */
function officeDesk({ place, tone }: TeamRoom): Group {
  if (place === "owner") return workDesk(1672, 610, 0.62, tone, -1);
  const right = place.startsWith("right");
  const y = place.endsWith("back") ? 660 : 1110;
  return workDesk(mirror(right, 560), y, 0.55, tone, right ? 1 : -1);
}

/** 사무실의 나머지 가구: 책장·수납장·손님 의자·서류 테이블·스탠드·화분 (오너 사무실은 라운지 의자·지구본) */
function officeFurnishing({ place, tone }: TeamRoom): Group[] {
  if (place === "owner") {
    return [
      prop("bookcase", 1250, 500, 0.62),
      prop("bookcase", 2094, 500, 0.62),
      prop(`armchair${tone}`, 1270, 640, 0.42),
      prop("globe", 2060, 640, 0.55),
      prop("plant", 1150, 520, 0.36),
      prop("plant", 2194, 520, 0.36),
    ];
  }
  const right = place.startsWith("right");
  const m = (x: number) => mirror(right, x);
  const back = place.endsWith("back");
  const top = back ? 446 : TEAM_ALCOVE.bottom;
  const deskY = back ? 660 : 1110;
  return [
    prop("bookcase", m(200), top + 54, 0.7),
    prop(`cabinet${tone}`, m(950), top + 48, 0.8),
    prop(`visitor-chair${tone}`, m(back ? 560 : 860), back ? 768 : 1150, 0.72),
    prop(`doc-table${tone}`, m(190), back ? 760 : 1112, 0.8),
    prop("cloud-lamp", m(1060), deskY - 20, 0.7),
    prop("plant", m(100), top + 120, 0.3),
  ];
}

/** 회의 테이블: 뒤쪽 의자 4개(앞을 보고)와 앞쪽 의자 4개(등을 보이고). 의자 순서는 뒤 왼쪽부터. top: 뒤쪽 의자를 누르는 곳의 위 끝 (기본은 3층 회의실 뒤 벽) */
function meetingTable(x: number, y: number, k: number, top = MY0): Group {
  const xs = [-225, -75, 75, 225];
  return {
    furniture: [
      ...xs.map((o): Furniture => ["meeting-chair", x + o, y - 100, 1]),
      ["meeting-table", x, y, k],
      ...xs.map((o): Furniture => ["meeting-chair-front", x + o, y + 48, 1]),
    ],
    seats: [
      // sitY: 의자 가운데(뒤쪽 의자 y − 120, 앞쪽 의자 y + 28)에서 뒤쪽은 3 앞, 앞쪽은 2 테이블 쪽 (등받이를 피한다)
      ...xs.map((o): Seat => ({ hit: [x + o - 70, top, x + o + 70, y - 94], from: [x + o, y - 128], at: [x + o, y - 124], z: y - 97, s: 0.6, sitY: y - 117 })),
      ...xs.map((o): Seat => ({ hit: [x + o - 70, y + 10, x + o + 70, y + 110], from: [x + o, y + 66], at: [x + o, y + 28], z: y + 26, s: 0.64, back: true, sitY: y + 26 })),
    ],
  };
}

export const FLOOR_PLANS: Record<FloorNumber, FloorPlan> = {
  1: plan({
    floor: 1,
    scene: "3d",
    title: "공용 로비 & 이벤트 공간",
    start: [1500, 1000],
    npcStart: [[1900, 840], [1000, 1120], [2350, 1120], [1200, 860], [2150, 860]],
    groups: [
      // A. 가운데 뒤: 안내 데스크와 구름 받침대 위 용이·마리
      prop("statue-yongi", 1140, 700, 0.8),
      prop("reception", 1672, 720, 0.94),
      prop("statue-mari", 2204, 700, 0.8),
      // 뒤쪽 양 날개: 책장 앞 업무 책상 두 개(왼쪽)와 상담 테이블(오른쪽)
      desk(470, 640, 0.56, "", 1, -1),
      desk(830, 640, 0.56, "", 1, 1),
      table(2744, 660, 0.56),
      // B. 왼쪽 앞: 핑크 라운지
      sofa(560, 900, 0.8, "-rose"),
      prop("tea-table-rose", 560, 1060, 0.62),
      armchair(1010, 1010, 0.68, "-rose"),
      prop("cloud-lamp", 240, 900, 0.8),
      prop("pouf-rose", 330, 1075, 0.8), prop("pouf-rose", 790, 1085, 0.7),
      // C. 오른쪽 앞: 블루 라운지 (핑크 라운지와 좌우 대칭)
      sofa(2784, 900, 0.8),
      prop("tea-table", 2784, 1060, 0.62),
      armchair(2334, 1010, 0.68),
      prop("cloud-lamp", 3104, 900, 0.8),
      prop("pouf", 3014, 1075, 0.8), prop("pouf", 2554, 1085, 0.7),
      // F. 화분: 벽 쪽 모서리와 앞쪽 가장자리 (가운데 광장은 비운다)
      prop("plant", 90, 700, 0.8),
      prop("plant", 3254, 700, 0.8),
      prop("plant", 140, 1140, 0.86),
      prop("plant", 3204, 1140, 0.86),
      prop("plant", 1180, 1150, 0.7),
      prop("plant", 2164, 1150, 0.7),
    ],
    decor: [
      { kind: "rug", x: 580, y: 975, rx: 430, ry: 140, color: "rgba(247,168,206,0.5)" },
      { kind: "rug", x: 2764, y: 975, rx: 430, ry: 140, color: "rgba(146,178,255,0.45)" },
      // D. 가운데 앞: 엠블럼 광장 (공식 엠블럼 그림이 오면 그림으로 바꾼다)
      { kind: "emblem", x: 1672, y: 1010, rx: 330, ry: 100, text: "TIDEQUUS" },
      // 1층 그림의 고리 행성은 오른쪽 발코니 위에 작게 뜬다 (돔 가운데 큰 지구본은 2층 그림의 요소)
      { kind: "hologram", x: 2560, y: 200, r: 62 },
      // 별 조명: 티테이블 위와 앞쪽 바닥
      { kind: "star", x: 470, y: 1061, lift: 104, s: 1 },
      { kind: "star", x: 2874, y: 1061, lift: 104, s: 1 },
      { kind: "star", x: 320, y: 1150, lift: 14, s: 1.25 },
      { kind: "star", x: 3024, y: 1150, lift: 14, s: 1.25 },
    ],
  }),
  // 교육·커리어 센터: 왼쪽 뒤 개인 학습 12석, 왼쪽 앞 그룹 스터디 8석, 가운데 쇼케이스(좌석 없이 비움),
  // 오른쪽 뒤 상담·면접 4석, 오른쪽 앞 공용 라운지 6석. 모두 30석
  2: plan({
    floor: 2,
    scene: "3d",
    title: "TIDEQUUS Education & Career Center",
    start: [1672, 900],
    npcStart: [[1480, 960], [1860, 960], [700, 760], [2700, 990], [1672, 1100]],
    groups: [
      // Learning Center: 2인 책상 3개씩 2줄
      desk(258, 660, 0.46, "", 2, 1), desk(664, 660, 0.46, "", 2, 1), desk(1070, 660, 0.46, "", 2, 1),
      desk(258, 860, 0.46, "", 2, 1), desk(664, 860, 0.46, "", 2, 1), desk(1070, 860, 0.46, "", 2, 1),
      prop("bookcase", 1100, 540, 0.8),
      // 그룹 스터디: 4인 테이블 2개
      groupTable(330, 1090, 0.75), groupTable(930, 1090, 0.75, "-rose"),
      // 쇼케이스: 무대 양옆 화분 (2층 그림에는 캐릭터 조각상이 없다. 조각상은 1층 안내 데스크 양옆)
      prop("plant", 1400, 610, 0.7), prop("plant", 1944, 610, 0.7),
      prop("display-table", 1672, 520, 0.8),
      // Career Center: 상담·면접 테이블 2개, 채용 게시판, 포트폴리오 전시대
      table(2330, 700, 0.62, "-navy"), table(2830, 700, 0.62, "-navy"),
      prop("career-board", 3180, 700, 0.6),
      prop("portfolio-stand", 2850, 900, 0.7),
      // 공용 라운지
      sofa(2450, 1100, 0.72), sofa(3000, 1100, 0.72, "-rose"),
      armchair(2600, 900, 0.62), armchair(3100, 900, 0.62, "-rose"),
      prop("plant", 1180, 1130, 0.66), prop("plant", 2180, 1130, 0.66), prop("plant", 3240, 1120, 0.66),
      prop("cloud-lamp", 1240, 900, 0.8), prop("cloud-lamp", 2140, 900, 0.8),
    ],
    decor: [
      { kind: "rug", x: 630, y: 1070, rx: 560, ry: 120, color: "rgba(146,178,255,0.45)" },
      { kind: "rug", x: 2725, y: 1050, rx: 560, ry: 130, color: "rgba(247,168,206,0.45)" },
      { kind: "stage", x: 1672, y: 690, rx: 300, ry: 90 },
      { kind: "emblem", x: 1672, y: 1010, rx: 300, ry: 95, text: "TIDEQUUS" },
      { kind: "hologram", x: 1672, y: -40, r: 100 },
      { kind: "star", x: 2450, y: 1150, lift: 14, s: 1.1 }, { kind: "star", x: 3000, y: 1150, lift: 14, s: 1.1 },
      { kind: "star", x: 1300, y: 1150, lift: 14, s: 1.1 },
    ],
    panels: [
      { art: "dream", x: 210, lift: 300, w: 240, h: 340 },
      { art: "learning-sign", x: 620, lift: 445, w: 420, h: 86 },
      { art: "lecture", x: 620, lift: 255, w: 420, h: 240 },
      { art: "showcase", x: 1672, lift: 300, w: 860, h: 400 },
      { art: "careers-sign", x: 2740, lift: 445, w: 400, h: 86 },
      { art: "join", x: 2740, lift: 255, w: 400, h: 240 },
      { art: "career-menu", x: 3140, lift: 300, w: 230, h: 340 },
    ],
  }),
  3: plan({
    floor: 3,
    scene: "3d",
    title: "TIDEQUUS Team Headquarters",
    start: [1672, 1130],
    npcStart: [[1672, 1130]],
    walls: TEAM_WALLS,
    groups: [
      // 의자 0~4: 사무실 1~5 책상, 5~12: 회의실 (서버 SEAT_ROOMS 순서)
      ...TEAM_ROOMS.map(officeDesk),
      meetingTable(1672, 960, 0.9),
      ...TEAM_ROOMS.flatMap(officeFurnishing),
      // 회의실 뒤 왼쪽 자료 수납장 (화면은 뒤 흡음 벽, 화이트보드는 오른쪽 유리벽 안쪽)
      prop("credenza", 1330, 815, 0.6),
      // 벽감 화분과 입구 양옆 화분
      prop("plant", 586, 840, 0.5), prop("plant", 2758, 840, 0.5),
      prop("plant", 1290, 1160, 0.34), prop("plant", 2054, 1160, 0.34),
    ],
    decor: [
      // 입구 바닥 문양 (그림의 앞 가운데 엠블럼)
      { kind: "emblem", x: 1672, y: 1130, rx: 140, ry: 30, text: "TIDEQUUS" },
      ...TEAM_ROOMS.filter((r) => r.place !== "owner").map(({ place }): Decor => {
        const right = place.startsWith("right");
        const back = place.endsWith("back");
        const colors: Record<string, string> = { "left-back": "rgba(196,184,232,0.55)", "right-back": "rgba(240,196,210,0.55)", "left-front": "rgba(190,214,190,0.55)", "right-front": "rgba(244,212,184,0.55)" };
        return { kind: "rug", x: mirror(right, 560), y: back ? 640 : 1060, rx: 300, ry: 90, color: colors[place] };
      }),
      { kind: "rug", x: 1672, y: 600, rx: 360, ry: 70, color: "rgba(196,208,232,0.5)" },
    ],
  }),
  // 4층 Secure AI Agent Studio (4층 디자인 그림 기준): 가운데 오케스트레이션 허브, 뒤 가운데 보안 데이터 금고,
  // 왼쪽 위 에이전트 협업 허브, 오른쪽 위 도구·시스템 연동 실험실, 왼쪽 아래 샌드박스·시험실, 오른쪽 아래 보안 관제실, 앞 가운데 보안 출입구.
  // 소품은 장식이다. 실제 에이전트 상태·실행은 화면 아래 스튜디오 패널이 서버 응답으로만 보여 준다.
  4: plan({
    floor: 4,
    scene: "3d",
    title: "AI Agent Studio",
    start: [1672, 1060],
    npcStart: [[1672, 1010], [1200, 760], [2150, 760], [1150, 1080], [2200, 1080]],
    // 서버·인프라 관리 에이전트(레지스트리 code "infra")는 캐릭터 없이 보안 데이터 금고의 서버 랙 자체가 선택 대상이다
    hotspots: [{ id: "infra", box: [1366, 520, 1979, 580] }],
    groups: [
      // 보안 데이터 금고: 서버 랙 네 대와 간판
      ...[1432, 1592, 1752, 1912].map((x) => prop("server-rack", x, 560, 0.7)),
      prop("sign-vault", 1672, 470, 1.2),
      // 에이전트 협업 허브: 4인 둥근 테이블
      groupTable(600, 760, 0.75, "-lavender"),
      prop("sign-collab", 600, 470, 1),
      prop("plant", 140, 600, 0.7),
      // 도구·시스템 연동 실험실: 로봇 팔과 작업 책상
      prop("robot-arm", 2520, 690, 1),
      desk(2960, 720, 0.6, "-navy"),
      prop("cabinet", 3150, 540, 0.6),
      prop("sign-tools", 2750, 470, 1),
      // 오케스트레이션 허브
      prop("hub-platform", 1672, 900, 1),
      // 샌드박스·시험실: 캡슐 세 대
      prop("sign-sandbox", 520, 880, 1),
      ...[300, 520, 740].map((x) => prop("capsule", x, 1010, 1)),
      prop("plant", 140, 1150, 0.7),
      // 보안 관제실: 모니터 벽과 관제 책상
      prop("sign-security", 2780, 880, 1),
      prop("monitor-wall", 2780, 920, 1),
      desk(2780, 1110, 0.6, "-navy", 2),
      prop("plant", 3220, 1150, 0.7),
      // 보안 출입구: 자물쇠 키오스크 둘
      prop("lock-kiosk", 1420, 1130, 1),
      prop("lock-kiosk", 1924, 1130, 1),
    ],
    decor: [
      { kind: "rug", x: 1672, y: 880, rx: 380, ry: 120, color: "rgba(191,226,255,0.55)" },
      { kind: "rug", x: 1672, y: 610, rx: 400, ry: 70, color: "rgba(60,74,114,0.16)" },
      { kind: "rug", x: 600, y: 740, rx: 440, ry: 130, color: "rgba(201,181,245,0.38)" },
      { kind: "rug", x: 2760, y: 690, rx: 460, ry: 120, color: "rgba(255,212,138,0.3)" },
      { kind: "rug", x: 520, y: 1050, rx: 440, ry: 110, color: "rgba(155,231,196,0.38)" },
      { kind: "rug", x: 2780, y: 1040, rx: 460, ry: 120, color: "rgba(143,198,255,0.36)" },
      { kind: "emblem", x: 1672, y: 1120, rx: 330, ry: 70, text: "AI STUDIO" },
      // 허브에서 각 구역 에이전트들로 가는 빛 연결선 (끝점은 agent-studio-layout의 명단에서 계산)
      ...studioHubLinks().map(({ to }): Decor => ({ kind: "link", x: STUDIO_HUB_CENTER[0], y: STUDIO_HUB_CENTER[1], x2: to[0], y2: to[1] })),
    ],
  }),
  // 5층 Executive & Data Security (5층 콘셉트 그림 세 장을 하나로): 왼쪽 유리벽 전략 회의실, 가운데 유리 돔 아래 오너 집무실과 중앙 지휘 축,
  // 오른쪽 AI·데이터 보안 관제실, 앞쪽 라운지·전망 공간·보안 출입구. 벽 장식·바닥 문양·유리벽 그리기는 lobby-3d/executive-floor.ts.
  // 소품은 장식이다. 실제 보안 정보는 화면 아래 ExecutiveSecurityPanel이 서버 응답으로만 보여 준다.
  5: plan({
    floor: 5,
    scene: "3d",
    title: "데이터 & 핵심보안 구역",
    start: [1672, 1040],
    npcStart: [[1672, 1010], [1250, 980], [2100, 980], [900, 1000], [2300, 980]],
    // 전략 회의실 유리벽: 오른쪽 벽과 앞 벽 (앞 벽 540~780은 문)
    walls: [
      [1114, 446, 1126, 930],
      [60, 924, 540, 936],
      [780, 924, 1126, 936],
    ],
    groups: [
      // 왼쪽 전략 회의실: 8인 회의 테이블, 자료 수납장, 지구본, 화분 (세계지도 화면은 panels)
      meetingTable(620, 760, 1, 560),
      prop("credenza", 230, 600, 1),
      prop("globe", 1000, 620, 0.7),
      prop("plant", 1050, 900, 0.5),
      // 가운데 오너 집무실: 둥근 단(decor) 위 집무 책상과 높은 집무 의자 (메달리온·배너는 executive-floor)
      execDesk(1672, 720, 1),
      // 오른쪽 AI·데이터 보안 관제실: 곡선 관제 화면 벽, 서버 랙 넷, 관제 책상 둘, 보안 키오스크, 간판
      prop("sign-command", 2770, 480, 1),
      prop("command-wall", 2770, 590, 0.8),
      ...[2300, 2440, 3100, 3236].map((x) => prop("server-rack", x, 560, 0.7)),
      desk(2520, 840, 0.6, "-navy"),
      desk(3020, 840, 0.6, "-navy", 1, -1),
      prop("lock-kiosk", 3220, 960, 1),
      // 앞 왼쪽 라운지: 소파, 찻상, 1인 소파
      sofa(360, 1120, 0.66, "-navy"),
      prop("tea-table-navy", 700, 1110, 0.5),
      armchair(950, 1120, 0.6, "-lavender"),
      // 앞 가운데: 5층 안내판, 화분, 보안 출입구 키오스크 둘 (바닥의 공식 심볼 문양은 executive-floor)
      prop("sign-5f", 1280, 1110, 0.8),
      prop("plant", 1130, 1150, 0.6),
      prop("plant", 2214, 1150, 0.6),
      prop("lock-kiosk", 1470, 1150, 1),
      prop("lock-kiosk", 1874, 1150, 1),
      // 앞 오른쪽 전망 라운지: 소파, 찻상, 1인 소파
      sofa(2520, 1120, 0.62, "-navy"),
      prop("tea-table-navy", 2850, 1110, 0.48),
      armchair(3130, 1120, 0.6, "-navy"),
    ],
    decor: [
      // 집무실 둥근 단 (올라설 수 있다)과 돔 아래 홀로그램
      { kind: "stage", x: 1672, y: 690, rx: 440, ry: 120 },
      { kind: "hologram", x: 1672, y: 560, r: 70 },
      { kind: "rug", x: 620, y: 740, rx: 440, ry: 150, color: "rgba(214,205,230,0.4)" },
      { kind: "rug", x: 640, y: 1100, rx: 440, ry: 80, color: "rgba(227,181,79,0.16)" },
      { kind: "rug", x: 2780, y: 1100, rx: 440, ry: 80, color: "rgba(227,181,79,0.16)" },
    ],
    panels: [
      // 전략 회의실 뒷벽: 세계지도 화면 (장식 그림)
      { art: "world-map", x: 600, lift: 300, w: 560, h: 280 },
    ],
  }),
};
