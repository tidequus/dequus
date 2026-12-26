/**
 * 3D 층 화면의 건물: 타원형 아트리움(곡선 뒷벽·위층 벽), 곡선 발코니와 유리 난간, 유리 돔 천장, 기둥, 광택 바닥.
 * 1층(웰컴 라운지)과 2층(교육·커리어 센터)은 같은 건물 도구(architecture)로 짓고, 벽에 거는 것과 구역 연출만 다르다.
 * 걸어 다니는 범위·충돌은 엔진이 방 좌표로 정하고, 여기서는 그 사각형을 감싸는 건물을 그리기만 한다.
 */
import * as THREE from "three";

import {
  archFrameGeometry,
  archPanelGeometry,
  ceilingWithOpening,
  column,
  downlights,
  ellipseBand,
  ellipsePoint,
  ellipseTube,
  ellipseWall,
  glassDome,
  tAtX,
  wallMount,
  wallMountAtX,
  type Atrium,
} from "./architecture";
import { drawSky, SANS } from "./canvas-art";
import { bakeStatic } from "./bake";
import { dressFloor } from "./dressing";
import { mesh, put, rbox, std, type Kit } from "./kit";
import type { Materials, Palette } from "./materials";
import type { Props } from "./props";

/** 천장 높이와 발코니 높이 (3D 길이) */
const CEILING = 1260;
const BALCONY = 620;
/** 발코니 폭 */
const LEDGE = 230;

interface RoomOptions {
  paint: Kit["paint"];
  glowSprite: Kit["glowSprite"];
  /** 방 가로 길이와 바닥 맨 아래의 z (3D 길이) */
  W: number;
  zEnd: number;
  zOf: (y: number) => number;
  /** 1층(웰컴 라운지)이면 true: 벽에 거는 것과 구역 연출이 달라진다 */
  lobby: boolean;
  palette: Palette;
  mats: Materials;
  /** 바닥 아래에 반사판을 깔면 true: 바닥을 조금 비치게 해 반사가 보이게 한다 */
  reflective: boolean;
  /** 장식 가구·소품 도구 (둘레 연출에 쓴다) */
  props: Props;
  /** 5층 Executive & Data Security면 true: 2·4층 구역 꾸밈 대신 5층 전용 건물(executive-floor)이 벽을 채운다 */
  executive?: boolean;
}

export interface RoomBuild {
  room: THREE.Group;
  atrium: Atrium;
  /** 바닥판의 가운데·크기 (반사판을 같은 자리에 깐다) */
  floor: { x: number; z: number; w: number; d: number };
  /** 유리 돔 가운데 (홀로그램을 돔 안에 띄운다) */
  dome: { x: number; y: number; z: number };
}

