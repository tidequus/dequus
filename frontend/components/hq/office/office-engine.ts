/** 층별 사무실 화면 엔진: 걷기, 앉기, 가구 앞뒤 가림. 외부 라이브러리 없음. */
import { ROOM_HEIGHT, ROOM_WIDTH, type Box, type Decor, type FloorPlan, type Pt, type Seat } from "./office-floors";
import type { ActorFrame, LobbyScene } from "./office-lobby-3d";
import { CROWN_FITS, drawCrown, type CrownFit } from "./crown-art";
import { MARI_MEDAL, drawMedal, type MedalFit } from "./medal-art";

/** 다른 접속자가 이만큼(방 좌표) 넘게 떨어져 있으면 걸어가지 않고 바로 옮긴다 */
const VISITOR_JUMP_DISTANCE = 900;

type Dir = "f" | "s" | "b";

/** yongi, mari: 전용 그림 사용 / simple: 앞·뒤 그림 주소만 있는 회원 캐릭터 */
export type OfficeSprite =
  | { kind: "yongi" }
  | { kind: "mari" }
  | { kind: "simple"; front: string; back?: string };

export interface OfficePerson {
  id: string;
  name: string;
  sprite: OfficeSprite;
  /** 이름표 테두리 색 (회원이 고른 이름표 색) */
  tagColor?: string;
  /** 이름표 아래 줄의 작은 글씨 (담당 역할). 없으면 이름만 보여 준다 */
  subtitle?: string | null;
  /** 왕관을 씌운다. 오너 계정(용이)에게만 켠다 */
  crown?: boolean;
  /** 금메달 목걸이를 건다. 1층 안내 NPC와 4층 마리(에이전트·관리자 입구)에게만 켠다 (회원·팀원·접속자는 켜지 않는다) */
  medal?: boolean;
  /** 서 있을 자리 (방 좌표). 있으면 그 자리에 서 있고 스스로 돌아다니지 않으며, 담당 역할(subtitle)은 마우스를 올렸을 때만 보여 준다 */
  at?: Pt;
  /** 3D 화면의 캐릭터 크기 배율 (이름표 크기는 그대로). 없으면 1 */
  size?: number;
}

/** 같은 층 다른 접속자: 받은 위치까지 걸어가고, 스스로 돌아다니지 않는다 */
export interface OfficeVisitor {
  person: OfficePerson;
  x: number;
  y: number;
  /** 회의실 의자 번호(plan.seats 순서). 있으면 그 의자로 가서 앉는다 */
  seat?: number | null;
}

export interface OfficeOptions {
  plan: FloorPlan;
  /** 그림 폴더 주소. 예: "/hq/v1/office" */
  assetBase: string;
  /** 내 캐릭터. 로그인하지 않은 방문자는 null */
  player: OfficePerson | null;
  /** 화면에 처음부터 있는 캐릭터. 스스로 돌아다니는 캐릭터는 3명 이하 권장 (자리(at)가 정해진 캐릭터는 제자리에 서 있다) */
  npcs: OfficePerson[];
  onSelect?: (npcId: string) => void;
  /** 넘기면 의자를 눌렀을 때 그 의자 앞까지 걸어간 뒤 이 함수를 부른다 (서버가 거리를 확인하고 허락하면 sitPlayer로 앉힌다) */
  onSeat?: (seatIndex: number) => void;
  /** 켜면 그림판을 감싼 칸의 높이에 맞춰 화면 세로 길이를 늘린다 (예: 3층은 옆 채팅창 높이까지). 그림을 늘이지 않고 더 넓게 그린다 */
  fill?: boolean;
}

export interface OfficeHandle {
  stop: () => void;
  /** 켜면 층 전체를 한눈에 보여준다. */
  setOverview: (on: boolean) => void;
  /** 내 캐릭터의 그림·이름표만 바꾼다. 서 있던 자리와 앉은 자리는 그대로 둔다. */
  setPlayer: (person: OfficePerson) => Promise<void>;
  /** 내 캐릭터의 지금 위치 (방 좌표). 로그인하지 않았으면 null */
  getPlayerPosition: () => Pt | null;
  /** 다른 접속자 목록을 통째로 넘긴다: 새 사람은 추가, 있던 사람은 그 위치로 걸어가고, 빠진 사람은 지운다 */
  setVisitors: (visitors: OfficeVisitor[]) => Promise<void>;
  /** 내 캐릭터가 다닐 수 있는 칸들 [왼쪽, 위, 오른쪽, 아래]. 어느 한 칸 안이면 걸을 수 있다. null이면 방 전체 */
  setPlayerBounds: (bounds: Box[] | null) => void;
  /** 3층 방 명패의 이름 {방 번호: 닉네임}. 3D가 아닌 화면과 다른 층에서는 아무것도 하지 않는다 */
  setPlaques: (names: Record<number, string>) => void;
  /** 내 캐릭터를 그 자리 가까운 빈 곳으로 바로 옮긴다 (앉아 있었으면 일어난다) */
  placePlayer: (x: number, y: number) => void;
  /** 내 캐릭터를 그 의자로 걸어가 앉힌다 */
  sitPlayer: (seatIndex: number) => void;
  /** 앉아 있거나 앉으러 가던 내 캐릭터를 일으킨다 */
  standPlayer: () => void;
  /** 내가 앉았거나 앉으러 가는 의자 번호. 없으면 null */
  getPlayerSeat: () => number | null;
}

interface Rig {
  split: number;
  y0: number;
  hip: Pt;
  leg: Pt[];
  cut: number;
  cutx: number;
  eyes: { at: [Pt, Pt]; rx: number; ry: number };
  skin: string;
  under: string;
  feet: { at: [Pt, Pt]; rx: number; ry: number };
}

type Drawable = HTMLImageElement | HTMLCanvasElement;

interface Look {
  k: number;
  y0: number;
  split: number;
  front: Drawable;
  back: Drawable;
  rig?: Rig;
  side?: { w: number; h: number; body: Drawable; near: Drawable; far: Drawable };
  sit?: Drawable;
}

interface Hop {
  t: number;
  from: [number, number, number, number];
  to: [number, number, number, number];
  out: boolean;
}

interface Actor {
  person: OfficePerson;
  look: Look;
  x: number;
  y: number;
  dir: Dir;
  flip: 1 | -1;
  path: Pt[];
  phase: number;
  moving: boolean;
  idle: number;
  seat: Seat | null;
  want: Seat | null;
  hop: Hop | null;
  next: { to: Pt; seat: Seat | null } | null;
  wait: number;
  seed: number;
}

const CELL = 26;
const COLS = Math.floor(ROOM_WIDTH / CELL);
const ROWS = Math.floor(ROOM_HEIGHT / CELL);
const FLOOR_TOP = 446;
const FLOOR_BOTTOM = ROOM_HEIGHT - 30;

