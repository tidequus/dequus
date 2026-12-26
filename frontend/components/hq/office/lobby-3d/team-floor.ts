/**
 * 3층 Team Headquarters의 건물 (3층 디자인 그림 기준): 뒤 가운데 오너 사무실과 엠블럼 벽, 네 모서리 개인 사무실(참나무 마루·아치 창),
 * 밝은 대리석 복도와 앞 입구, 가운데 유리 회의실(뒤 흡음 벽에 화면, 카펫), 아래는 막히고 위는 유리인 칸막이와 문틀·명패.
 * 벽 자리(plan.walls)와 방 자리는 office-floors.ts의 TEAM_* 값을 그대로 쓴다. 천장은 두지 않아 위에서 한눈에 내려다본다.
 */
import * as THREE from "three";

import { TEAM_CORRIDORS, TEAM_MEETING, TEAM_ROOMS, type Box, type TeamDoor } from "../office-floors";
import { SANS } from "./canvas-art";
import { mesh, put, rbox, std, type Kit } from "./kit";
import type { Materials, Palette } from "./materials";
import type { Props } from "./props";
import type { RoomBuild } from "./room";

/** 칸막이 벽: 아래 막힌 부분 높이, 유리 위 끝 높이, 바깥 벽 높이 (3D 길이) */
const SOLID = 110;
const WALL_TOP = 300;
const OUTER = 520;

interface TeamFloorOptions {
  paint: Kit["paint"];
  W: number;
  zEnd: number;
  zOf: (y: number) => number;
  palette: Palette;
  mats: Materials;
  props: Props;
  walls: Box[];
  /** 공식 TIDEQUUS 심볼 (오너 사무실 엠블럼 벽). 못 불러왔으면 null */
  symbol: HTMLImageElement | null;
}

export interface TeamFloorBuild extends RoomBuild {
  /** 방 명패 아래 줄(닉네임)을 바꾼다. 빈 글자면 "OFFICE" */
  setPlaque: (room: number, name: string) => void;
}

