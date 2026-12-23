/** 층별 사무실 화면 엔진: 걷기, 앉기, 가구 앞뒤 가림. 외부 라이브러리 없음. */
import { ROOM_HEIGHT, ROOM_WIDTH, type Box, type FloorPlan, type Pt, type Seat } from "./office-floors";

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
}

/** 같은 층 다른 접속자: 받은 위치까지 걸어가고, 스스로 돌아다니지 않는다 */
export interface OfficeVisitor {
  person: OfficePerson;
  x: number;
  y: number;
}

export interface OfficeOptions {
  plan: FloorPlan;
  /** 그림 폴더 주소. 예: "/hq/v1/office" */
  assetBase: string;
  /** 내 캐릭터. 로그인하지 않은 방문자는 null */
  player: OfficePerson | null;
  /** 스스로 돌아다니는 캐릭터. 3명 이하 권장 */
  npcs: OfficePerson[];
  onSelect?: (npcId: string) => void;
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
  const { plan, assetBase: base, player, npcs, onSelect } = options;
  const { isFree, nearestFree, findRoute } = createNavigator(plan);
  const { furniture: placed, seats } = plan;
  const scaleAt = (y: number) => 0.4 + ((y - FLOOR_TOP) / (FLOOR_BOTTOM - FLOOR_TOP)) * 0.26;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
  const g = ctx;

  // 화면에 보이는 크기. 휴대폰은 세로로 넓게 보여준다.
  const view = { w: 1672, h: 941, x: 0, y: 0, zoom: 1 };
  let overview = false;
  let settled = false;
  function resize() {
    const narrow = (canvas.parentElement?.clientWidth ?? 1000) < 700;
    view.w = narrow ? 860 : 1672;
    view.h = narrow ? 1000 : 941;
    canvas.width = view.w;
    canvas.height = view.h;
    settled = false;
  }
  resize();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const people = player ? [player, ...npcs] : npcs;
  const names = [...new Set(placed.map(([name]) => name))];
  const [room, furniture, looks] = await Promise.all([
    loadImage(`${base}/room-${plan.floor}.webp`),
    Promise.all(names.map(async (name) => [name, await loadImage(`${base}/${name}.webp`)] as const)),
    Promise.all(people.map(async (p) => ({ person: p, look: await loadLook(p.sprite, base) }))),
  ]);
  const pieces = new Map(furniture);

