/**
 * 3D 층 화면의 공간 연출: 걸어 다니는 사각형 바깥(곡선 뒷벽 앞, 양옆, 앞 모서리, 발코니)에 두는 장식 가구 묶음.
 * 모두 부딪히거나 앉는 대상이 아니므로 걸어 다니는 범위(x 60~W-60, 바닥 맨 위 z 0 ~ 맨 아래 zEnd) 밖에만 둔다.
 */
import * as THREE from "three";

import { wallMount, wallMountAtX, type Atrium } from "./architecture";
import { put } from "./kit";
import type { Fabric, Props } from "./props";

interface DressOptions {
  at: Atrium;
  W: number;
  zEnd: number;
  /** 발코니 바닥 높이 (위 면) */
  balconyTop: number;
  lobby: boolean;
  /** 5층 Executive & Data Security: 2·4층 학습·상담 소품 대신 임원층 둘레 (진열장, 큰 화분, 옆벽 라운지) */
  executive?: boolean;
}

export function dressFloor(room: THREE.Group, p: Props, { at, W, zEnd, balconyTop, lobby, executive = false }: DressOptions) {
  const sideL = at.cx - at.a;
  const sideR = at.cx + at.a;

  /** x 위치의 곡선 벽 앞(inset만큼 안쪽)에 벽을 등지고 놓는다 */
  const back = (obj: THREE.Object3D, x: number, inset: number, dx = 0, rot = 0) => {
    const m = wallMountAtX(room, at, x, inset);
    put(obj, m, dx, 0, 0, false).rotation.y = rot;
    return obj;
  };
  /** 방 좌표 (x, z)에 놓는다. rot: 세로축 회전 */
  const at3 = (obj: THREE.Object3D, x: number, z: number, rot = 0, y = 0) => {
    put(obj, room, x, y, z, false).rotation.y = rot;
    return obj;
  };
  /** 위에 소품을 올린다 */
  const on = (base: THREE.Object3D, obj: THREE.Object3D, x: number, y: number, z: number, rot = 0) => {
    put(obj, base, x, y, z, false).rotation.y = rot;
    return obj;
  };

  /** 옆벽 라운지: 벽에 붙은 소파, 마주 보는 라운지 체어 둘, 커피 테이블, 램프, 러그, 소파 위 액자 */
  function sideLounge(side: -1 | 1, z: number, sofaTone: Fabric, chairTone: Fabric, seed: number) {
    const wallX = side < 0 ? sideL : sideR;
    const face = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xAt = (d: number) => wallX - side * d;
    at3(p.rug(230, 250, side < 0 ? "#f6dbe8" : "#dbe4fb"), xAt(250), z);
    at3(p.sofa(290, sofaTone), xAt(110), z, face);
    const table = at3(p.coffeeTable(64), xAt(275), z);
    on(table, p.vase(side < 0 ? "rose" : "sky", 30), -14, 62, 8);
    on(table, p.books(2, seed), 22, 62, -16, 0.4);
    for (const dz of [-95, 95]) at3(p.loungeChair(chairTone), xAt(440), z + dz, face + Math.PI - side * Math.sign(dz) * 0.35);
    at3(p.floorLamp(240), xAt(80), z - 210);
    const st = at3(p.sideTable(), xAt(70), z + 205);
    on(st, p.tableLamp(side < 0 ? "rose" : "sky"), 0, 79, 0);
    const art = p.artFrame(280, 170, seed);
    art.position.set(wallX - side * 6, 360, z);
    art.rotation.y = face;
    room.add(art);
  }

  /** 발코니의 라운지 체어 둘과 사이드 테이블 (아래층에서 유리 난간 너머로 보인다) */
  function balconyNook(t: number, tone: Fabric) {
    const m = wallMount(room, at, t, 110);
    for (const dx of [-62, 62]) {
      const c = put(p.loungeChair(tone), m, dx, balconyTop, 0, false);
      c.rotation.y = -Math.sign(dx) * 0.3;
      c.scale.setScalar(0.85);
    }
    put(p.sideTable(), m, 0, balconyTop, -10, false).scale.setScalar(0.85);
  }

  // 앞쪽 양 모서리: 큰 화분과 조명 (전체 보기에서 화면 아래 양옆을 채운다)
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? -230 : W + 230;
    at3(p.bigPlant(320, "palm", "white"), x, zEnd + 300);
    at3(p.floorLamp(250), side < 0 ? -130 : W + 130, zEnd + 430);
    at3(p.bigPlant(280, "fig", side < 0 ? "rose" : "sky"), side < 0 ? -500 : W + 500, zEnd + 180);
  }
  // 발코니 라운지
  for (const t of [-2.66, -2.3, -0.86, -0.5]) balconyNook(t, executive ? (t < -1.57 ? "cream" : "navy") : t < -1.57 ? (lobby ? "rose" : "sky") : lobby ? "sky" : "lavender");

  if (executive) {
    // 뒷벽: 집무실 양옆 진열장(트로피·크리스털)과 큰 화분. 관제실 쪽 곡선 벽은 executive-floor가 채운다
    back(p.displayCase(120, 230, 54, "trophy"), 1150, 112);
    back(p.displayCase(120, 230, 54, "crystal"), 2194, 112);
    back(p.bigPlant(280, "palm", "white"), 1040, 92);
    back(p.bigPlant(280, "palm", "white"), 2304, 92);
    back(p.bigPlant(260, "fig", "sky"), 170, 92);
    back(p.bigPlant(260, "fig", "sky"), 3180, 92);
    // 양옆 곧은 벽: 전망 라운지 (아이보리·남색 천)
    sideLounge(-1, 1090, "cream", "navy", 11);
    sideLounge(1, 1090, "navy", "cream", 12);
  } else if (lobby) {
    // 뒷벽 왼쪽: 하늘 화면 아래 콘솔
    const c1 = back(p.consoleTable(240, 56), 330, 72);
    on(c1, p.tableLamp("rose"), -82, 98, 0);
    on(c1, p.vase("sky", 40), 30, 98, 4);
    on(c1, p.books(3, 2), 86, 98, 0, 0.2);
    // 책장 앞 독서 공간: 라운지 체어 둘, 사이드 테이블, 플로어 램프, 러그
    back(p.rug(210, 100, "#efe2fb"), 870, 175);
    back(p.loungeChair("lavender"), 760, 170, 0, 0.25);
    back(p.loungeChair("rose"), 985, 170, 0, -0.25);
    const st = back(p.sideTable("wood"), 872, 160);
    on(st, p.books(2, 5), 0, 79, 0, 0.3);
    back(p.floorLamp(240), 1095, 150);
    back(p.bigPlant(270, "fig", "white"), 600, 92);
    // 하늘 성 화면 양옆: 유리 장식장 (성·별·구름 장식)
    back(p.displayCase(120, 230, 54, "crystal"), 1190, 112);
    back(p.displayCase(120, 230, 54, "trophy"), 2154, 112);
    // 오른쪽: 아치 문 양옆 큰 화분
    back(p.bigPlant(300, "palm", "sky"), 2335, 92);
    back(p.bigPlant(260, "fig", "white"), 2880, 92);
    // 양옆 라운지
    sideLounge(-1, 1090, "rose", "cream", 3);
    sideLounge(1, 1090, "sky", "lavender", 8);
  } else {
    // Learning 뒤: 전시 장식장(트로피), Career 뒤: 장식장(크리스털)과 큰 화분
    back(p.displayCase(120, 230, 54, "trophy"), 1010, 112);
    back(p.displayCase(120, 230, 54, "books"), 2335, 112);
    back(p.bigPlant(280, "fig", "sky"), 2440, 92);
    back(p.bigPlant(260, "palm", "white"), 3000, 80);
    // 왼쪽 옆 (Learning): 긴 도서관 테이블과 의자 넷, 스탠드, 노트북
    const tx = sideL + 300;
    const tz = 1225;
    at3(p.rug(170, 260, "#dce6fb"), tx, tz);
    const table = at3(p.libraryTable(300, 110), tx, tz, Math.PI / 2);
    on(table, p.deskLamp(), -110, 96, -30);
    on(table, p.deskLamp(), 110, 96, 30, Math.PI);
    on(table, p.laptop(), -50, 96, -22);
    on(table, p.laptop(), 50, 96, 22, Math.PI);
    on(table, p.books(3, 1), 0, 96, 0, 0.3);
    for (const dz of [-70, 70]) {
      at3(p.sideChair("sky"), tx - 80, tz + dz, Math.PI / 2);
      at3(p.sideChair("lavender"), tx + 80, tz + dz, -Math.PI / 2);
    }
    at3(p.floorLamp(240), sideL + 190, 1600);
    at3(p.bookcase(220, 300, 4), sideL + 30, 500, Math.PI / 2);
    // 오른쪽 옆 (Career): 면접 부스 (마주 보는 의자, 작은 테이블, 파티션, 램프)
    const bx = sideR - 360;
    const bz = 470;
    at3(p.rug(190, 160, "#e6defb"), bx, bz);
    at3(p.loungeChair("navy"), bx, bz - 95, 0);
    at3(p.loungeChair("lavender"), bx, bz + 95, Math.PI);
    const it = at3(p.sideTable(), bx + 10, bz);
    on(it, p.laptop(), 0, 79, 0, Math.PI / 2);
    at3(p.partition(240, 240), bx + 150, bz, Math.PI / 2);
    at3(p.floorLamp(240), bx - 120, bz + 200);
    // 직무 안내판 아래 낮은 콘솔과 안내 표지
    const cw = at3(p.consoleTable(300, 56), sideR - 40, 1250, -Math.PI / 2);
    on(cw, p.books(3, 6), -90, 98, 0);
    on(cw, p.vase("white", 34), 0, 98, 0);
    on(cw, p.orbitSculpture(16), 92, 98, 0);
    at3(p.signStand("CAREER", "상담 · 면접"), sideR - 300, 1020, -Math.PI / 2 - 0.5);
  }
}