const RIGS: Record<"yongi" | "mari", Rig> = {
  yongi: {
    split: 168,
    y0: 335,
    hip: [100, 318],
    leg: [[66, 300], [142, 300], [150, 345], [122, 372], [120, 404], [50, 404], [58, 372], [70, 340]],
    cut: 352,
    cutx: 146,
    eyes: { at: [[104, 138], [224, 138]], rx: 27, ry: 32 },
    skin: "#67b8f8",
    under: "#3f9df0",
    feet: { at: [[72, 160], [206, 160]], rx: 38, ry: 43 },
  },
  mari: {
    split: 137,
    y0: 335,
    hip: [106, 325],
    leg: [[64, 305], [144, 305], [148, 350], [146, 400], [58, 400], [66, 360]],
    cut: 350,
    cutx: 148,
    eyes: { at: [[80, 162], [197, 162]], rx: 29, ry: 33 },
    skin: "#fdf8fb",
    under: "#f3eaf4",
    feet: { at: [[69, 168], [216, 168]], rx: 33, ry: 36 },
  },
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
  return [canvas, ctx];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`그림을 불러오지 못했습니다: ${src}`));
    img.src = src;
  });
}

async function loadLook(sprite: OfficeSprite, base: string): Promise<Look> {
  if (sprite.kind === "simple") {
    const front = await loadImage(sprite.front);
    const back = sprite.back ? await loadImage(sprite.back) : front;
    return { k: 400 / front.height, y0: front.height * 0.83, split: front.width / 2, front, back };
  }
  const rig = RIGS[sprite.kind];
  const [front, side, back, bottom] = await Promise.all([
    loadImage(`${base}/${sprite.kind}-front.webp`),
    loadImage(`${base}/${sprite.kind}-side.webp`),
    loadImage(`${base}/${sprite.kind}-back.webp`),
    loadImage(`${base}/${sprite.kind}-bottom.webp`),
  ]);

  const [near, n] = makeCanvas(side.width, side.height + 30);
  n.save();
  n.beginPath();
  for (const [x, y] of rig.leg) n.lineTo(x, y);
  n.closePath();
  n.clip();
  n.drawImage(side, 0, 0);
  n.restore();
  const top = Math.min(...rig.leg.map(([, y]) => y));
  const fade = n.createLinearGradient(0, top, 0, top + 34);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  n.globalCompositeOperation = "destination-out";
  n.fillStyle = fade;
  n.fillRect(0, 0, side.width, top + 34);

  const [far, f] = makeCanvas(near.width, near.height);
  f.drawImage(near, 0, 0);
  f.globalCompositeOperation = "source-atop";
  f.fillStyle = "rgba(40,40,120,0.2)";
  f.fillRect(0, 0, far.width, far.height);

  const [body, b] = makeCanvas(side.width, side.height);
  b.drawImage(side, 0, 0);
  b.clearRect(0, rig.cut, rig.cutx, side.height - rig.cut);
  b.globalCompositeOperation = "destination-over";
  b.fillStyle = rig.under;
  b.beginPath();
  b.ellipse(rig.hip[0], rig.cut - 14, 34, 22, 0, 0, Math.PI * 2);
  b.fill();

  const [sit, s] = makeCanvas(front.width, 440);
  s.drawImage(front, 0, 0, front.width, rig.y0, 0, 0, front.width, rig.y0);
  s.drawImage(front, 0, rig.y0, front.width, front.height - rig.y0, 0, rig.y0, front.width, 36);
  rig.feet.at.forEach(([x, y], i) => {
    const cx = rig.split + (i === 0 ? -66 : 66);
    const cy = 358;
    s.save();
    s.beginPath();
    s.ellipse(cx, cy, rig.feet.rx, rig.feet.ry, 0, 0, Math.PI * 2);
    s.clip();
    s.drawImage(bottom, cx - x, cy - y);
    s.restore();
  });

  return {
    k: 1,
    y0: rig.y0,
    split: rig.split,
    front,
    back,
    rig,
    side: { w: side.width, h: side.height, body, near, far },
    sit,
  };
}

/** 왕관은 그림 종류가 아니라 사람(person.crown)을 보고 씌운다 */
function crownOf(person: OfficePerson): CrownFit | undefined {
  return person.crown && person.sprite.kind !== "simple" ? CROWN_FITS[person.sprite.kind] : undefined;
}

/** 금메달 목걸이는 공식 마리 그림에만 맞춰 두었다 */
function medalOf(person: OfficePerson): MedalFit | undefined {
  return person.medal && person.sprite.kind === "mari" ? MARI_MEDAL : undefined;
}

const inBox = (x: number, y: number, b: Box) => x > b[0] && x < b[2] && y > b[1] && y < b[3];

/** 층마다 다른 가구를 기준으로 길을 찾는 도구 */
export function createNavigator(plan: FloorPlan) {
const pad = 34;
function isFree(x: number, y: number): boolean {
  if (x <= 60 || x >= ROOM_WIDTH - 60 || y <= FLOOR_TOP || y >= FLOOR_BOTTOM) return false;
  return !plan.blocked.some((b) => x > b[0] - pad && x < b[2] + pad && y > b[1] - 4 && y < b[3] + 12);
}

function isClear(a: Pt, b: Pt): boolean {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
  for (let i = 1; i < n; i++) {
    if (!isFree(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
  }
  return true;
}


function nearestFree(x: number, y: number): Pt {
  if (isFree(x, y)) return [x, y];
  let best: Pt = plan.start;
  let bestD = Infinity;
  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      const d = (i * CELL - x) ** 2 + (j * CELL - y) ** 2;
      if (d < bestD && isFree(i * CELL, j * CELL)) {
        bestD = d;
        best = [i * CELL, j * CELL];
      }
    }
  }
  return best;
}

/** 가구를 피해 가는 길 찾기 */
function findRoute(start: Pt, target: Pt): Pt[] {
  const end = nearestFree(target[0], target[1]);
  if (isClear(start, end)) return [end];
  const key = (p: Pt) => Math.round(p[0] / CELL) + Math.round(p[1] / CELL) * COLS;
  const from = key(nearestFree(start[0], start[1]));
  const goal = key(end);
  const dist = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, number>();
  const open = new Set<number>([from]);
  while (open.size > 0) {
    let cur = -1;
    let low = Infinity;
    for (const q of open) {
      const d = dist.get(q) ?? Infinity;
      if (d < low) {
        low = d;
        cur = q;
      }
    }
    open.delete(cur);
    if (cur === goal) break;
    const cx = cur % COLS;
    const cy = Math.floor(cur / COLS);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const x = cx + dx;
        const y = cy + dy;
        if ((dx === 0 && dy === 0) || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const id = x + y * COLS;
        if (id !== goal && !isFree(x * CELL, y * CELL)) continue;
        const d = low + Math.hypot(dx, dy);
        if (d < (dist.get(id) ?? Infinity)) {
          dist.set(id, d);
          prev.set(id, cur);
          open.add(id);
        }
      }
    }
  }
  if (goal !== from && !prev.has(goal)) return [];
  const points: Pt[] = [end];
  for (let u = prev.get(goal); u !== undefined && u !== from; u = prev.get(u)) {
    points.unshift([(u % COLS) * CELL, Math.floor(u / COLS) * CELL]);
  }
  const out: Pt[] = [];
  let at = start;
  let i = 0;
  while (i < points.length) {
    let j = points.length - 1;
    while (j > i && !isClear(at, points[j] ?? end)) j--;
    at = points[j] ?? end;
    out.push(at);
    i = j + 1;
  }
  return out;
}