export function buildTeamFloor(scene: THREE.Scene, { paint, W, zEnd, zOf, palette, mats, props, walls, symbol }: TeamFloorOptions): TeamFloorBuild {
  const room = new THREE.Group();
  scene.add(room);
  const backZ = -12;
  const left = 40;
  const right = W - 40;
  const frontZ = zEnd + 260;

  // ---------------------------------------------------------------- 바닥: 바탕은 크림색 대리석, 개인 사무실은 참나무 마루, 회의실은 흡음 카펫
  const stone = paint(512, 512, (c) => {
    c.fillStyle = palette.floor;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = (i + j) % 2 ? palette.floorAlt : palette.floor;
        c.fillRect(i * 256 + 2, j * 256 + 2, 252, 252);
        // 옅은 회색 결 (대리석)
        c.strokeStyle = "rgba(150,150,170,0.12)";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(i * 256 + 10, j * 256 + 40 + ((i * 3 + j * 5) % 7) * 20);
        c.bezierCurveTo(i * 256 + 90, j * 256 + 120, i * 256 + 160, j * 256 + 60, i * 256 + 250, j * 256 + 180);
        c.stroke();
      }
    c.strokeStyle = palette.floorLine;
    c.lineWidth = 3;
    c.strokeRect(1, 1, 510, 510);
    c.beginPath();
    c.moveTo(256, 0);
    c.lineTo(256, 512);
    c.moveTo(0, 256);
    c.lineTo(512, 256);
    c.stroke();
  });
  stone.wrapS = THREE.RepeatWrapping;
  stone.wrapT = THREE.RepeatWrapping;
  const floorW = right - left + 200;
  const floorD = frontZ - backZ + 400;
  stone.repeat.set(floorW / 380, floorD / 380);
  const floorMesh = put(mesh(new THREE.PlaneGeometry(floorW, floorD), std("#ffffff", { map: stone, roughness: 0.3, envMapIntensity: 0.7 })), room, W / 2, 0, backZ + floorD / 2 - 200, false);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  floorMesh.renderOrder = -10;

  const overlay = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, y = 0.6) => {
    const m = put(mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat), room, (x0 + x1) / 2, y, (z0 + z1) / 2, false);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  };
  const planks = paint(1024, 1024, (c) => {
    const rows = 16;
    const h = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 173) % 400);
      while (x < 1024) {
        const len = 260 + ((r * 97 + Math.round(x)) % 5) * 40;
        const tone = 214 + ((r * 31 + Math.round(x / 7)) % 4) * 5;
        c.fillStyle = `rgb(${tone},${tone - 34},${tone - 76})`;
        c.fillRect(x, r * h, len, h);
        c.strokeStyle = "rgba(120,86,54,0.12)";
        c.lineWidth = 1;
        for (let i = 1; i < 5; i++) {
          c.beginPath();
          c.moveTo(x, r * h + (i * h) / 5 + Math.sin(x + i) * 2);
          c.bezierCurveTo(x + len * 0.3, r * h + (i * h) / 5 + 3, x + len * 0.7, r * h + (i * h) / 5 - 3, x + len, r * h + (i * h) / 5);
          c.stroke();
        }
        c.strokeStyle = "rgba(96,68,44,0.28)";
        c.lineWidth = 2;
        c.strokeRect(x, r * h, len, h);
        x += len;
      }
    }
  });
  planks.wrapS = THREE.RepeatWrapping;
  planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(1.2, 0.5);
  const plankMat = std("#ffffff", { map: planks, roughness: 0.46, envMapIntensity: 0.5 });
  const zClamp = (y: number) => Math.min(zOf(y), zEnd + 40);
  for (const r of TEAM_ROOMS) {
    if (r.place === "owner") continue;
    const [x0, y0, x1, y1] = r.box;
    overlay(Math.max(x0, left), Math.min(x1, right), zOf(y0) + (y0 <= 446 ? backZ : 0), y1 >= 1170 ? zEnd + 40 : zClamp(y1), plankMat);
  }
  // 회의실: 짧은 털의 더스티 블루 카펫과 옅은 테두리
  const [mx0, my0, mx1, my1] = TEAM_MEETING.box;
  const carpet = paint(256, 256, (c) => {
    c.fillStyle = "#aab6c8";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 150 + ((i * 37) % 40);
      c.fillStyle = `rgba(${v},${v + 10},${v + 26},0.35)`;
      c.fillRect((i * 53) % 256, (i * 97) % 256, 2, 2);
    }
  });
  carpet.wrapS = THREE.RepeatWrapping;
  carpet.wrapT = THREE.RepeatWrapping;
  carpet.repeat.set(4, 2);
  const mz0 = zOf(my0);
  const mz1 = zOf(my1);
  overlay(mx0 + 6, mx1 - 6, mz0 + 6, mz1 - 6, std("#ffffff", { map: carpet, roughness: 0.95 }), 0.7);
  overlay(mx0 + 40, mx1 - 40, mz0 + 40, mz1 - 40, new THREE.MeshStandardMaterial({ color: "#c7cfdc", roughness: 0.95, transparent: true, opacity: 0.35, depthWrite: false }), 0.8);
  // 복도 가장자리 금빛 줄눈 (복도 칸 테두리)
  const lineMat = new THREE.MeshBasicMaterial({ color: palette.gold, transparent: true, opacity: 0.45 });
  for (const [x0, y0, x1, y1] of TEAM_CORRIDORS) {
    const z0 = zOf(y0);
    const z1 = Math.min(zOf(y1), zEnd + 40);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]] as const) {
      overlay(Math.min(ax, bx) - 2, Math.max(ax, bx) + 2, Math.min(az, bz) - 2, Math.max(az, bz) + 2, lineMat, 0.65);
    }
  }

  // ---------------------------------------------------------------- 바깥 벽: 크림색 뒷벽(나무 징두리), 양옆 벽
  const wallMat = std(palette.wall, { roughness: 0.85, side: THREE.DoubleSide });
  const back = put(mesh(new THREE.PlaneGeometry(right - left, OUTER), wallMat), room, W / 2, OUTER / 2, backZ, false);
  back.receiveShadow = true;
  put(mesh(new THREE.BoxGeometry(right - left, 120, 8), props.mat.wood), room, W / 2, 60, backZ + 4);
  put(mesh(new THREE.BoxGeometry(right - left, 5, 10), mats.gold), room, W / 2, 122, backZ + 6, false);
  put(mesh(new THREE.BoxGeometry(right - left, 14, 12), mats.lacquer), room, W / 2, OUTER - 7, backZ + 6, false);
  for (const sx of [left, right]) {
    const side = put(mesh(new THREE.PlaneGeometry(frontZ - backZ, OUTER), wallMat), room, sx, OUTER / 2, (backZ + frontZ) / 2, false);
    side.rotation.y = sx === left ? Math.PI / 2 : -Math.PI / 2;
    side.receiveShadow = true;
    put(mesh(new THREE.BoxGeometry(8, 120, frontZ - backZ), props.mat.wood), room, sx + (sx === left ? 4 : -4), 60, (backZ + frontZ) / 2);
  }

  // 위 모서리 사무실 뒷벽: 아치 창(하늘)과 액자, 책상 뒤 나무 루버
  const windowTex = paint(256, 320, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, "#9fc3ef");
    g.addColorStop(1, "#e3effb");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 320);
    c.fillStyle = "rgba(255,255,255,0.8)";
    for (const [x, y, r] of [[70, 210, 34], [110, 196, 42], [160, 214, 30], [196, 120, 22], [222, 128, 18]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  });
  const archWindow = (x: number) => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-70, 0);
    shape.lineTo(-70, 150);
    shape.absarc(0, 150, 70, Math.PI, 0, true);
    shape.lineTo(70, 0);
    shape.lineTo(-70, 0);
    const pane = put(mesh(new THREE.ShapeGeometry(shape, 24), std("#ffffff", { map: windowTex, emissive: "#ffffff", emissiveMap: windowTex, emissiveIntensity: 0.35, roughness: 0.15 })), g, 0, 0, 1, false);
    const uv = pane.geometry.getAttribute("uv");
    const pos = pane.geometry.getAttribute("position");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 70) / 140, pos.getY(i) / 220);
    put(mesh(new THREE.BoxGeometry(150, 10, 12), mats.lacquer), g, 0, -4, 6);
    put(mesh(new THREE.BoxGeometry(4, 210, 4), mats.lacquer), g, 0, 108, 3, false);
    put(mesh(new THREE.BoxGeometry(140, 4, 4), mats.lacquer), g, 0, 120, 3, false);
    put(g, room, x, 200, backZ + 4, false);
  };
  for (const r of TEAM_ROOMS.filter((t) => t.place.endsWith("back"))) {
    const right = r.place.startsWith("right");
    const mx = (x: number) => (right ? W - x : x);
    archWindow(mx(560));
    put(props.artFrame(120, 80, r.room * 7 + 3), room, mx(860), 330, backZ + 8, false);
  }

  // 오너 사무실 뒷벽: 아치형 더스티 블루 엠블럼 벽 (공식 심볼 + 금빛 TIDEQUUS), 양옆 나무 루버
  const emblem = paint(640, 400, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 400);
    g.addColorStop(0, "#7d8fc0");
    g.addColorStop(1, "#5f72a6");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 400);
    c.lineTo(0, 140);
    c.arc(320, 140, 320, Math.PI, 0);
    c.lineTo(640, 400);
    c.fill();
    c.strokeStyle = palette.gold;
    c.lineWidth = 10;
    c.stroke();
    if (symbol) c.drawImage(symbol, 230, 40, 180, 180);
    c.fillStyle = "#f3e2b8";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 72px ${SANS}`;
    c.fillText("TIDEQUUS", 320, 300);
  });
  const emblemWall = put(mesh(new THREE.PlaneGeometry(520, 325), new THREE.MeshStandardMaterial({ map: emblem, transparent: true, roughness: 0.5 })), room, W / 2, 300, backZ + 6, false);
  emblemWall.renderOrder = 1;
  for (const sx of [-1, 1]) {
    const louver = new THREE.Group();
    for (let i = 0; i < 7; i++) put(mesh(new THREE.BoxGeometry(14, 330, 10), props.mat.wood), louver, -78 + i * 26, 165, 0);
    put(louver, room, W / 2 + sx * 360, 0, backZ + 8, false);
  }

  // ---------------------------------------------------------------- 칸막이 벽: 아래는 크림색 판과 나무 갓돌, 위는 유리, 맨 위 나무 띠
  const panel = std(palette.wallUpper, { roughness: 0.7 });
  const acoustic = std("#9aa7bb", { roughness: 1 });
  const frameMat = props.mat.wood;
  // 회의실 뒤 벽은 끝까지 막힌 흡음 벽, 회의실 양옆·앞 벽은 바닥까지 유리
  const meetingBack = (b: Box) => Math.abs((b[1] + b[3]) / 2 - my0) < 6 && b[0] >= mx0 - 4 && b[2] <= mx1 + 4;
  const meetingGlass = (b: Box) =>
    (Math.abs((b[0] + b[2]) / 2 - mx0) < 6 || Math.abs((b[0] + b[2]) / 2 - mx1) < 6 || Math.abs((b[1] + b[3]) / 2 - my1) < 6) &&
    b[0] >= mx0 - 4 && b[2] <= mx1 + 4 && b[1] >= my0 - 4 && b[3] <= my1 + 4;
  for (const b of walls) {
    const [x0, y0, x1, y1] = b;
    const vertical = x1 - x0 < y1 - y0;
    const z0 = zOf(y0);
    const z1 = zOf(y1);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const len = vertical ? z1 - z0 : x1 - x0;
    const thick = 12;
    const sized = (h: number, t: number) => (vertical ? new THREE.BoxGeometry(t, h, len) : new THREE.BoxGeometry(len, h, t));
    if (meetingBack(b)) {
      // 회의실 뒤: 가운데는 끝까지 막힌 흡음 미디어 벽(화면을 건다), 양옆은 아래 판 + 위 유리 (뒤 오너 사무실이 보이게)
      const media = 440;
      put(mesh(new THREE.BoxGeometry(media, WALL_TOP, thick + 4), panel), room, cx, WALL_TOP / 2, cz);
      for (const t of [-1, 1]) put(mesh(rbox(70, 230, 10, 4), acoustic), room, cx + t * (media / 2 - 45), 150, cz + 10);
      put(mesh(new THREE.BoxGeometry(media + 8, 8, thick + 8), frameMat), room, cx, WALL_TOP + 4, cz, false);
      const wing = (len - media) / 2;
      for (const t of [-1, 1]) {
        const wx = cx + t * (media / 2 + wing / 2);
        put(mesh(new THREE.BoxGeometry(wing, SOLID, thick), acoustic), room, wx, SOLID / 2, cz);
        put(mesh(new THREE.BoxGeometry(wing, 8, thick + 8), frameMat), room, wx, SOLID + 4, cz);
        put(mesh(new THREE.BoxGeometry(wing, WALL_TOP - SOLID - 8, 3), mats.glass), room, wx, (SOLID + 8 + WALL_TOP) / 2, cz, false);
        put(mesh(new THREE.BoxGeometry(wing, 10, thick), frameMat), room, wx, WALL_TOP, cz, false);
      }
      continue;
    }
    if (meetingGlass(b)) {
      // 회의실 양옆·앞: 낮은 걸레받이 위로 바닥까지 유리, 얇은 금빛 기둥
      put(mesh(sized(14, thick), frameMat), room, cx, 7, cz);
      put(mesh(sized(WALL_TOP - 20, 3), mats.glass), room, cx, (14 + WALL_TOP) / 2, cz, false);
      put(mesh(sized(10, thick), frameMat), room, cx, WALL_TOP, cz, false);
      const posts = Math.floor(len / 200);
      for (let i = 1; i <= posts; i++) {
        const t = -len / 2 + (i * len) / (posts + 1);
        put(mesh(new THREE.BoxGeometry(4, WALL_TOP - 14, 4), mats.gold), room, vertical ? cx : cx + t, (14 + WALL_TOP) / 2, vertical ? cz + t : cz, false);
      }
      continue;
    }
    put(mesh(sized(SOLID, thick), panel), room, cx, SOLID / 2, cz);
    put(mesh(sized(8, thick + 8), frameMat), room, cx, SOLID + 4, cz);
    put(mesh(sized(WALL_TOP - SOLID - 8, 3), mats.glass), room, cx, (SOLID + 8 + WALL_TOP) / 2, cz, false);
    put(mesh(sized(10, thick), frameMat), room, cx, WALL_TOP, cz, false);
    // 유리 칸 나눔 기둥 (얇은 금빛)
    const posts = Math.floor(len / 260);
    for (let i = 1; i <= posts; i++) {
      const t = -len / 2 + (i * len) / (posts + 1);
      put(mesh(new THREE.BoxGeometry(4, WALL_TOP - SOLID - 8, 4), mats.gold), room, vertical ? cx : cx + t, (SOLID + 8 + WALL_TOP) / 2, vertical ? cz + t : cz, false);
    }
  }

  // ---------------------------------------------------------------- 문틀과 명패 (복도 쪽에서 보이게 문 위 띠에 붙인다)
  const plate = (label: string, sub: string) =>
    paint(256, 96, (c) => {
      c.fillStyle = "#fbf7ee";
      c.beginPath();
      c.roundRect(2, 2, 252, 92, 16);
      c.fill();
      c.strokeStyle = palette.gold;
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = "#4a5a78";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 44px ${SANS}`;
      c.fillText(label, 128, 40);
      c.font = `600 20px ${SANS}`;
      c.fillStyle = "#8a7a5c";
      c.fillText(sub.length > 12 ? `${sub.slice(0, 11)}…` : sub, 128, 76);
    });
  /** 문틀 하나. facing: 명패가 바라보는 쪽 (가로 벽은 +z, 세로 벽은 복도 쪽 ±x) */
  const door = ({ at: [x, y], half, vertical }: TeamDoor, label: string, sub: string, facing: number) => {
    const z = zOf(y);
    const g = new THREE.Group();
    for (const sx of [-1, 1]) put(mesh(rbox(16, WALL_TOP, 20, 3), frameMat), g, sx * half * (vertical ? 2.4 : 1), WALL_TOP / 2, 0);
    put(mesh(rbox(half * 2 * (vertical ? 2.4 : 1) + 16, 22, 20, 3), frameMat), g, 0, WALL_TOP - 11, 0);
    const material = std("#ffffff", { map: plate(label, sub), roughness: 0.6 });
    const sign = put(mesh(new THREE.PlaneGeometry(110, 41), material), g, 0, WALL_TOP + 26, 4, false);
    sign.rotation.x = vertical ? 0 : -0.25;
    if (vertical) g.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    put(g, room, x, 0, z, false);
    return material;
  };
  const plaques = new Map<number, THREE.MeshStandardMaterial>();
  for (const r of TEAM_ROOMS) plaques.set(r.room, door(r.door, String(r.room).padStart(2, "0"), "OFFICE", r.place.startsWith("left") ? 1 : -1));
  door(TEAM_MEETING.door, "MEETING", "TEAM HQ", 1);
  // 회의실 왼쪽·오른쪽 문: 명패는 바깥 복도 쪽을 본다
  door(TEAM_MEETING.sides[0], "MEETING", "WEST", -1);
  door(TEAM_MEETING.sides[1], "MEETING", "EAST", 1);
  const setPlaque = (roomNumber: number, name: string) => {
    const material = plaques.get(roomNumber);
    if (!material) return;
    material.map?.dispose();
    material.map = plate(String(roomNumber).padStart(2, "0"), name || "OFFICE");
    material.needsUpdate = true;
  };

  // ---------------------------------------------------------------- 회의실: 뒤 흡음 벽 가운데 큰 화면, 오른쪽 유리벽 안쪽 화이트보드
  const screen = paint(512, 288, (c) => {
    const q = c.createLinearGradient(0, 0, 512, 288);
    q.addColorStop(0, "#3b4a6b");
    q.addColorStop(1, "#5c6f94");
    c.fillStyle = q;
    c.fillRect(0, 0, 512, 288);
    c.fillStyle = "#f3e6c8";
    c.font = `800 34px ${SANS}`;
    c.textAlign = "left";
    c.fillText("TIDEQUUS", 40, 70);
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.font = `600 22px ${SANS}`;
    c.fillText("Team Meeting", 40, 110);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = `rgba(255,255,255,${0.25 + i * 0.12})`;
      c.fillRect(40 + i * 60, 230 - i * 24, 40, 30 + i * 24);
    }
  });
  const tv = new THREE.Group();
  put(mesh(rbox(330, 186, 10, 4), std("#262a36", { roughness: 0.3 })), tv, 0, 0, 0);
  put(mesh(new THREE.PlaneGeometry(316, 174), std("#ffffff", { map: screen, emissive: "#ffffff", emissiveMap: screen, emissiveIntensity: 0.55, roughness: 0.2 })), tv, 0, 0, 5.5, false);
  put(tv, room, (mx0 + mx1) / 2, 180, mz0 + 18, false);
  const board = new THREE.Group();
  put(mesh(rbox(8, 140, 250, 4), mats.lacquer), board, 0, 0, 0);
  const notes = paint(256, 144, (c) => {
    c.fillStyle = "#fdfdfb";
    c.fillRect(0, 0, 256, 144);
    c.strokeStyle = "#5b6f9a";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(24, 40);
    c.lineTo(120, 40);
    c.moveTo(24, 66);
    c.lineTo(170, 66);
    c.moveTo(24, 92);
    c.lineTo(140, 92);
    c.stroke();
    for (const [x, y, col] of [[190, 30, "#f6dfa0"], [216, 60, "#cfe3d4"], [186, 92, "#ddd3f0"]] as const) {
      c.fillStyle = col;
      c.fillRect(x, y, 26, 26);
    }
  });
  const face = put(mesh(new THREE.PlaneGeometry(236, 128), std("#ffffff", { map: notes, roughness: 0.4 })), board, -4.5, 0, 0, false);
  face.rotation.y = -Math.PI / 2;
  put(mesh(new THREE.BoxGeometry(14, 4, 200), frameMat), board, -8, -72, 0, false);
  put(board, room, mx1 - 16, 170, (mz0 + mz1) / 2 + 30, false);

  // 회의실 유리 위 금빛 상표 띠
  const brand = paint(512, 64, (c) => {
    c.clearRect(0, 0, 512, 64);
    c.fillStyle = palette.gold;
    c.font = `700 34px ${SANS}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("T I D E Q U U S", 256, 34);
  });
  put(mesh(new THREE.PlaneGeometry(300, 37), new THREE.MeshBasicMaterial({ map: brand, transparent: true })), room, (mx0 + mx1) / 2 - 250, WALL_TOP - 50, mz1 + 4, false);

  // ---------------------------------------------------------------- 앞 가장자리: 낮은 난간 벽과 가운데 입구 (그림 아래쪽 입구)
  const edgeZ = zEnd + 70;
  const [cx0, , cx1] = TEAM_CORRIDORS[3];
  const gate = (cx1 - cx0) / 2 - 120;
  for (const [a, b] of [[left, W / 2 - gate], [W / 2 + gate, right]] as const) {
    put(mesh(new THREE.BoxGeometry(b - a, 70, 26), panel), room, (a + b) / 2, 35, edgeZ);
    put(mesh(new THREE.BoxGeometry(b - a + 6, 8, 32), frameMat), room, (a + b) / 2, 74, edgeZ);
    put(mesh(new THREE.BoxGeometry(b - a, 3, 34), mats.gold), room, (a + b) / 2, 79, edgeZ, false);
  }
  // 난간 밖은 건물 바깥 (배경색 테라스 판)
  overlay(left - 200, right + 200, edgeZ + 14, frontZ + 400, new THREE.MeshBasicMaterial({ color: palette.background }), 1);
  for (const sx of [-1, 1]) {
    put(mesh(rbox(46, 150, 46, 6), panel), room, W / 2 + sx * gate, 75, edgeZ);
    put(mesh(new THREE.BoxGeometry(52, 6, 52), mats.gold), room, W / 2 + sx * gate, 153, edgeZ, false);
  }

  return {
    setPlaque,
    room,
    // 3층에는 아트리움·돔이 없다. 벽 화면(panels)을 쓰지 않으므로 기본값만 넘긴다
    atrium: { cx: W / 2, cz: zEnd / 2, a: W / 2, b: zEnd / 2 },
    floor: { x: W / 2, z: backZ + floorD / 2 - 200, w: floorW, d: floorD },
    dome: { x: W / 2, y: OUTER, z: zEnd / 2 },
  };
}