  const actors: Actor[] = looks.map(({ person, look }, i) => {
    const spot = player ? i - 1 : i;
    const wanted = spot < 0 ? plan.start : (plan.npcStart[spot % plan.npcStart.length] ?? plan.start);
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
  const keys = new Set<string>();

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
    const seat = a.want;
    if (!seat) return;
    if (taken(seat, a)) {
      a.want = null;
      return;
    }
    a.dir = "f";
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
      const len = Math.hypot(kx, ky * 0.7);
      dx = (kx / len) * speed;
      dy = ((ky * 0.7) / len) * speed;
      if (!isFree(a.x + dx, a.y + dy)) {
        if (isFree(a.x + dx, a.y)) dy = 0;
        else if (isFree(a.x, a.y + dy)) dx = 0;
        else dx = dy = 0;
      }
    } else if (goal) {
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
    if (calm || a === hover || a.wait > 0 || a.path.length > 0 || a.hop) return;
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
  }

  function drawActor(a: Actor) {
    const { look } = a;
    const s = sizeOf(a);
    const swing = Math.sin(a.phase);
    const jump = a.hop ? Math.sin(a.hop.t * Math.PI) * 46 : 0;
    const bob = a.moving ? Math.abs(swing) * 7 * s : 0;
    if (!a.seat) shadow(a.x, a.y - 4, 118 * s * (1 - bob / 60), 30 * s, a.hop ? 0.22 : 0.42);
    const breath = calm || a.moving ? 1 : 1 + Math.sin(time * 2.4 + a.seed) * 0.009;
    const blink = !calm && (time + a.seed) % 3.7 < 0.13;
    const seat = a.hop ? null : a.seat;
    g.save();
    g.translate(a.x, a.y - bob - jump);
    g.scale(s, s * breath);
    if (seat?.typing && !calm) g.translate(0, Math.sin(time * 13) * 1.5);
    if (seat?.legs && look.sit) {
      g.translate(-look.split, -400);
      g.drawImage(look.sit, 0, 0);
      if (blink && look.rig) eyelids(look.rig);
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
    const bottom = a.y - 410 * sizeOf(a) - 3;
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

  function render() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#eeeafd";
    g.fillRect(0, 0, view.w, view.h);
    g.setTransform(view.zoom, 0, 0, view.zoom, -view.x * view.zoom, -view.y * view.zoom);
    g.drawImage(room, 0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    const layers: { z: number; draw: () => void }[] = [];
    for (const [name, x, y, k] of placed) {
      const im = pieces.get(name);
      if (!im) continue;
      shadow(x + 6, y - 8, im.width * k * 0.56, 34 * k + 8, 0.42);
      layers.push({ z: y, draw: () => g.drawImage(im, x - (im.width * k) / 2, y - im.height * k, im.width * k, im.height * k) });
    }
    for (const { text, x, y, color } of plan.labels) {
      g.font = '700 22px system-ui, "Malgun Gothic", sans-serif';
      const w = g.measureText(text).width + 34;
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

  const onClick = (e: MouseEvent) => {
    const p = pointAt(e);
    const npc = npcAt(p);
    if (npc && onSelect) {
      onSelect(npc.person.id);
      return;
    }
    if (!me) return;
    const seat = [...seats].reverse().find((s) => inBox(p[0], p[1], s.hit));
    if (seat && seat === me.seat) return;
    if (seat && !taken(seat, me)) {
      go(me, seat.from, seat);
      return;
    }
    const to = nearestFree(p[0], p[1]);
    mark = { at: to, t: time };
    go(me, to, null);
  };
  const onMove = (e: PointerEvent) => {
    hover = e.pointerType === "mouse" && onSelect ? npcAt(pointAt(e)) : null;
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
    const narrow = (canvas.parentElement?.clientWidth ?? 1000) < 700;
    if (narrow !== view.w < 1000) resize();
  });
  if (canvas.parentElement) observer.observe(canvas.parentElement);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("blur", onBlur);

  let last = performance.now();
  // ---- 다른 접속자 (방을 다시 만들지 않고 추가·이동·제거)
  let stopped = false;
  const visitors = new Map<string, Actor>();
  const lookCache = new Map<string, Promise<Look>>();
  let wantedIds = new Set<string>();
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
  function removeVisitor(id: string) {
    const a = visitors.get(id);
    if (!a) return;
    visitors.delete(id);
    const index = actors.indexOf(a);
    if (index >= 0) actors.splice(index, 1);
    if (hover === a) hover = null;
  }
  async function updateVisitor(v: OfficeVisitor) {
    const id = v.person.id;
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
      return;
    }
    a.person = v.person;
    a.look = look;
    const last = a.path[a.path.length - 1] ?? [a.x, a.y];
    if (Math.hypot(last[0] - tx, last[1] - ty) > 6) a.path = findRoute([a.x, a.y], [tx, ty]);
  }

  let frame = requestAnimationFrame(function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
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
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("keydown", onKeyDown);
    canvas.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("blur", onBlur);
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
    setVisitors: async (list) => {
      wantedIds = new Set(list.map((v) => v.person.id));
      for (const id of [...visitors.keys()]) if (!wantedIds.has(id)) removeVisitor(id);
      // 그림을 못 불러온 사람은 이번에는 건너뛰고 다음 갱신 때 다시 시도한다
      await Promise.all(list.map((v) => updateVisitor(v).catch(() => undefined)));
    },
  };
}