/** 방 그룹을 만들어 장면에 넣고 돌려준다. 벽 화면과 장식도 이 그룹에 붙인다 */
export function buildRoom(scene: THREE.Scene, o: RoomOptions): RoomBuild {
  const { paint, glowSprite, W, zEnd, zOf, lobby, palette, mats, reflective, props, executive = false } = o;
  const sky = (w: number, h: number, castle: boolean, seed: number) => paint(w, h, (c) => drawSky(c, w, h, castle, seed));

  const room = new THREE.Group();
  scene.add(room);

  // 걸어 다니는 사각형(x 0~W, z 0~zEnd)이 들어가는 타원: (W/2/a)² + (zEnd/2/b)² ≤ 1
  const at: Atrium = { cx: W / 2, cz: zEnd / 2, a: 2250, b: 1300 };
  const front = zEnd + 2600;
  const sideL = at.cx - at.a;
  const sideR = at.cx + at.a;

  // ---------------------------------------------------------------- 바닥: 광택 있는 대리석 타일
  const floorTex = paint(1024, 1024, (c) => {
    // 2×2 대리석 판: 판마다 바탕색을 조금 달리하고, 회보라 결과 가는 금빛 결을 그린다 (고정된 값이라 매번 같다)
    const tones = [palette.floor, palette.floorAlt, palette.floorAlt, palette.floor];
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512;
      const oy = Math.floor(k / 2) * 512;
      c.save();
      c.beginPath();
      c.rect(ox, oy, 512, 512);
      c.clip();
      c.fillStyle = tones[k] ?? palette.floor;
      c.fillRect(ox, oy, 512, 512);
      const q = c.createRadialGradient(ox + 180 + k * 40, oy + 200, 20, ox + 256, oy + 256, 420);
      q.addColorStop(0, "rgba(255,255,255,0.55)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = q;
      c.fillRect(ox, oy, 512, 512);
      for (let i = 0; i < 9; i++) {
        const gold = i % 4 === 3;
        c.strokeStyle = gold ? "rgba(214,178,110,0.5)" : `rgba(${palette.vein},${0.1 + (i % 3) * 0.06})`;
        c.lineWidth = gold ? 1.4 : 1.2 + (i % 3) * 1.4;
        c.beginPath();
        let x = ox - 40;
        let y = oy + ((i * 131 + k * 53) % 512);
        c.moveTo(x, y);
        while (x < ox + 560) {
          x += 18;
          y += Math.sin((x + i * 37 + k * 91) * 0.021) * 9 + ((i % 5) - 2) * 2.2;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
    }
    c.strokeStyle = palette.floorLine;
    c.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * 512, 0);
      c.lineTo(i * 512, 1024);
      c.moveTo(0, i * 512);
      c.lineTo(1024, i * 512);
      c.stroke();
    }
  });
  const floorW = at.a * 2 + 600;
  const floorZ0 = at.cz - at.b - 300;
  const floorD = front - floorZ0;
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(floorW / 560, floorD / 560);
  const floorMat = std("#ffffff", {
    map: floorTex,
    roughness: 0.24,
    metalness: 0.04,
    envMapIntensity: 0.65,
    // 반사판이 있으면 바닥을 조금 비치게 한다. 다른 투명한 것(러그 등)보다 먼저 그린다
    transparent: reflective,
    opacity: reflective ? 0.88 : 1,
  });
  const floor = put(mesh(new THREE.PlaneGeometry(floorW, floorD), floorMat), room, at.cx, 0, floorZ0 + floorD / 2, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.renderOrder = -10;

  // 바닥 금빛 원 무늬: 아트리움 가운데를 감싸는 두 줄
  const inlay = new THREE.MeshBasicMaterial({ color: palette.gold, transparent: true, opacity: 0.75, depthWrite: false });
  for (const r of [1020, 1060]) {
    const ring = put(mesh(new THREE.RingGeometry(r, r + 7, 160), inlay), room, at.cx, 0.6, at.cz + 120, false);
    ring.rotation.x = -Math.PI / 2;
  }

  // ---------------------------------------------------------------- 벽: 곡선 뒷벽 두 층 + 양옆 곧은 벽
  ellipseWall(room, at, { y: 0, h: BALCONY, mat: mats.wall });
  ellipseWall(room, at, { y: BALCONY, h: CEILING - BALCONY, mat: mats.wallUpper });
  for (const sx of [sideL, sideR]) {
    const wall = put(mesh(new THREE.PlaneGeometry(front - at.cz, CEILING), mats.wall), room, sx, CEILING / 2, (at.cz + front) / 2, false);
    wall.rotation.y = sx < at.cx ? Math.PI / 2 : -Math.PI / 2;
    wall.receiveShadow = true;
    // 걸레받이와 간접 조명
    put(mesh(new THREE.BoxGeometry(16, 26, front - at.cz), mats.base), room, sx + (sx < at.cx ? 8 : -8), 13, (at.cz + front) / 2);
  }
  ellipseBand(room, at, { inset: 0, width: 16, y: 0, thick: 26, mat: mats.base });
  ellipseTube(room, at, { inset: 12, y: 32, radius: 3, mat: mats.goldGlow });
  // 의자 높이의 금빛 몰딩 (곡선 벽과 양옆 벽)
  ellipseTube(room, at, { inset: 3, y: 118, radius: 3.5, mat: mats.gold });
  for (const sx of [sideL, sideR]) put(mesh(new THREE.BoxGeometry(7, 7, front - at.cz), mats.gold), room, sx + (sx < at.cx ? 3 : -3), 118, (at.cz + front) / 2, false);

  // ---------------------------------------------------------------- 발코니: 곡선 바닥판, 유리 난간, 금빛 손잡이, 아래 조명
  ellipseBand(room, at, { inset: 0, width: LEDGE, y: BALCONY, thick: 40, mat: mats.lacquer });
  ellipseTube(room, at, { inset: LEDGE - 2, y: BALCONY - 4, radius: 5, mat: mats.goldGlow });
  ellipseWall(room, at, { y: BALCONY + 40, h: 92, mat: mats.glass, inset: LEDGE - 8 });
  ellipseTube(room, at, { inset: LEDGE - 8, y: BALCONY + 134, radius: 6, mat: mats.gold });
  ellipseTube(room, at, { inset: LEDGE - 8, y: BALCONY + 44, radius: 3, mat: mats.gold });
  for (const [sx, dir] of [[sideL, 1], [sideR, -1]] as const) {
    const len = front - at.cz;
    put(mesh(new THREE.BoxGeometry(LEDGE, 40, len), mats.lacquer), room, sx + (dir * LEDGE) / 2, BALCONY + 20, at.cz + len / 2);
    const glass = put(mesh(new THREE.PlaneGeometry(len, 92), mats.glass), room, sx + dir * (LEDGE - 8), BALCONY + 86, at.cz + len / 2, false);
    glass.rotation.y = Math.PI / 2;
    put(mesh(new THREE.BoxGeometry(10, 10, len), mats.gold), room, sx + dir * (LEDGE - 8), BALCONY + 134, at.cz + len / 2, false);
    put(mesh(new THREE.BoxGeometry(8, 8, len), mats.goldGlow), room, sx + dir * (LEDGE - 2), BALCONY - 4, at.cz + len / 2, false);
  }
  // 발코니 아래 작은 등
  const under: THREE.Vector3[] = [];
  for (let t = -Math.PI + 0.12; t < -0.1; t += 0.16) under.push(ellipsePoint(at, t, LEDGE / 2).setY(BALCONY - 1));
  for (let z = at.cz + 200; z < zEnd + 600; z += 320) under.push(new THREE.Vector3(sideL + LEDGE / 2, BALCONY - 1, z), new THREE.Vector3(sideR - LEDGE / 2, BALCONY - 1, z));
  downlights(room, under, { r: 12, mat: mats.lamp });

  // 발코니 위 화분
  const pot = std("#ffffff", { roughness: 0.4 });
  const leafA = std("#6ea366", { roughness: 0.7 });
  const leafB = std("#4c8a58", { roughness: 0.7 });
  const potGeo = new THREE.CylinderGeometry(34, 26, 56, 20);
  const leafGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let t = -Math.PI + 0.3; t < -0.2; t += 0.36) {
    const p = ellipsePoint(at, t, LEDGE / 2 - 20);
    const g = put(new THREE.Group(), room, p.x, BALCONY + 40, p.z, false);
    put(mesh(potGeo, pot), g, 0, 28, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t;
      const l = put(mesh(leafGeo, i % 2 ? leafA : leafB), g, Math.cos(a) * 18, 84, Math.sin(a) * 18);
      l.scale.set(14, 46, 5);
      l.rotation.set(Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5);
    }
  }

  // ---------------------------------------------------------------- 기둥: 발코니 안쪽 모서리를 받치고, 앞쪽 양옆에서 공간을 감싼다
  for (const x of [700, W - 700]) {
    const p = ellipsePoint(at, tAtX(at, x, LEDGE), LEDGE);
    column(room, p.x, p.z, { h: BALCONY, r: 30, body: mats.lacquer, trim: mats.gold, glow: mats.goldGlow });
  }
  for (const [x, z] of [[sideL + LEDGE, at.cz], [sideR - LEDGE, at.cz], [sideL + 150, zEnd + 420], [sideR - 150, zEnd + 420]] as const) {
    const full = z > at.cz;
    column(room, x, z, { h: full ? CEILING : BALCONY, r: full ? 52 : 30, body: mats.lacquer, trim: mats.gold, glow: mats.goldGlow });
  }

  // ---------------------------------------------------------------- 천장: 가운데 유리 돔, 둘레 천장판과 박힌 등
  const dome = { x: at.cx, z: 560, r: 960 };
  ceilingWithOpening(room, { x: dome.x, y: CEILING, z: dome.z, hole: dome.r, outer: 4600, mat: mats.ceiling });
  glassDome(room, { x: dome.x, y: CEILING, z: dome.z, r: dome.r, rise: 380, sky: sky(1024, 512, false, lobby ? 23 : 41), rib: mats.lacquer, rim: mats.lacquer, glow: mats.goldGlow });
  const lamps: THREE.Vector3[] = [];
  for (const [r, n] of [[1120, 22], [1420, 28], [1760, 34]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = new THREE.Vector3(dome.x + Math.cos(a) * r, CEILING - 1, dome.z + Math.sin(a) * r * 0.92);
      // 벽 너머(타원 밖)에 있는 등은 뺀다
      const inside = ((p.x - at.cx) / at.a) ** 2 + (Math.min(0, p.z - at.cz) / at.b) ** 2 < 0.97 && p.x > sideL + 40 && p.x < sideR - 40;
      if (inside) lamps.push(p);
    }
  }
  downlights(room, lamps, { r: 15, mat: mats.lamp });

  // ---------------------------------------------------------------- 위층 벽: 아치 창 (하늘 그림)
  const windowFrame = archFrameGeometry(250, 330, 18, 14);
  const windowPane = archPanelGeometry(250, 330);
  for (const t of [-2.75, -2.35, -1.95, -1.19, -0.79, -0.39]) {
    const m = wallMount(room, at, t, 2);
    const winSky = sky(256, 340, false, Math.round(-t * 100));
    put(mesh(windowPane, std("#ffffff", { map: winSky, emissive: "#ffffff", emissiveMap: winSky, emissiveIntensity: 0.65 })), m, 0, BALCONY + 170, 2, false);
    put(mesh(windowFrame, mats.lacquer), m, 0, BALCONY + 170, 0, false);
  }

  // 발코니 끝에 매단 배너 두 장
  const banner = paint(180, 320, (c) => {
    c.fillStyle = lobby ? "#6f86e8" : "#5d78e6";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(180, 0);
    c.lineTo(180, 270);
    c.lineTo(90, 320);
    c.lineTo(0, 270);
    c.closePath();
    c.fill();
    c.strokeStyle = "#ffd98f";
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(70, 150, 26, 0, Math.PI * 2);
    c.arc(104, 138, 32, 0, Math.PI * 2);
    c.arc(128, 156, 22, 0, Math.PI * 2);
    c.fill();
    c.fillRect(70, 150, 60, 28);
  });
  const bannerMat = new THREE.MeshStandardMaterial({ map: banner, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  // 5층은 집무실 양옆에 남색 배너를 따로 건다 (executive-floor)
  for (const bx of executive ? [] : [1180, W - 1180]) {
    const m = wallMountAtX(room, at, bx, LEDGE + 6);
    put(mesh(new THREE.PlaneGeometry(150, 266), bannerMat), m, 0, BALCONY - 160, 0, false);
    put(mesh(new THREE.CylinderGeometry(4, 4, 180, 8), mats.gold), m, 0, BALCONY - 24, 0).rotation.z = Math.PI / 2;
  }

  // 양옆 빈 바닥(걸어 다니는 곳 밖)의 큰 화분, 앞쪽 양옆 모서리(전체 보기에서 화면 아래 모서리를 채운다)의 더 큰 화분
  const planterGeo = new THREE.CylinderGeometry(70, 54, 110, 24);
  for (const [x, z, s] of [
    [-330, 260, 1], [-430, 760, 1], [W + 330, 260, 1], [W + 430, 760, 1], [-300, zEnd - 60, 1], [W + 300, zEnd - 60, 1],
    [sideL + 260, zEnd + 700, 1.6], [sideR - 260, zEnd + 700, 1.6], [sideL + 120, zEnd + 1250, 2], [sideR - 120, zEnd + 1250, 2],
  ] as const) {
    const g = put(new THREE.Group(), room, x, 0, z, false);
    g.scale.setScalar(s);
    put(mesh(planterGeo, pot), g, 0, 55, 0);
    put(mesh(new THREE.TorusGeometry(70, 4, 6, 32), mats.gold), g, 0, 110, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + x;
      const l = put(mesh(leafGeo, i % 2 ? leafA : leafB), g, Math.cos(a) * 26, 176, Math.sin(a) * 26);
      l.scale.set(26, 92, 9);
      l.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
    }
  }

  // ---------------------------------------------------------------- 층별 벽면 구성
  /** 벽에 붙은 화면: 흰 둥근 틀 + 금빛 테두리 + 빛나는 그림 */
  function screen(x: number, y: number, w: number, h: number, tex: THREE.Texture) {
    const m = wallMountAtX(room, at, x, 4);
    put(mesh(rbox(w + 46, h + 46, 24, 20), mats.lacquer), m, 0, y, 8);
    put(mesh(rbox(w + 62, h + 62, 10, 28), mats.gold), m, 0, y, 1, false);
    put(mesh(new THREE.PlaneGeometry(w, h), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.3 })), m, 0, y, 21, false);
  }

  /** 구름 간판 그림 (아치 문 위) */
  const cloudSign = paint(256, 160, (c) => {
    c.strokeStyle = "#ffffff";
    c.lineWidth = 14;
    c.shadowColor = "#bfe0ff";
    c.shadowBlur = 18;
    c.beginPath();
    c.arc(90, 95, 34, Math.PI * 0.6, Math.PI * 1.55);
    c.arc(130, 70, 42, Math.PI * 1.1, Math.PI * 1.95);
    c.arc(172, 98, 32, Math.PI * 1.45, Math.PI * 0.45);
    c.closePath();
    c.stroke();
  });

  if (lobby) buildLobbyWalls();
  else if (!executive) buildAcademyZones();

  function buildLobbyWalls() {
    // 가운데 뒤: 안내 데스크 뒤 대리석 벽 (놋쇠 글자 TIDEQUUS, 위에서 비추는 빛을 받는다)
    featureWall(1672, 400, 820, 360);
    // 왼쪽 곡선 벽: 큰 하늘 화면과 책장 두 개
    screen(330, 340, 520, 300, sky(768, 444, false, 5));
    for (const x of [820, 1130]) put(props.bookcase(290, 430, x), wallMountAtX(room, at, x, 30), 0, 0, 0);
    // 오른쪽 곡선 벽: 구름 간판이 달린 유리 아치 문, 날씨 안내판
    archDoor(2620, 420, 420);
    weatherKiosk(3010);
    // 양옆 곧은 벽: 작은 아치 문
    for (const [sx, dir] of [[sideL, 1], [sideR, -1]] as const) {
      const g = put(new THREE.Group(), room, sx + dir * 4, 0, zEnd - 200, false);
      g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      archDoorShape(g, 300, 380);
    }
  }

  /** 호텔 로비의 안내 데스크 뒤 벽: 흰 래커 틀, 놋쇠 테, 결이 있는 대리석 판과 놋쇠 글자 */
  function featureWall(x: number, y: number, w: number, h: number) {
    const tex = paint(1024, 450, (c) => {
      const q = c.createLinearGradient(0, 0, 1024, 450);
      q.addColorStop(0, "#f6f1ec");
      q.addColorStop(1, "#ece4dc");
      c.fillStyle = q;
      c.fillRect(0, 0, 1024, 450);
      // 판 두 장을 맞댄 북매치 결 (고정 값이라 매번 같다)
      for (let i = 0; i < 18; i++) {
        c.strokeStyle = `rgba(128,120,126,${0.07 + (i % 4) * 0.035})`;
        c.lineWidth = 1 + (i % 3);
        for (const side of [-1, 1]) {
          c.beginPath();
          let px = 512 + side * (20 + i * 27);
          for (let py = 0; py <= 450; py += 18) {
            px += side * (Math.sin(i * 1.3 + py * 0.02) * 9 + 3);
            if (py === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();
        }
      }
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.fillRect(510, 0, 4, 450);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#b8935a";
      c.font = '600 92px system-ui, "Segoe UI", sans-serif';
      c.letterSpacing = "18px";
      c.fillText("TIDEQUUS", 521, 205);
      c.fillStyle = "#8f7d72";
      c.font = '500 26px system-ui, "Segoe UI", sans-serif';
      c.letterSpacing = "10px";
      c.fillText("WELCOME LOUNGE", 517, 290);
      c.fillStyle = "#c8a66b";
      c.fillRect(452, 252, 120, 2);
    });
    const m = wallMountAtX(room, at, x, 4);
    put(mesh(rbox(w + 46, h + 46, 24, 20), mats.lacquer), m, 0, y, 8);
    put(mesh(rbox(w + 62, h + 62, 10, 28), mats.gold), m, 0, y, 1, false);
    put(mesh(new THREE.PlaneGeometry(w, h), std("#ffffff", { map: tex, roughness: 0.22, metalness: 0.02 })), m, 0, y, 21, false);
  }

  function archDoor(x: number, w: number, h: number) {
    const m = wallMountAtX(room, at, x, 6);
    archDoorShape(m, w, h);
  }

  /** 아치 출입구: 금빛 아치 틀, 유리, 안쪽 불빛, 위쪽 구름 간판 (g의 원점이 문 아래 가운데) */
  function archDoorShape(g: THREE.Group, w: number, h: number) {
    const inside = paint(256, 256, (c) => {
      const q = c.createLinearGradient(0, 0, 0, 256);
      q.addColorStop(0, "#fff2df");
      q.addColorStop(1, "#f6d9ea");
      c.fillStyle = q;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = "rgba(255,255,255,0.6)";
      for (let i = 0; i < 4; i++) c.fillRect(30 + i * 56, 40, 30, 200);
    });
    put(mesh(archPanelGeometry(w, h + w / 2), std("#ffffff", { map: inside, emissive: "#ffe9d6", emissiveMap: inside, emissiveIntensity: 0.45 })), g, 0, 0, 2, false);
    put(mesh(archPanelGeometry(w - 20, h + w / 2 - 14), mats.glass), g, 0, 0, 10, false);
    put(mesh(archFrameGeometry(w, h + w / 2, 26, 22), std("#fff8ec", { emissive: "#ffd9a0", emissiveIntensity: 0.25, roughness: 0.35 })), g, 0, 0, 2);
    put(mesh(new THREE.BoxGeometry(8, h + w / 2 - 30, 10), mats.gold), g, 0, (h + w / 2) / 2, 12);
    const sign = put(mesh(new THREE.PlaneGeometry(150, 94), new THREE.MeshBasicMaterial({ map: cloudSign, transparent: true, toneMapped: false })), g, 0, h + w / 2 + 80, 6, false);
    sign.renderOrder = 1;
  }

  function weatherKiosk(x: number) {
    const tex = paint(128, 256, (c) => {
      const q = c.createLinearGradient(0, 0, 0, 256);
      q.addColorStop(0, "#bcd6ff");
      q.addColorStop(1, "#e9f1ff");
      c.fillStyle = q;
      c.fillRect(0, 0, 128, 256);
      c.fillStyle = "#ffd25e";
      c.beginPath();
      c.arc(64, 80, 26, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(52, 104, 18, 0, Math.PI * 2);
      c.arc(76, 100, 22, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#5b6fd8";
      c.font = "700 28px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("23°", 64, 170);
      c.fillStyle = "#8fa3f0";
      c.fillRect(24, 196, 34, 34);
      c.fillRect(70, 196, 34, 34);
    });
    const m = wallMountAtX(room, at, x, 40);
    put(mesh(rbox(130, 340, 44, 20), mats.lacquer), m, 0, 170, 0);
    put(mesh(rbox(142, 352, 10, 22), mats.coolGlow), m, 0, 170, -22, false);
    put(mesh(new THREE.PlaneGeometry(104, 212), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.55 })), m, 0, 200, 23, false);
  }

  function buildAcademyZones() {
    // 구역 아치 틀: 왼쪽 Learning Center, 가운데 Showcase, 오른쪽 Career Center (벽 화면은 panels가 건다)
    const frames: [number, number, number, THREE.Material][] = [
      [620, 520, 470, mats.coolGlow],
      [1672, 980, 520, mats.goldGlow],
      [2740, 500, 470, std("#c9b8ff", { emissive: "#b9a6ff", emissiveIntensity: 1.4, roughness: 0.4 })],
    ];
    for (const [x, w, h, light] of frames) {
      const m = wallMountAtX(room, at, x, 2);
      put(mesh(archFrameGeometry(w, h, 30, 16), mats.lacquer), m, 0, 0, 0);
      put(mesh(archFrameGeometry(w + 20, h + 10, 6, 6), light), m, 0, 0, 14, false);
    }
    // 쇼케이스 양옆 빛기둥
    for (const dx of [-560, 560]) {
      const m = wallMountAtX(room, at, 1672 + dx, 40);
      put(mesh(new THREE.CylinderGeometry(18, 18, 560, 16), std("#ffffff", { emissive: palette.coolGlow, emissiveIntensity: 1.2, roughness: 0.3 })), m, 0, 280, 0, false);
      put(glowSprite(palette.coolGlow, 160, 0.45), m, 0, 560, 0, false);
    }
    // 구역 바닥: Learning(하늘색)·Career(라벤더) 바닥판과 금빛 테두리
    zoneFloor(664, zOf(760), 640, 330, "#cfe0ff");
    zoneFloor(2640, zOf(720), 640, 300, "#e3d8ff");
    // 구역 천장 조명 고리: 책상 줄과 상담 테이블 위에 떠 있다
    // 매달린 원형 조명: 학습 구역은 맑은 흰빛, 상담 구역은 따뜻한 흰빛
    lightRing(664, zOf(760), 380, std("#f7f8ff", { emissive: "#eef2ff", emissiveIntensity: 0.8 }));
    lightRing(2640, zOf(720), 400, std("#fff6ec", { emissive: "#ffe6cc", emissiveIntensity: 0.7 }));
    // 왼쪽 곧은 벽: 높은 책장 (학습 자료)
    for (const z of [1050, 1400]) {
      const g = put(props.bookcase(320, 520, z), room, sideL + 34, 0, z, false);
      g.rotation.y = Math.PI / 2;
    }
    // 오른쪽 곧은 벽: 직무 분야 안내판 (Career Wall)
    careerWall();
  }

  function zoneFloor(x: number, z: number, rx: number, rz: number, color: string) {
    const fill = put(mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.38, roughness: 0.3, depthWrite: false })), room, x, 0.8, z, false);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.set(rx, rz, 1);
    fill.receiveShadow = true;
    const edge = put(mesh(new THREE.RingGeometry(0.985, 1, 96), inlay), room, x, 0.9, z, false);
    edge.rotation.x = -Math.PI / 2;
    edge.scale.set(rx, rz, 1);
  }

  function lightRing(x: number, z: number, r: number, mat: THREE.Material) {
    const y = 980;
    const ring = put(mesh(new THREE.TorusGeometry(r, 9, 10, 96), mat), room, x, y, z, false);
    ring.rotation.x = Math.PI / 2;
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) put(mesh(new THREE.CylinderGeometry(1.5, 1.5, CEILING - y, 4), mats.gold), room, x + Math.cos(a) * r, (CEILING + y) / 2, z + Math.sin(a) * r, false);
  }

  function careerWall() {
    const fields = ["Frontend", "Backend", "Data · AI", "Design", "Cloud", "Mobile"];
    const g = put(new THREE.Group(), room, sideR - 6, 0, 1250, false);
    g.rotation.y = -Math.PI / 2;
    const title = paint(512, 96, (c) => {
      c.fillStyle = "#4c5fd6";
      c.font = `800 54px ${SANS}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("CAREER WALL", 256, 50);
    });
    put(mesh(new THREE.PlaneGeometry(420, 79), new THREE.MeshBasicMaterial({ map: title, transparent: true })), g, 0, 520, 4, false);
    fields.forEach((name, i) => {
      const tex = paint(256, 160, (c) => {
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.roundRect(4, 4, 248, 152, 26);
        c.fill();
        c.fillStyle = ["#8fb4ff", "#b9a6ff", "#7fd6b3", "#ffb3cf", "#9fd3f5", "#ffd38a"][i] ?? "#8fb4ff";
        c.beginPath();
        c.arc(128, 62, 30, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#3b4fc9";
        c.font = `700 30px ${SANS}`;
        c.textAlign = "center";
        c.fillText(name, 128, 130);
      });
      const col = i % 3;
      const row = Math.floor(i / 3);
      put(mesh(new THREE.PlaneGeometry(190, 119), std("#ffffff", { map: tex, transparent: true, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.25 })), g, (col - 1) * 220, 380 - row * 150, 3, false);
    });
    put(mesh(new THREE.BoxGeometry(720, 6, 6), mats.goldGlow), g, 0, 470, 3, false);
  }

  // ---------------------------------------------------------------- 아래층 벽 징두리 판: 걸레받이 금선과 의자 높이 몰딩 사이의 흰 틀 (문·아치 앞은 비운다)
  const keepClear = lobby ? [2620] : executive ? [1672, 2760] : [620, 1672, 2740];
  const railV = new THREE.BoxGeometry(4, 66, 4);
  const railH = new THREE.BoxGeometry(124, 4, 4);
  const inset = new THREE.PlaneGeometry(116, 60);
  const insetMat = new THREE.MeshStandardMaterial({ color: palette.base, roughness: 0.75 });
  for (let t = -3.06; t < -0.08; t += 0.085) {
    const x = at.cx + Math.cos(t) * at.a;
    if (keepClear.some((c) => Math.abs(x - c) < 300)) continue;
    const m = wallMount(room, at, t, 1);
    for (const sx of [-1, 1]) put(mesh(railV, mats.lacquer), m, sx * 62, 76, 3, false);
    for (const y of [43, 109]) put(mesh(railH, mats.lacquer), m, 0, y, 3, false);
    put(mesh(inset, insetMat), m, 0, 76, 1.5, false);
  }

  // ---------------------------------------------------------------- 위층 벽 필라스터와 가운데 장미창, 천장 금빛 테
  for (const t of [-2.95, -2.55, -2.15, -1.75, -1.39, -0.99, -0.59, -0.19]) {
    const m = wallMount(room, at, t, 2);
    const h = CEILING - BALCONY - 70;
    put(mesh(rbox(40, h, 16, 4), mats.lacquer), m, 0, BALCONY + 40 + h / 2, 6);
    put(mesh(rbox(56, 22, 24, 4), mats.gold), m, 0, CEILING - 40, 8);
    put(mesh(rbox(52, 14, 22, 3), mats.lacquer), m, 0, BALCONY + 48, 8);
  }
  const rose = wallMount(room, at, -Math.PI / 2, 2);
  const roseSky = sky(512, 512, false, lobby ? 7 : 19);
  put(mesh(new THREE.CircleGeometry(150, 48), std("#ffffff", { map: roseSky, emissive: "#ffffff", emissiveMap: roseSky, emissiveIntensity: 0.55 })), rose, 0, 960, 4, false);
  put(mesh(new THREE.TorusGeometry(154, 12, 10, 64), mats.lacquer), rose, 0, 960, 6);
  put(mesh(new THREE.TorusGeometry(170, 4, 8, 64), mats.gold), rose, 0, 960, 6, false);
  for (let i = 0; i < 8; i++) {
    const spoke = put(mesh(new THREE.BoxGeometry(6, 296, 6), mats.lacquer), rose, 0, 960, 8, false);
    spoke.rotation.z = (i * Math.PI) / 8;
  }
  put(mesh(new THREE.CircleGeometry(30, 32), mats.gold), rose, 0, 960, 10, false);
  for (const r of [dome.r + 110, dome.r + 300]) {
    const ring = put(mesh(new THREE.TorusGeometry(r, r > dome.r + 200 ? 4 : 7, 8, 128), mats.gold), room, dome.x, CEILING - 3, dome.z, false);
    ring.rotation.x = Math.PI / 2;
  }

  // ---------------------------------------------------------------- 둘레 장식 가구, 그 다음 움직이지 않는 판을 재질별로 합친다
  dressFloor(room, props, { at, W, zEnd, balconyTop: BALCONY + 40, lobby, executive });
  bakeStatic(room);

  return { room, atrium: at, floor: { x: at.cx, z: floorZ0 + floorD / 2, w: floorW, d: floorD }, dome: { x: dome.x, y: CEILING - 240, z: dome.z } };
}