return { isFree, nearestFree, findRoute };
}

/** 화면을 시작하고, 정리 함수를 돌려준다. */
export async function startOffice(canvas: HTMLCanvasElement, options: OfficeOptions): Promise<OfficeHandle> {
  const { plan, assetBase: base, player, npcs, onSelect, onSeat, fill = false } = options;
  const { isFree, nearestFree, findRoute } = createNavigator(plan);
  const { furniture: placed, seats } = plan;
  const scaleAt = (y: number) => 0.4 + ((y - FLOOR_TOP) / (FLOOR_BOTTOM - FLOOR_TOP)) * 0.26;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 3D 층: 그림은 three.js가 그리고, 캐릭터는 작은 그림판에 하나씩 그려 넘긴다. 3D를 못 그리면 그림 배경으로 그린다.
  const lobby3d = plan.scene === "3d" ? await import("./office-lobby-3d") : null;
  const scene3d: LobbyScene | null =
    lobby3d && lobby3d.canUseWebGL()
      ? await lobby3d.createLobbyScene(canvas, plan, { assetBase: base, floorTop: FLOOR_TOP, floorBottom: FLOOR_BOTTOM, calm })
      : null;
  const actorSize = lobby3d?.ACTOR_CANVAS;
  const found = scene3d && actorSize ? makeCanvas(1, 1)[1] : canvas.getContext("2d");
  if (!found) {
    scene3d?.dispose();
    throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
  }
  const ctx: CanvasRenderingContext2D = found;
  /** 지금 그리는 그림판. 3D 층에서는 캐릭터마다 잠깐 바꿔 그린다 */
  let g = ctx;
  if (scene3d) canvas.style.touchAction = "pan-y";

  // 화면에 보이는 크기. 휴대폰은 세로로 넓게 보여준다.
  const view = { w: 1672, h: 941, x: 0, y: 0, zoom: 1 };
  let overview = false;
  let settled = false;
  function viewSize() {
    const box = canvas.parentElement;
    const narrow = (box?.clientWidth ?? 1000) < 700;
    const w = narrow ? 860 : 1672;
    if (!fill || !box || box.clientWidth === 0) return { w, h: narrow ? 1000 : 941 };
    // 칸의 가로·세로 비율 그대로 그린다 (너무 납작하거나 길어지지 않게 0.5~1.4배로 막는다)
    return { w, h: Math.round(w * Math.min(1.4, Math.max(0.5, box.clientHeight / box.clientWidth))) };
  }
  function resize() {
    const size = viewSize();
    view.w = size.w;
    view.h = size.h;
    if (scene3d) scene3d.setSize(view.w, view.h);
    else {
      canvas.width = view.w;
      canvas.height = view.h;
    }
    settled = false;
  }
  resize();

  const people = player ? [player, ...npcs] : npcs;
  // 같은 그림을 쓰는 캐릭터(예: 4층 에이전트 마리들)는 그림을 한 번만 불러와 함께 쓴다 (다른 접속자도 같은 목록을 쓴다)
  const lookCache = new Map<string, Promise<Look>>();
  function lookFor(sprite: OfficeSprite): Promise<Look> {
    const key = JSON.stringify(sprite);
    let look = lookCache.get(key);
    if (!look) {
      look = loadLook(sprite, base);
      look.catch(() => lookCache.delete(key));
      lookCache.set(key, look);
    }
    return look;
  }
  const names = [...new Set(placed.map(([name]) => name))];
  const [room, furniture, looks] = await Promise.all([
    scene3d ? null : loadImage(`${base}/room-${plan.art ?? plan.floor}.webp`),
    // 그림 파일이 없는 가구(3D 전용 가구)는 그림 배경 화면에서 건너뛴다
    scene3d ? [] : Promise.all(names.map(async (name) => [name, await loadImage(`${base}/${name}.webp`).catch(() => null)] as const)),
    Promise.all(people.map(async (p) => ({ person: p, look: await lookFor(p.sprite) }))),
  ]).catch((error: unknown) => {
    // 3D 장면을 만든 뒤 그림을 못 불러오면 화면 핸들이 만들어지지 않아 stop()이 불리지 않으므로 여기서 정리한다
    scene3d?.dispose();
    throw error;
  });
  const pieces = new Map(furniture.flatMap(([name, im]) => (im ? [[name, im] as const] : [])));
  const decor = plan.decor ?? [];

  const actors: Actor[] = looks.map(({ person, look }, i) => {
    const spot = player ? i - 1 : i;
    const wanted = person.at ?? (spot < 0 ? plan.start : (plan.npcStart[spot % plan.npcStart.length] ?? plan.start));
    const [x, y] = nearestFree(wanted[0], wanted[1]);
    return {
      person, look, x, y, dir: "f", flip: 1, path: [], phase: 0, moving: false, idle: 0,
      seat: null, want: null, hop: null, next: null, wait: 1 + i * 2, seed: i * 1.7,
    };
  });
  const me: Actor | null = player ? (actors[0] ?? null) : null;
  // 처음 만든 NPC들. 다른 접속자(visitors)는 여기에 넣지 않아 스스로 돌아다니거나 클릭 대상이 되지 않는다.
  const others = actors.filter((a) => a !== me);

  let time = 0;
  let hover: Actor | null = null;
  let mark: { at: Pt; t: number } | null = null;
  /** 내 캐릭터가 다닐 수 있는 칸들 (서버가 정해 준 복도·회의실·내 사무실). null이면 제한 없음 */
  let bounds: Box[] | null = null;
  const inBounds = (x: number, y: number) => !bounds || bounds.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
  /** 누를 수 있는 이름표(id가 있는 label)의 마지막으로 그린 자리 [왼쪽, 위, 오른쪽, 아래] */
  const spots: { id: string; box: Box }[] = [];
  const keys = new Set<string>();
  /** 서버 좌석일 때 걸어가는 중인 의자 번호. 도착하면 onSeat로 앉기를 요청한다 (다른 곳으로 움직이면 취소) */
  let pendingSeat: number | null = null;

  const taken = (seat: Seat, self: Actor) =>
    actors.some((o) => o !== self && (o.seat === seat || (o.hop !== null && o.want === seat)));

  function leave(a: Actor) {
    if (!a.seat) return;
    const { at, from, s, z } = a.seat;
    a.hop = { t: 0, from: [at[0], at[1], s, z], to: [from[0], from[1], scaleAt(from[1]), from[1]], out: true };
  }

  function go(a: Actor, to: Pt, seat: Seat | null) {
    if (a.hop) return;
    if (a.seat) {
      a.next = { to, seat };
      leave(a);
      return;
    }
    a.want = seat;
    a.path = findRoute([a.x, a.y], seat ? seat.from : to);
  }

  function stepHop(a: Actor, hop: Hop, dt: number) {
    hop.t = Math.min(1, hop.t + dt / 0.5);
    const e = hop.t * hop.t * (3 - 2 * hop.t);
    a.x = hop.from[0] + (hop.to[0] - hop.from[0]) * e;
    a.y = hop.from[1] + (hop.to[1] - hop.from[1]) * e;
    if (hop.t < 1) return;
    a.hop = null;
    if (hop.out) {
      a.seat = null;
      const next = a.next;
      a.next = null;
      if (next) go(a, next.to, next.seat);
    } else {
      a.seat = a.want;
      a.want = null;
    }
  }

  function arrive(a: Actor) {
    if (a === me && pendingSeat !== null && onSeat) {
      const index = pendingSeat;
      pendingSeat = null;
      onSeat(index);
      return;
    }
    const seat = a.want;
    if (!seat) return;
    if (taken(seat, a)) {
      a.want = null;
      return;
    }
    a.dir = seat.back ? "b" : "f";
    a.hop = {
      t: 0,
      from: [a.x, a.y, scaleAt(a.y), a.y],
      to: [seat.at[0], seat.at[1], seat.s, seat.z],
      out: false,
    };
  }

  function step(a: Actor, dt: number) {
    a.wait -= dt;
    a.moving = false;
    if (a.hop) {
      stepHop(a, a.hop, dt);
      return;
    }
    if (a.seat || a === hover) return;
    const speed = (95 + scaleAt(a.y) * 150) * dt;
    let dx = 0;
    let dy = 0;
    const kx = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    const ky = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));
    const goal = a.path[0];
    if (a === me && (kx !== 0 || ky !== 0)) {
      a.path = [];
      a.want = null;
      pendingSeat = null;
      const len = Math.hypot(kx, ky * 0.7);
      dx = (kx / len) * speed;
      dy = ((ky * 0.7) / len) * speed;
      const ok = (x: number, y: number) => isFree(x, y) && inBounds(x, y);
      if (!ok(a.x + dx, a.y + dy)) {
        if (ok(a.x + dx, a.y)) dy = 0;
        else if (ok(a.x, a.y + dy)) dx = 0;
        else dx = dy = 0;
      }
    } else if (goal) {
      // 내 구역 밖으로 나가는 길이면 그 자리에서 멈춘다
      if (a === me && !inBounds(goal[0], goal[1])) {
        a.path = [];
        a.want = null;
        pendingSeat = null;
        return;
      }
      const d = Math.hypot(goal[0] - a.x, goal[1] - a.y);
      if (d <= speed) {
        [a.x, a.y] = goal;
        a.path.shift();
        a.moving = a.path.length > 0;
        if (a.path.length === 0) arrive(a);
        return;
      }
      dx = ((goal[0] - a.x) / d) * speed;
      dy = ((goal[1] - a.y) / d) * speed;
    }
    if (dx !== 0 || dy !== 0) {
      a.x += dx;
      a.y += dy;
      a.moving = true;
      a.idle = 0;
      a.phase += dt * 8.5;
      if (Math.abs(dx) > Math.abs(dy) * 0.8) {
        a.dir = "s";
        a.flip = dx > 0 ? -1 : 1;
      } else a.dir = dy > 0 ? "f" : "b";
    } else if (a.dir !== "f") {
      a.idle += dt;
      if (a.idle > 0.9) a.dir = "f";
    }
  }

  function wander(a: Actor) {
    if (calm || a.person.at || a === hover || a.wait > 0 || a.path.length > 0 || a.hop) return;
    a.wait = 6 + Math.random() * 7;
    const open = seats.filter(
      (s) => Math.abs(s.at[0] - a.x) < 1100 && !actors.some((o) => o.seat === s || o.want === s),
    );
    const seat = open[Math.floor(Math.random() * open.length)];
    if (seat && Math.random() < 0.5) go(a, seat.from, seat);
    else go(a, [Math.min(ROOM_WIDTH - 90, Math.max(90, a.x + (Math.random() - 0.5) * 1500)), 640 + Math.random() * 500], null);
  }

  function shadow(x: number, y: number, w: number, h: number, alpha: number) {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    q.addColorStop(0, `rgba(50,40,125,${alpha})`);
    q.addColorStop(0.55, `rgba(50,40,125,${alpha * 0.6})`);
    q.addColorStop(1, "rgba(50,40,125,0)");
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function eyelids(rig: Rig) {
    for (const [x, y] of rig.eyes.at) {
      g.fillStyle = rig.skin;
      g.beginPath();
      g.ellipse(x, y, rig.eyes.rx, rig.eyes.ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#23306f";
      g.lineWidth = 5;
      g.lineCap = "round";
      g.beginPath();
      g.arc(x, y - 6, 19, 0.35, Math.PI - 0.35);
      g.stroke();
    }
  }

  function sizeOf(a: Actor): number {
    if (a.hop) return a.hop.from[2] + (a.hop.to[2] - a.hop.from[2]) * a.hop.t;
    return a.seat ? a.seat.s : scaleAt(a.y);
  }

  function drawStanding(a: Actor, swing: number, blink: boolean) {
    const { look } = a;
    const isBack = a.dir === "b" && !a.hop;
    const im = isBack ? look.back : look.front;
    const mid = isBack ? Math.floor(im.width / 2) : look.split;
    const y0 = (look.y0 * im.height) / look.front.height;
    const legH = im.height - y0;
    g.scale(look.k, look.k);
    g.translate(-mid, -im.height);
    g.drawImage(im, 0, 0, im.width, y0 + 1, 0, 0, im.width, y0 + 1);
    const l = a.moving ? Math.max(0, swing) : 0;
    const r = a.moving ? Math.max(0, -swing) : 0;
    g.drawImage(im, 0, y0, mid, legH, 0, y0, mid, legH * (1 - l * 0.3));
    g.drawImage(im, mid, y0, im.width - mid, legH, mid, y0, im.width - mid, legH * (1 - r * 0.3));
    if (blink && !isBack && look.rig) eyelids(look.rig);
    const medal = medalOf(a.person);
    if (medal && !isBack) drawMedal(g, medal, "front");
    const crown = crownOf(a.person);
    if (crown) drawCrown(g, crown, isBack ? "back" : "front");
  }

  /** still: 3D 층용. 그림자·숨쉬기·타자 흔들림은 3D 화면이 따로 처리한다 */
  function drawActor(a: Actor, still = false) {
    const { look } = a;
    const crown = crownOf(a.person);
    const medal = medalOf(a.person);
    const s = sizeOf(a);
    const swing = Math.sin(a.phase);
    const jump = a.hop ? Math.sin(a.hop.t * Math.PI) * 46 : 0;
    const bob = a.moving ? Math.abs(swing) * 7 * s : 0;
    if (!a.seat && !still) shadow(a.x, a.y - 4, 118 * s * (1 - bob / 60), 30 * s, a.hop ? 0.22 : 0.42);
    const breath = calm || a.moving || still ? 1 : 1 + Math.sin(time * 2.4 + a.seed) * 0.009;
    const blink = !calm && (time + a.seed) % 3.7 < 0.13;
    const seat = a.hop ? null : a.seat;
    g.save();
    g.translate(a.x, a.y - bob - jump);
    g.scale(s, s * breath);
    if (seat?.typing && !calm && !still) g.translate(0, Math.sin(time * 13) * 1.5);
    if (still && seat?.sitY !== undefined && (plan.floor === 3 || plan.floor === 5)) {
      // 3·5층 3D 책상·회의 의자: 엉덩이가 발 자리보다 (그림 높이 − y0)만큼 위에 오게 그린다. 3D가 그만큼 좌판 위로 올린다
      const hip = look.front.height - look.y0;
      if (seat.back) {
        // 등을 보이는 자리: 뒷모습을 엉덩이에서 잘라 그린다 (다리는 앞의 등받이에 가려진다)
        const y0 = (look.y0 * look.back.height) / look.front.height;
        g.translate(-Math.floor(look.back.width / 2), -y0 - hip);
        g.drawImage(look.back, 0, 0, look.back.width, y0, 0, 0, look.back.width, y0);
        if (crown) drawCrown(g, crown, "back");
      } else if (look.sit) {
        g.translate(-look.split, -look.y0 - hip);
        g.drawImage(look.sit, 0, 0);
        if (blink && look.rig) eyelids(look.rig);
        if (medal) drawMedal(g, medal, "front");
        if (crown) drawCrown(g, crown, "front");
      } else {
        drawStanding(a, swing, blink);
      }
    } else if (seat?.legs && look.sit) {
      g.translate(-look.split, -400);
      g.drawImage(look.sit, 0, 0);
      if (blink && look.rig) eyelids(look.rig);
      if (medal) drawMedal(g, medal, "front");
      if (crown) drawCrown(g, crown, "front");
    } else if (a.dir === "s" && !a.hop && look.side && look.rig) {
      const { side, rig } = look;
      const angle = a.moving ? swing * 0.5 : 0;
      const leg = (im: Drawable, q: number) => {
        g.save();
        g.translate(rig.hip[0], rig.hip[1]);
        g.rotate(q);
        g.translate(-rig.hip[0], -rig.hip[1]);
        g.drawImage(im, 0, 0);
        g.restore();
      };
      g.scale(a.flip, 1);
      g.translate(-side.w * 0.42, -side.h);
      if (a.moving) g.rotate(-0.03);
      leg(side.far, -angle);
      g.drawImage(side.body, 0, 0);
      leg(side.near, angle);
      if (medal) drawMedal(g, medal, "side");
      if (crown) drawCrown(g, crown, "side");
    } else {
      if (a.moving) g.rotate(swing * 0.045);
      drawStanding(a, swing, blink);
    }
    g.restore();
  }

  /** 이름표: 위 줄은 이름(내 캐릭터는 "(나)"), 아래 줄은 담당 역할. 테두리는 각자 고른 이름표 색. */
  function drawTag(a: Actor) {
    const name = a === me ? `${a.person.name} (나)` : a.person.name;
    const sub = a.person.subtitle?.trim() || null;
    const nameFont = '700 21px system-ui, "Malgun Gothic", sans-serif';
    const subFont = '600 15px system-ui, "Malgun Gothic", sans-serif';
    g.font = nameFont;
    let w = g.measureText(name).width;
    if (sub) {
      g.font = subFont;
      w = Math.max(w, g.measureText(sub).width);
    }
    w += 30;
    const h = sub ? 52 : 33;
    const bottom = a.y - (crownOf(a.person) ? 426 : 410) * sizeOf(a) - 3;
    const top = bottom - h;
    g.fillStyle = a === hover ? "#5b45d6" : "rgba(255,255,255,0.94)";
    g.beginPath();
    g.roundRect(a.x - w / 2, top, w, h, 17);
    g.fill();
    if (a.person.tagColor) {
      g.strokeStyle = a.person.tagColor;
      g.lineWidth = 4;
      g.stroke();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = a === hover ? "#ffffff" : "#352a78";
    g.font = nameFont;
    g.fillText(name, a.x, sub ? top + 18 : top + h / 2);
    if (sub) {
      g.fillStyle = a === hover ? "rgba(255,255,255,0.85)" : "#6b6396";
      g.font = subFont;
      g.fillText(sub, a.x, top + 38);
    }
  }

  /** 화면이 내 캐릭터를 부드럽게 따라간다. */
  function moveCamera(dt: number) {
    const zoom = overview ? Math.min(view.w / ROOM_WIDTH, view.h / ROOM_HEIGHT) : 1;
    const w = view.w / zoom;
    const h = view.h / zoom;
    const limit = (v: number, size: number, room: number) =>
      size >= room ? (room - size) / 2 : Math.min(room - size, Math.max(0, v));
    const tx = limit((me?.x ?? ROOM_WIDTH / 2) - w / 2, w, ROOM_WIDTH);
    const ty = limit((me?.y ?? ROOM_HEIGHT / 2) - h * 0.62, h, ROOM_HEIGHT);
    const ease = settled && !calm ? 1 - Math.exp(-dt * 4) : 1;
    view.zoom = zoom;
    view.x += (tx - view.x) * ease;
    view.y += (ty - view.y) * ease;
    settled = true;
  }

  /** 바닥(러그·엠블럼)과 공중(홀로그램) 장식. 가구와 캐릭터보다 먼저 그린다. */
  function drawFlat(d: Exclude<Decor, { kind: "star" }>, t: number) {
    g.save();
    if (d.kind === "rug") {
      g.fillStyle = d.color;
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.7)";
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx - 18, d.ry - 7, 0, 0, Math.PI * 2);
      g.stroke();
    } else if (d.kind === "emblem") {
      const glow = 0.55 + 0.15 * Math.sin(t * 1.6);
      const halo = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.rx * 1.15);
      halo.addColorStop(0, `rgba(190,210,255,${0.45 * glow})`);
      halo.addColorStop(1, "rgba(190,210,255,0)");
      g.fillStyle = halo;
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx * 1.15, d.ry * 1.15, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(236,238,255,0.85)";
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(243,201,120,${0.6 + 0.3 * glow})`;
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = "rgba(150,170,240,0.55)";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx - 26, d.ry - 9, 0, 0, Math.PI * 2);
      g.stroke();
      // 가운데 별 네 개와 글자: 원근에 맞춰 세로로 눌러 바닥에 새긴 것처럼 그린다
      g.translate(d.x, d.y);
      g.scale(1, d.ry / d.rx);
      g.fillStyle = `rgba(255,214,140,${0.55 + 0.25 * glow})`;
      for (let i = 0; i < 4; i++) {
        const a = t * 0.25 + (i * Math.PI) / 2;
        const px = Math.cos(a) * d.rx * 0.72;
        const py = Math.sin(a) * d.rx * 0.72;
        g.beginPath();
        for (let j = 0; j < 8; j++) {
          const rr = j % 2 === 0 ? 26 : 9;
          const b = (j * Math.PI) / 4;
          g.lineTo(px + Math.cos(b) * rr, py + Math.sin(b) * rr);
        }
        g.closePath();
        g.fill();
      }
      g.font = '900 68px system-ui, "Malgun Gothic", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(92,110,214,0.42)";
      g.fillText(d.text, 0, 0);
    } else if (d.kind === "stage") {
      g.fillStyle = "rgba(247,246,255,0.95)";
      g.strokeStyle = "rgba(156,196,255,0.9)";
      g.lineWidth = 8;
      g.beginPath();
      g.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (d.kind === "link") {
      // 허브 연결선: 바닥의 빛 띠와, 허브에서 구역 쪽으로 흐르는 빛 점 (동작 줄이기면 t = 0이라 멈춘다)
      g.strokeStyle = "rgba(111,157,255,0.6)";
      g.lineWidth = 14;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(d.x, d.y);
      g.lineTo(d.x2, d.y2);
      g.stroke();
      const p = (t * 0.35 + (d.x2 + d.y2) * 0.001) % 1;
      g.fillStyle = "rgba(75,116,255,0.95)";
      g.beginPath();
      g.arc(d.x + (d.x2 - d.x) * p, d.y + (d.y2 - d.y) * p, 9, 0, Math.PI * 2);
      g.fill();
    } else {
      const { x, y, r } = d;
      const pulse = 0.8 + 0.2 * Math.sin(t * 2);
      const beam = g.createLinearGradient(x, y + r, x, FLOOR_TOP);
      beam.addColorStop(0, `rgba(170,215,255,${0.22 * pulse})`);
      beam.addColorStop(1, "rgba(170,215,255,0)");
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x - r * 0.5, y + r * 0.6);
      g.lineTo(x + r * 0.5, y + r * 0.6);
      g.lineTo(x + r * 1.4, FLOOR_TOP);
      g.lineTo(x - r * 1.4, FLOOR_TOP);
      g.fill();
      const halo = g.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9);
      halo.addColorStop(0, `rgba(200,230,255,${0.5 * pulse})`);
      halo.addColorStop(1, "rgba(200,230,255,0)");
      g.fillStyle = halo;
      g.beginPath();
      g.arc(x, y, r * 1.9, 0, Math.PI * 2);
      g.fill();
      const ring = (tilt: number, spin: number, color: string, back: boolean) => {
        g.strokeStyle = color;
        g.lineWidth = 6;
        g.beginPath();
        g.ellipse(x, y, r * 1.7, r * 0.42, tilt, back ? Math.PI + spin : spin, back ? Math.PI * 2 + spin : Math.PI + spin);
        g.stroke();
      };
      ring(-0.18, 0, "rgba(255,226,170,0.55)", true);
      const body = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      body.addColorStop(0, "rgba(245,252,255,0.95)");
      body.addColorStop(1, "rgba(140,190,250,0.55)");
      g.fillStyle = body;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        // 도는 경도선: 가로 폭을 시간에 따라 바꿔 자전하는 것처럼 보이게 한다
        const k = Math.cos(t * 0.7 + (i * Math.PI) / 4);
        g.beginPath();
        g.ellipse(x, y, Math.abs(k) * r, r, 0, 0, Math.PI * 2);
        g.stroke();
      }
      for (const v of [-0.5, 0, 0.5]) {
        g.beginPath();
        g.ellipse(x, y + v * r, r * Math.sqrt(1 - v * v), r * 0.16, 0, 0, Math.PI * 2);
        g.stroke();
      }
      ring(-0.18, 0, "rgba(255,226,170,0.85)", false);
      g.fillStyle = "rgba(255,250,230,0.95)";
      for (let i = 0; i < 3; i++) {
        // 링 위를 도는 작은 빛 (링과 같은 기울기로 돌린다)
        const a = t * 0.9 + (i * Math.PI * 2) / 3;
        const dx = Math.cos(a) * r * 1.7;
        const dy = Math.sin(a) * r * 0.42;
        g.beginPath();
        g.arc(x + dx * Math.cos(-0.18) - dy * Math.sin(-0.18), y + dx * Math.sin(-0.18) + dy * Math.cos(-0.18), 7, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  /** 별 조명: 은은하게 숨쉬듯 밝아졌다 어두워진다 */
  function drawStar(d: Extract<Decor, { kind: "star" }>, t: number) {
    const x = d.x;
    const y = d.y - d.lift;
    const s = d.s * 26;
    const glow = 0.7 + 0.3 * Math.sin(t * 2.2 + x);
    g.save();
    const halo = g.createRadialGradient(x, y - s, 0, x, y - s, s * 3);
    halo.addColorStop(0, `rgba(255,231,150,${0.55 * glow})`);
    halo.addColorStop(1, "rgba(255,231,150,0)");
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y - s, s * 3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff3c2";
    g.strokeStyle = "#f2c25b";
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(x + Math.cos(a) * rr, y - s + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  /** 3D 층: 바뀐 캐릭터만 각자 그림판에 다시 그려 3D 화면에 넘긴다 */
  const actorCanvases = new WeakMap<Actor, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; sig: string; look: Look | null }>();
  let frameDt = 0;
  function render3d(sc: LobbyScene, size: { w: number; h: number; foot: number; res: number }, seatLift: number, chairLift: number, chairNudge: number) {
    const frames: ActorFrame[] = actors.map((a) => {
      let c = actorCanvases.get(a);
      if (!c) {
        const [el, cx] = makeCanvas(Math.round(size.w * size.res), Math.round(size.h * size.res));
        c = { canvas: el, ctx: cx, sig: "", look: null };
        actorCanvases.set(a, c);
      }
      const blink = !calm && (time + a.seed) % 3.7 < 0.13;
      // 걷는 그림은 한 걸음(약 0.74초)에 8장만 다시 그린다 (여러 명일 때 그림 올리기 부담을 줄인다)
      const sig = [a.dir, a.flip, a.moving ? Math.round(a.phase / (Math.PI / 4)) : "-", blink, a.seat ? seats.indexOf(a.seat) : "", a.hop ? Math.round(a.hop.t * 24) : "", crownOf(a.person) ? "c" : "", medalOf(a.person) ? "m" : ""].join("|");
      const dirty = sig !== c.sig || c.look !== a.look;
      if (dirty) {
        c.sig = sig;
        c.look = a.look;
        g = c.ctx;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, c.canvas.width, c.canvas.height);
        g.scale(size.res, size.res);
        g.translate(size.w / 2, size.foot);
        const s = sizeOf(a);
        g.scale(1 / s, 1 / s);
        g.translate(-a.x, -a.y);
        drawActor(a, true);
        g = ctx;
      }
      // 소파·1인 소파에 앉으면 방석 높이만큼 올린다 (앉고 일어나는 동안은 사이 값)
      const seatOf = a.hop ? (a.hop.out ? a.seat : a.want) : a.seat;
      // 3·5층 책상·회의 의자: 좌판 높이만큼 올리고 의자 가운데(sitY) 깊이에 앉힌다
      const chair = (plan.floor === 3 || plan.floor === 5) && seatOf?.sitY !== undefined ? seatOf : null;
      const full = chair ? chairLift : seatOf?.legs ? seatLift * (seatOf.s / 0.68) : 0;
      const e = a.hop ? a.hop.t * a.hop.t * (3 - 2 * a.hop.t) : 1;
      const lift = a.hop ? (a.hop.out ? 1 - e : e) * full : full;
      // 책상·테이블 의자: 2D 앉는 자리(at)는 의자보다 뒤라서, 3D에서는 의자 앞(z)으로 당겨 의자에 앉은 것처럼 보이게 한다
      const pull = chair?.sitY !== undefined ? chair.sitY - chair.at[1] : seatOf && !seatOf.legs ? seatOf.z - seatOf.at[1] : 0;
      const depth = a.y + pull * (a.hop ? (a.hop.out ? 1 - e : e) : 1);
      const breath = calm || a.moving ? 1 : 1 + Math.sin(time * 2.4 + a.seed) * 0.009;
      return {
        key: a,
        canvas: c.canvas,
        dirty,
        x: a.x,
        y: depth,
        lift,
        // 앞을 보고 앉은 자리만 당긴다. 등을 보이는 자리는 앞의 등받이가 허리를 가리는 편이 자연스럽다
        nudge: chair && !chair.back && !a.hop ? chairNudge : 0,
        breath,
        size: a.person.size ?? 1,
        shadow: !a.seat && !a.hop,
        tag: {
          name: a === me ? `${a.person.name} (나)` : a.person.name,
          sub: a.person.at && a !== hover ? null : a.person.subtitle?.trim() || null,
          color: a.person.tagColor,
          hover: a === hover,
        },
      };
    });
    sc.render({
      actors: frames,
      mark: mark ? { at: mark.at, age: time - mark.t } : null,
      focus: me ? [me.x, me.y] : null,
      overview,
      dt: frameDt,
      time,
      snap: !settled,
    });
    settled = true;
  }

  function render() {
    if (scene3d && actorSize && lobby3d) {
      render3d(scene3d, actorSize, lobby3d.SEAT_LIFT, lobby3d.CHAIR_SIT_LIFT, lobby3d.CHAIR_NUDGE);
      return;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#eeeafd";
    g.fillRect(0, 0, view.w, view.h);
    g.setTransform(view.zoom, 0, 0, view.zoom, -view.x * view.zoom, -view.y * view.zoom);
    if (room) g.drawImage(room, 0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    const layers: { z: number; draw: () => void }[] = [];
    const t = calm ? 0 : time;
    for (const d of decor) {
      if (d.kind === "star") layers.push({ z: d.y, draw: () => drawStar(d, t) });
      else drawFlat(d, t);
    }
    for (const [name, x, y, k] of placed) {
      const im = pieces.get(name);
      if (!im) continue;
      shadow(x + 6, y - 8, im.width * k * 0.56, 34 * k + 8, 0.42);
      layers.push({ z: y, draw: () => g.drawImage(im, x - (im.width * k) / 2, y - im.height * k, im.width * k, im.height * k) });
    }
    spots.length = 0;
    for (const { text, x, y, color, id } of plan.labels) {
      g.font = '700 22px system-ui, "Malgun Gothic", sans-serif';
      const w = g.measureText(text).width + 34;
      if (id) spots.push({ id, box: [x - w / 2, y - 18, x + w / 2, y + 18] });
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x - w / 2, y - 18, w, 36, 18);
      g.fill();
      g.fillStyle = "#ffffff";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x, y);
    }
    if (mark && time - mark.t < 0.6) {
      const p = (time - mark.t) / 0.6;
      g.strokeStyle = `rgba(255,255,255,${1 - p})`;
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(mark.at[0], mark.at[1], 14 + 30 * p, 6 + 13 * p, 0, 0, Math.PI * 2);
      g.stroke();
    }
    for (const a of actors) {
      const z = a.hop ? (a.hop.out ? a.hop.from[3] : a.hop.to[3]) : a.seat ? a.seat.z : a.y;
      layers.push({ z, draw: () => drawActor(a) });
    }
    layers.sort((p, q) => p.z - q.z).forEach((layer) => layer.draw());
    actors.forEach(drawTag);
    for (const a of actors) {
      if (a.hop || !a.seat?.typing) continue;
      for (let i = 0; i < 3; i++) {
        const p = (time * 1.2 + i / 3) % 1;
        g.fillStyle = `rgba(255,255,255,${Math.sin(p * Math.PI)})`;
        g.beginPath();
        g.arc(a.x + (184 + i * 26) * sizeOf(a), a.y - (194 + p * 45) * sizeOf(a), 10 * sizeOf(a), 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function pointAt(e: MouseEvent): Pt {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * view.w) / r.width / view.zoom + view.x,
      ((e.clientY - r.top) * view.h) / r.height / view.zoom + view.y,
    ];
  }

  function npcAt([x, y]: Pt): Actor | null {
    const hits = others.filter((a) => {
      const s = sizeOf(a);
      return Math.abs(x - a.x) < 125 * s && y < a.y && y > a.y - 440 * s;
    });
    return hits.sort((a, b) => b.y - a.y)[0] ?? null;
  }

  /** 누른 곳: 바닥 위치(방 좌표), 누른 NPC, 누른 의자, 누른 이름표 */
  function target(e: MouseEvent): { point: Pt | null; npc: Actor | null; seat: Seat | undefined; spot: string | null } {
    if (scene3d) {
      const hit = scene3d.pick(e.clientX, e.clientY);
      const f = hit.furniture;
      const floor = hit.floor;
      // 의자 다리 사이로 바닥을 눌렀어도, 앉는 자리 바로 옆이면 그 의자로 본다
      const seat = f
        ? [...seats].reverse().find((s) => inBox(f.x, f.footY - 10, s.hit))
        : floor
          ? seats.find((s) => inBox(floor[0], floor[1], s.hit) && Math.hypot(s.at[0] - floor[0], s.at[1] - floor[1]) < 80)
          : undefined;
      // 앉을 수 없는 가구를 누르면 그 가구 앞으로 걸어간다
      const point: Pt | null = f ? [f.x, f.footY + 40] : floor;
      // 누를 수 있는 가구 자리(plan.hotspots): 누른 가구의 발 자리가 그 안이면 onSelect(id)
      const spot = f ? (plan.hotspots?.find(({ box }) => inBox(f.x, f.footY, box))?.id ?? null) : null;
      return { point, npc: others.find((a) => a === hit.actor) ?? null, seat, spot };
    }
    const p = pointAt(e);
    return {
      point: p,
      npc: npcAt(p),
      seat: [...seats].reverse().find((s) => inBox(p[0], p[1], s.hit)),
      spot: spots.find(({ box }) => inBox(p[0], p[1], box))?.id ?? null,
    };
  }

  /** 3D 층: 끌어서 돌려 보기. 끌고 난 뒤의 클릭은 무시한다 */
  let down: { x: number; y: number } | null = null;
  let dragged = false;
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
    dragged = false;
  };
  const onUp = () => {
    down = null;
  };

  const onClick = (e: MouseEvent) => {
    if (dragged) {
      dragged = false;
      return;
    }
    const { point, npc, seat, spot } = target(e);
    if (spot && onSelect) {
      onSelect(spot);
      return;
    }
    if (npc && onSelect) {
      onSelect(npc.person.id);
      return;
    }
    if (!me) return;
    if (seat && onSeat) {
      const index = seats.indexOf(seat);
      // 내 의자면 바로 알린다 (일어나기). 아니면 의자 앞까지 걸어간 뒤 앉기를 요청한다
      if (seat === me.seat || seat === me.want) {
        onSeat(index);
        return;
      }
      go(me, seat.from, null);
      pendingSeat = index;
      if (!me.hop && me.path.length === 0) arrive(me);
      return;
    }
    if (seat && seat === me.seat) return;
    if (seat && !taken(seat, me)) {
      go(me, seat.from, seat);
      return;
    }
    if (!point) return;
    const to = nearestFree(point[0], point[1]);
    if (!inBounds(to[0], to[1])) return;
    pendingSeat = null;
    mark = { at: to, t: time };
    go(me, to, null);
  };
  const onMove = (e: PointerEvent) => {
    if (scene3d && down) {
      if (!dragged && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6) dragged = true;
      if (dragged) {
        scene3d.rotate(e.clientX - down.x);
        down = { x: e.clientX, y: e.clientY };
        return;
      }
    }
    hover = e.pointerType === "mouse" && onSelect ? target(e).npc : null;
  };
  const onLeave = () => {
    hover = null;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!me || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    keys.add(e.key);
    if (me?.seat && !me.hop) leave(me);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key);
  };
  const onBlur = () => keys.clear();

  const observer = new ResizeObserver(() => {
    const size = viewSize();
    if (size.w !== view.w || Math.abs(size.h - view.h) > 2) resize();
  });
  if (canvas.parentElement) observer.observe(canvas.parentElement);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("blur", onBlur);

  let last = performance.now();
  // ---- 다른 접속자 (방을 다시 만들지 않고 추가·이동·제거)
  let stopped = false;
  const visitors = new Map<string, Actor>();
  let wantedIds = new Set<string>();
  function removeVisitor(id: string) {
    const a = visitors.get(id);
    if (!a) return;
    visitors.delete(id);
    const index = actors.indexOf(a);
    if (index >= 0) actors.splice(index, 1);
    if (hover === a) hover = null;
  }
  /** 사무실(회의실 밖)에서는 서버가 의자를 알려 주지 않는다: 의자 자리에 멈춘 접속자는 그 의자에 앉은 것으로 본다 */
  function seatOf(v: OfficeVisitor): number | null {
    if (v.seat != null) return v.seat;
    const index = seats.findIndex((s) => Math.hypot(s.at[0] - v.x, s.at[1] - v.y) < 3);
    return index >= 0 ? index : null;
  }
  async function updateVisitor(v: OfficeVisitor) {
    const id = v.person.id;
    const seatIndex = seatOf(v);
    const look = await lookFor(v.person.sprite);
    if (stopped || !wantedIds.has(id)) return;
    const [tx, ty] = nearestFree(v.x, v.y);
    const a = visitors.get(id);
    if (!a) {
      const actor: Actor = {
        person: v.person, look, x: tx, y: ty, dir: "f", flip: 1, path: [], phase: 0, moving: false, idle: 0,
        seat: null, want: null, hop: null, next: null, wait: 0, seed: Math.random() * 10,
      };
      visitors.set(id, actor);
      actors.push(actor);
      const firstSeat = seatIndex != null ? seats[seatIndex] : undefined;
      if (firstSeat) go(actor, firstSeat.from, firstSeat);
      return;
    }
    a.person = v.person;
    a.look = look;
    // 회의실 의자: 서버가 앉았다고 하면 그 의자로 가서 앉고, 일어났다고 하면 일어난다
    const seat = seatIndex != null ? seats[seatIndex] : undefined;
    if (seat) {
      if (a.seat !== seat && a.want !== seat) go(a, seat.from, seat);
      return;
    }
    if (a.seat || a.want) {
      a.want = null;
      leave(a);
      return;
    }
    // 아주 멀리 떨어져 있으면(다시 연결 직후 등) 걸어가지 않고 바로 옮긴다
    if (Math.hypot(a.x - tx, a.y - ty) > VISITOR_JUMP_DISTANCE) {
      a.x = tx;
      a.y = ty;
      a.path = [];
      return;
    }
    const last = a.path[a.path.length - 1] ?? [a.x, a.y];
    if (Math.hypot(last[0] - tx, last[1] - ty) > 6) a.path = findRoute([a.x, a.y], [tx, ty]);
  }

  let frame = requestAnimationFrame(function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    frameDt = dt;
    others.forEach(wander);
    actors.forEach((a) => step(a, dt));
    moveCamera(dt);
    render();
    frame = requestAnimationFrame(loop);
  });

  const stop = () => {
    stopped = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    canvas.removeEventListener("click", onClick);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("blur", onBlur);
    scene3d?.dispose();
  };
  return {
    stop,
    setOverview: (on) => {
      overview = on;
      settled = false;
    },
    setPlayer: async (person) => {
      if (!me) return;
      const look = JSON.stringify(person.sprite) === JSON.stringify(me.person.sprite) ? me.look : await loadLook(person.sprite, base);
      me.person = person;
      me.look = look;
    },
    getPlayerPosition: () => (me ? [Math.min(ROOM_WIDTH, Math.max(0, me.x)), Math.min(ROOM_HEIGHT, Math.max(0, me.y))] : null),
    setPlayerBounds: (boxes) => {
      bounds = boxes;
    },
    setPlaques: (names) => {
      scene3d?.setPlaques(names);
    },
    placePlayer: (x, y) => {
      if (!me) return;
      pendingSeat = null;
      const [tx, ty] = nearestFree(x, y);
      me.seat = null;
      me.want = null;
      me.hop = null;
      me.next = null;
      me.path = [];
      me.x = tx;
      me.y = ty;
      settled = false;
    },
    sitPlayer: (seatIndex) => {
      const seat = seats[seatIndex];
      if (!me || !seat || me.seat === seat) return;
      pendingSeat = null;
      go(me, seat.from, seat);
    },
    standPlayer: () => {
      if (!me) return;
      me.want = null;
      me.next = null;
      leave(me);
    },
    getPlayerSeat: () => {
      if (!me) return null;
      const seat = me.seat ?? me.want;
      return seat ? seats.indexOf(seat) : null;
    },
    setVisitors: async (list) => {
      wantedIds = new Set(list.map((v) => v.person.id));
      for (const id of [...visitors.keys()]) if (!wantedIds.has(id)) removeVisitor(id);
      // 그림을 못 불러온 사람은 이번에는 건너뛰고 다음 갱신 때 다시 시도한다
      await Promise.all(list.map((v) => updateVisitor(v).catch(() => undefined)));
    },
  };
}
