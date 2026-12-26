/**
 * 3D 층 화면의 가구 (층 배치의 furniture): 기본 도형으로 만든 가구와 그 배치.
 * 가구마다 그룹의 userData.footY에 배치의 발 y(방 좌표)를 넣어 둔다. 누른 가구와 의자를 찾을 때 쓴다.
 */
import * as THREE from "three";

import { FOOTPRINT, type FloorPlan } from "../office-floors";
import { badge, SANS, skyFill } from "./canvas-art";
import { bakeStatic } from "./bake";
import { DEPTH, glow, mesh, put, rbox, std, TONES, type Kit } from "./kit";
import { panelPx } from "./panels";
import type { Fabric, Props } from "./props";

interface FurnitureOptions {
  paint: Kit["paint"];
  glowSprite: Kit["glowSprite"];
  zOf: (y: number) => number;
  /** 조각상에 세우는 공식 그림 */
  yongiImg: HTMLImageElement;
  mariImg: HTMLImageElement;
  /** 장식 소품 도구 (테이블 위 소품, 푸프 등) */
  props: Props;
  /** 5층 안내판의 공식 심볼. 없으면 심볼 없이 그린다 */
  symbolImg?: HTMLImageElement | null;
}

/** 가구를 만들어 장면에 넣고, 누르는 판정에 쓰는 가구 묶음(그룹)을 돌려준다 */
export function buildFurniture(scene: THREE.Scene, furniture: FloorPlan["furniture"], { paint, glowSprite, zOf, yongiImg, mariImg, props, symbolImg = null }: FurnitureOptions): THREE.Group {
  const furnitureRoot = new THREE.Group();
  scene.add(furnitureRoot);

  function sofa(w: number, d: number, k: number, tone: { main: string; soft: string }, seats: 1 | 2) {
    const g = new THREE.Group();
    // 부드러운 천: 결을 따라 은은하게 빛나는 벨벳 재질
    const main = new THREE.MeshPhysicalMaterial({ color: tone.main, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.45 });
    const soft = new THREE.MeshPhysicalMaterial({ color: tone.soft, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.45 });
    const leg = 15 * k;
    const armW = w * (seats === 2 ? 0.14 : 0.2);
    put(mesh(rbox(w - armW * 1.2, 90 * k, d * 0.86, 20 * k), main), g, 0, leg + 45 * k, d * 0.04);
    put(mesh(rbox(w - armW * 1.2, 210 * k, d * 0.3, 26 * k), main), g, 0, leg + 105 * k, -d / 2 + d * 0.15);
    for (const sx of [-1, 1]) put(mesh(rbox(armW, 150 * k, d * 0.98, 30 * k), main), g, sx * (w / 2 - armW / 2), leg + 75 * k, 0);
    // 둥글게 말린 팔걸이 윗부분, 등받이의 단추 누빔, 방석 앞 테두리(파이핑)
    const deep = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(tone.main).multiplyScalar(0.82), roughness: 0.7, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.5 });
    for (const sx of [-1, 1]) {
      const roll = put(mesh(new THREE.CylinderGeometry(armW * 0.56, armW * 0.56, d * 0.96, 20), main), g, sx * (w / 2 - armW / 2), leg + 150 * k, 0);
      roll.rotation.x = Math.PI / 2;
      put(mesh(new THREE.TorusGeometry(armW * 0.5, 2.2 * k, 6, 20), deep), g, sx * (w / 2 - armW / 2), leg + 150 * k, d * 0.48, false);
    }
    const backZ = -d / 2 + d * 0.3 + 1;
    const button = new THREE.SphereGeometry(4 * k, 8, 6);
    const cols = seats === 2 ? 7 : 4;
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < cols - r; c++) {
        const bx = (c - (cols - 1 - r) / 2) * ((w - armW * 2.4) / (cols - 1));
        put(mesh(button, deep), g, bx, leg + (196 - r * 34) * k, backZ, false);
      }
    const cw = (w - armW * 2.2) / seats;
    for (let i = 0; i < seats; i++) {
      const cx = -((seats - 1) * cw) / 2 + i * cw;
      put(mesh(rbox(cw * 0.94, 34 * k, d * 0.6, 14 * k), soft), g, cx, leg + 104 * k, d * 0.1);
      put(mesh(new THREE.BoxGeometry(cw * 0.86, 3 * k, 3 * k), deep), g, cx, leg + 112 * k, d * 0.4 + 1, false);
      // 등받이에 기댄 큰 쿠션(소파 색 벨벳)과 앞쪽 작은 크림색 쿠션
      const back = put(mesh(rbox(cw * 0.5, 78 * k, 20 * k, 12 * k), soft), g, cx - (i % 2 ? -1 : 1) * cw * 0.08, leg + 160 * k, -d * 0.2);
      back.rotation.set(-0.18, 0, (i % 2 ? 1 : -1) * 0.04);
      const pillow = put(mesh(rbox(62 * k, 56 * k, 18 * k, 9 * k), props.fabric("cream")), g, cx + (i % 2 ? -1 : 1) * cw * 0.3, leg + 150 * k, -d * 0.12);
      pillow.rotation.set(-0.2, (i % 2 ? 1 : -1) * 0.2, (i % 2 ? -1 : 1) * 0.1);
    }
    // 금빛 다리, 방석 아래 금빛 테
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(mesh(new THREE.CylinderGeometry(6 * k, 3.5 * k, leg, 10), props.mat.gold), g, sx * (w / 2 - 24 * k), leg / 2, sz * (d / 2 - 18 * k));
    put(mesh(new THREE.BoxGeometry(w - armW * 1.2, 3 * k, 3 * k), props.mat.gold), g, 0, leg + 2 * k, d * 0.47, false);
    return g;
  }

  function teaTable(w: number, d: number, k: number, mugs: [string, string]) {
    const g = new THREE.Group();
    const h = 130 * k;
    // 대리석 상판, 금빛 테와 휘어진 다리, 아래 선반
    const top = put(mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.48, 14 * k, 56), props.mat.marble), g, 0, h, 0);
    top.scale.z = d / w;
    const rim = put(mesh(new THREE.TorusGeometry(w * 0.48, 3 * k, 6, 56), props.mat.gold), g, 0, h, 0, false);
    rim.rotation.x = Math.PI / 2;
    rim.scale.y = d / w;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) put(mesh(new THREE.CylinderGeometry(6 * k, 3.5 * k, h, 10), props.mat.gold), g, sx * w * 0.3, h / 2, sz * d * 0.28);
    const shelfTop = put(mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.36, 5 * k, 40), props.mat.marble), g, 0, h * 0.28, 0);
    shelfTop.scale.z = d / w;
    mugs.forEach((color, i) => {
      put(mesh(new THREE.CylinderGeometry(13 * k, 12 * k, 24 * k, 16), std(color, { roughness: 0.15 })), g, (i === 0 ? 22 : 64) * k, h + 20 * k, (i === 0 ? 8 : -12) * k);
    });
    put(props.vase(mugs[0] === "#f7a8c8" ? "rose" : "sky", 46 * k), g, -60 * k, h + 7 * k, -6 * k, false);
    put(props.books(2, 3), g, 20 * k, h * 0.28 + 3, 0, false);
    return g;
  }

  function reception(w: number, d: number, k: number) {
    const g = new THREE.Group();
    const h = 150 * k;
    const sag = d * 0.38;
    const R = (w * w) / 4 / (2 * sag) + sag / 2;
    const a = 2 * Math.asin(Math.min(1, w / 2 / R));
    const zc = d / 2 - R;
    const thick = 120 * k;
    const front = std("#fbf8ff", { roughness: 0.35, side: THREE.DoubleSide });
    put(mesh(new THREE.CylinderGeometry(R, R, h, 64, 1, true, -a / 2, a), front), g, 0, h / 2, zc);
    put(mesh(new THREE.CylinderGeometry(R - thick, R - thick, h, 64, 1, true, -a / 2, a), std("#ece6ff", { side: THREE.DoubleSide })), g, 0, h / 2, zc);
    const topRing = put(mesh(new THREE.RingGeometry(R - thick - 14, R + 18, 64, 1, -Math.PI / 2 - a / 2, a), std("#f6ead8", { roughness: 0.4, side: THREE.DoubleSide })), g, 0, h + 1, zc);
    topRing.rotation.x = -Math.PI / 2;
    const logo = paint(1024, 192, (c) => {
      c.clearRect(0, 0, 1024, 192);
      const q = c.createLinearGradient(330, 40, 400, 150);
      q.addColorStop(0, "#5aa8ff");
      q.addColorStop(1, "#3b4fc9");
      c.fillStyle = q;
      c.beginPath();
      c.arc(360, 96, 46, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffb35c";
      c.beginPath();
      c.arc(380, 78, 18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#3b4fc9";
      c.font = '800 92px system-ui, "Segoe UI", sans-serif';
      c.textBaseline = "middle";
      c.fillText("TIDEQUUS", 425, 100);
    });
    const span = Math.min(a, 1.4);
    put(
      mesh(new THREE.CylinderGeometry(R + 1.5, R + 1.5, 80 * k, 48, 1, true, -span / 2, span), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.4 })),
      g, 0, h * 0.55, zc, false,
    );
    put(mesh(new THREE.CylinderGeometry(R + 2, R + 2, 9 * k, 64, 1, true, -a / 2, a), glow("#8fc6ff", 0.9)), g, 0, 14 * k, zc, false);
    // 데스크 위 모니터 두 대와 꽃병
    for (const mx of [-0.18, 0.12]) {
      put(mesh(rbox(120 * k, 80 * k, 10 * k, 4 * k), std("#3e4566")), g, w * mx, h + 60 * k, zc + R - thick * 0.6);
      put(mesh(new THREE.BoxGeometry(10 * k, 30 * k, 10 * k), std("#c9cbe0")), g, w * mx, h + 15 * k, zc + R - thick * 0.6);
    }
    put(props.vase("sky", 60 * k), g, -w * 0.36, h, zc + R - thick * 0.5, false);
    put(props.vase("rose", 52 * k), g, w * 0.36, h, zc + R - thick * 0.5, false);
    put(props.tableLamp("white"), g, w * 0.27, h, zc + R - thick * 0.55, false);
    // 데스크 아래 금빛 띠
    put(mesh(new THREE.CylinderGeometry(R + 2.5, R + 2.5, 5 * k, 64, 1, true, -a / 2, a), props.mat.gold), g, 0, h - 8 * k, zc, false);
    return g;
  }

  /** 용이·마리 동상: 대리석 받침대 위에 공식 그림을 그대로 세운다 (왕관 없음) */
  function statue(w: number, k: number, img: HTMLImageElement) {
    const g = new THREE.Group();
    // 미술관 받침대: 넓은 밑단, 대리석 기둥, 얇은 놋쇠 띠, 윗판
    put(mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.44, 12 * k, 40), props.mat.marble), g, 0, 6 * k, 0);
    put(mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.36, 52 * k, 40), props.mat.marble), g, 0, 38 * k, 0);
    put(mesh(new THREE.CylinderGeometry(w * 0.345, w * 0.345, 3 * k, 40), props.mat.gold), g, 0, 60 * k, 0, false);
    put(mesh(new THREE.CylinderGeometry(w * 0.39, w * 0.37, 12 * k, 40), props.mat.marble), g, 0, 68 * k, 0);
    const hgt = 360 * k;
    const map = paint(img.width, img.height, (c) => c.drawImage(img, 0, 0));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.5 }));
    sprite.center.set(0.5, 0.02);
    sprite.scale.set((hgt * img.width) / img.height, hgt, 1);
    put(sprite, g, 0, 74 * k, 0, false);
    return g;
  }

  /** 라운지 스탠드: 놋쇠 받침과 기둥, 리넨 원통 갓 (안쪽에서 은은하게 빛난다) */
  function cloudLamp(k: number) {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(30 * k, 34 * k, 8 * k, 24), props.mat.gold), g, 0, 4 * k, 0);
    put(mesh(new THREE.CylinderGeometry(4 * k, 4 * k, 270 * k, 10), props.mat.gold), g, 0, 135 * k, 0);
    put(mesh(new THREE.CylinderGeometry(40 * k, 50 * k, 56 * k, 32, 1, true), props.mat.shade), g, 0, 282 * k, 0, false);
    put(glowSprite("#ffd9a8", 220 * k, 0.32), g, 0, 270 * k, 0, false);
    return g;
  }

  /**
   * 책상·의자·테이블 높이는 배율과 상관없이 같다: 엔진은 캐릭터를 늘 같은 크기로 그리므로,
   * 2D 그림의 비율(책상 120·의자 86 ÷ 캐릭터 0.72·0.74)을 3D 캐릭터 크기에 맞춘 값이다. 바닥 너비·깊이는 배치 배율을 따른다
   */
  const DESK_H = 96;
  const CHAIR_SEAT = 66;
  const TABLE_H = 94;

  // 의자·책상에서 함께 쓰는 재질 (같은 재질끼리 합쳐 그리기 호출을 줄인다)
  const shared = new Map<string, THREE.MeshStandardMaterial>();
  const sharedStd = (color: string, roughness: number) => {
    const key = `${color}|${roughness}`;
    let m = shared.get(key);
    if (!m) {
      m = std(color, { roughness });
      shared.set(key, m);
    }
    return m;
  };
  const wheel = new THREE.SphereGeometry(4.5, 10, 8);

  function desk(w: number, d: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const h = DESK_H;
    put(mesh(rbox(w, 12, d * 0.86, 5), props.mat.wood), g, 0, h - 6, 0);
    // 책상 스탠드와 책
    put(props.deskLamp(), g, w * 0.43, h, -d * 0.18, false).rotation.y = Math.PI;
    put(props.books(2, Math.round(w)), g, -w * 0.42, h, -d * 0.12, false);
    put(mesh(rbox(w + 4, 4, d * 0.86 + 4, 2), std(tone.main, { roughness: 0.4 })), g, 0, h - 13, 0, false);
    // 다리: 양옆에 살짝 벌어진 흰 래커 다리 두 개와 가로대, 금빛 발굽
    const legMat = sharedStd("#f4f2f6", 0.32);
    const legGeo = rbox(11, h - 14, 11, 3);
    const capGeo = new THREE.CylinderGeometry(7, 6, 10, 12);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lg = put(mesh(legGeo, legMat), g, sx * w * 0.44, (h - 14) / 2, sz * d * 0.32);
        lg.rotation.x = -sz * 0.05;
        put(mesh(capGeo, props.mat.gold), g, sx * w * 0.44, 5, sz * (d * 0.32 + 1.5), false);
      }
      put(mesh(rbox(8, 8, d * 0.62, 3), legMat), g, sx * w * 0.44, 46, 0, false);
    }
    // 상판 아래 앞판과 서랍 하나 (손잡이는 금빛)
    put(mesh(rbox(w * 0.84, 34, 8, 3), sharedStd(tone.soft, 0.55)), g, 0, h - 33, d * 0.36);
    put(mesh(rbox(w * 0.3, 24, 6, 3), sharedStd(tone.main, 0.4)), g, w * 0.22, h - 33, d * 0.36 + 5, false);
    put(mesh(new THREE.BoxGeometry(26, 3, 3), props.mat.gold), g, w * 0.22, h - 33, d * 0.36 + 9, false);
    // 노트북 두 대 (화면이 앞을 본다)
    for (const sx of w > 240 ? [-0.22, 0.22] : [0]) {
      const lx = w * sx;
      put(mesh(rbox(74, 4, 50, 2), std("#d9dbe8", { metalness: 0.4, roughness: 0.3 })), g, lx, h + 2, -d * 0.05);
      const lid = put(mesh(rbox(74, 50, 4, 2), std("#d9dbe8", { metalness: 0.4, roughness: 0.3 })), g, lx, h + 26, -d * 0.05 - 24);
      lid.rotation.x = -0.18;
      const shine = put(mesh(new THREE.PlaneGeometry(64, 40), glow("#bcd6ff", 0.9)), g, lx, h + 26, -d * 0.05 - 21.5, false);
      shine.rotation.x = -0.18;
    }
    return g;
  }

  function officeChair(k: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const c = sharedStd(tone.main, 0.75);
    const sw = Math.max(84, 150 * k);
    const sd = Math.max(72, 130 * k);
    const seam = sharedStd(`#${new THREE.Color(tone.main).multiplyScalar(0.8).getHexString()}`, 0.7);
    const shell = sharedStd("#f7f5fb", 0.35);
    // 좌판: 흰 셸 위에 방석, 앞 테두리 솔기
    put(mesh(rbox(sw, 8, sd, 4), shell), g, 0, CHAIR_SEAT - 9, 0);
    put(mesh(rbox(sw * 0.96, 16, sd * 0.96, 8), c), g, 0, CHAIR_SEAT + 2, 0);
    put(mesh(new THREE.BoxGeometry(sw * 0.84, 2.5, 2.5), seam), g, 0, CHAIR_SEAT + 4, sd * 0.48, false);
    // 등받이: 흰 셸과 앞쪽 쿠션, 허리 받침, 좌판과 잇는 금빛 기둥
    const back = put(mesh(rbox(sw * 0.94, 96, 10, 6), shell), g, 0, CHAIR_SEAT + 60, -sd / 2 + 2);
    back.rotation.x = -0.1;
    const pad = put(mesh(rbox(sw * 0.84, 84, 12, 8), c), g, 0, CHAIR_SEAT + 60, -sd / 2 + 11);
    pad.rotation.x = -0.1;
    put(mesh(new THREE.BoxGeometry(sw * 0.7, 2.5, 2.5), seam), g, 0, CHAIR_SEAT + 42, -sd / 2 + 17, false);
    const metal = props.mat.gold;
    put(mesh(new THREE.BoxGeometry(8, 30, 6), metal), g, 0, CHAIR_SEAT + 4, -sd / 2 + 2);
    // 팔걸이: 금빛 기둥 위 패드
    for (const sx of [-1, 1]) {
      put(mesh(new THREE.CylinderGeometry(3, 3, 26, 8), metal), g, sx * (sw / 2 + 2), CHAIR_SEAT + 16, -4, false);
      put(mesh(rbox(11, 7, sd * 0.62, 3), c), g, sx * (sw / 2 + 2), CHAIR_SEAT + 30, -4);
    }
    put(mesh(new THREE.CylinderGeometry(5, 5, CHAIR_SEAT - 14, 10), metal), g, 0, (CHAIR_SEAT - 14) / 2 + 6, 0);
    // 다섯 갈래 다리와 바퀴
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leg = put(mesh(new THREE.BoxGeometry(36, 5, 8), metal), g, Math.cos(a) * 17, 8, Math.sin(a) * 17);
      leg.rotation.y = -a;
      put(mesh(wheel, sharedStd("#4b4f6b", 0.5)), g, Math.cos(a) * 34, 4.5, Math.sin(a) * 34, false);
    }
    return g;
  }

  function roundTable(w: number, d: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const top = put(mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.48, 12, 56), props.mat.marble), g, 0, TABLE_H - 6, 0);
    // 테이블 위: 노트북, 책, 작은 화병
    put(props.laptop(), g, -w * 0.18, TABLE_H, -8, false);
    put(props.books(2, Math.round(w) % 7), g, w * 0.2, TABLE_H, 6, false).rotation.y = 0.4;
    put(props.vase("white", 26), g, w * 0.02, TABLE_H, 10, false);
    top.scale.z = Math.min(1.2, d / w);
    const rim = put(mesh(new THREE.TorusGeometry(w * 0.48, 3, 6, 56), std(tone.main, { roughness: 0.4 })), g, 0, TABLE_H - 12, 0, false);
    rim.rotation.x = Math.PI / 2;
    rim.scale.y = Math.min(1.2, d / w);
    put(mesh(new THREE.CylinderGeometry(9, 12, TABLE_H - 12, 16), props.mat.gold), g, 0, (TABLE_H - 12) / 2, 0);
    put(mesh(new THREE.CylinderGeometry(50, 58, 8, 32), std(tone.soft, { roughness: 0.35 })), g, 0, 4, 0);
    return g;
  }

  /** 세워 두는 게시판: 다리 둘, 그림판 하나 */
  function standBoard(w: number, k: number, draw: (c: CanvasRenderingContext2D, cw: number, ch: number) => void) {
    const g = new THREE.Group();
    const h = 230 * k;
    const lift = 150 * k;
    for (const sx of [-1, 1]) put(mesh(new THREE.CylinderGeometry(6 * k, 7 * k, lift + h / 2, 10), std("#f1c97a", { metalness: 0.5, roughness: 0.3 })), g, sx * w * 0.42, (lift + h / 2) / 2, -4);
    put(mesh(new THREE.BoxGeometry(w * 0.9, 10 * k, 50 * k), std("#ffffff")), g, 0, 5 * k, 0);
    put(mesh(rbox(w, h, 16 * k, 10 * k), std("#ffffff")), g, 0, lift + h / 2, 0);
    const [cw, ch] = panelPx(w - 20 * k, h - 20 * k);
    const tex = paint(cw, ch, (c) => draw(c, cw, ch));
    put(mesh(new THREE.PlaneGeometry(w - 20 * k, h - 20 * k), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.35 })), g, 0, lift + h / 2, 8.5 * k, false);
    return g;
  }
  const careerBoard = (w: number, k: number) =>
    standBoard(w, k, (c, cw, ch) => {
      skyFill(c, cw, ch, "#5d78e6", "#8fa9ff");
      c.fillStyle = "#ffffff";
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = `800 ${Math.round(ch * 0.14)}px ${SANS}`;
      c.fillText("채용 정보", cw * 0.08, ch * 0.16);
      c.font = `600 ${Math.round(ch * 0.085)}px ${SANS}`;
      ["채용 공고", "인턴십 안내", "상담 신청"].forEach((line, i) => {
        const y = ch * (0.42 + i * 0.18);
        c.fillStyle = "rgba(255,255,255,0.92)";
        c.beginPath();
        c.roundRect(cw * 0.08, y - ch * 0.07, cw * 0.84, ch * 0.14, ch * 0.05);
        c.fill();
        c.fillStyle = "#3b4fc9";
        c.fillText(`${line} · 준비 중`, cw * 0.13, y);
      });
    });
  const portfolioStand = (w: number, k: number) =>
    standBoard(w, k, (c, cw, ch) => {
      skyFill(c, cw, ch, "#ffffff", "#eef1ff");
      c.fillStyle = "#3b4fc9";
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = `800 ${Math.round(ch * 0.12)}px ${SANS}`;
      c.fillText("PORTFOLIO", cw * 0.07, ch * 0.14);
      badge(c, "예시", cw * 0.94, ch * 0.05, Math.round(ch * 0.07));
      const colors = ["#c9d7ff", "#ffd6e6", "#d8f0ff"];
      colors.forEach((color, i) => {
        const x = cw * (0.07 + i * 0.3);
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, ch * 0.3, cw * 0.26, ch * 0.5, ch * 0.04);
        c.fill();
        c.fillStyle = "rgba(76,95,214,0.35)";
        c.fillRect(x + cw * 0.03, ch * 0.66, cw * 0.2, ch * 0.04);
      });
      c.fillStyle = "#6b6396";
      c.font = `600 ${Math.round(ch * 0.07)}px ${SANS}`;
      c.fillText("공개 설정한 작품만 전시됩니다", cw * 0.07, ch * 0.9);
    });

  /** 쇼케이스 전시 테이블: 흰 받침, 대리석 상판, 위쪽 유리 덮개와 전시물, 아래 빛 띠 */
  function displayTable(w: number, d: number) {
    const g = new THREE.Group();
    put(mesh(rbox(w, 84, d * 0.8, 10), props.mat.lacquer), g, 0, 42, 0);
    put(mesh(new THREE.BoxGeometry(w + 10, 6, d * 0.8 + 10), props.mat.marble), g, 0, 87, 0);
    put(mesh(new THREE.BoxGeometry(w - 12, 3, 3), glow("#bcd6ff", 0.9)), g, 0, 10, d * 0.4 + 1, false);
    put(mesh(new THREE.BoxGeometry(w - 20, 46, d * 0.8 - 14), props.mat.glass), g, 0, 113, 0, false);
    const items = [props.crystal("#cfe3ff"), props.trophy(), props.orbitSculpture(14), props.trophy(), props.crystal("#ffd4e6")];
    items.forEach((it, i) => put(it, g, -w * 0.38 + (i * w * 0.76) / (items.length - 1), 90, 0, false));
    return g;
  }

  // ---------------------------------------------------------------- 3층 Team Headquarters 가구
  const toneFabric = (tone: { main: string; soft: string }): Fabric =>
    tone === TONES.mint ? "mint" : tone === TONES.lavender ? "lavender" : tone === TONES.rose ? "rose" : tone === TONES.peach ? "cream" : "sky";

  /** 업무용 책상: 나무 상판, 옆판 다리, 모니터(앉은 사람 쪽을 본다)와 키보드, 서류 트레이, 책상 아래 본체 */
  function workDesk(w: number, d: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const h = DESK_H;
    put(mesh(rbox(w, 10, d * 0.84, 4), props.mat.wood), g, 0, h - 5, 0);
    for (const sx of [-1, 1]) put(mesh(rbox(12, h - 10, d * 0.78, 3), props.mat.lacquer), g, sx * (w / 2 - 10), (h - 10) / 2, 0);
    put(mesh(rbox(w - 30, 46, 6, 2), sharedStd(tone.soft, 0.6)), g, 0, h - 40, d * 0.34);
    put(mesh(new THREE.BoxGeometry(w - 40, 3, 3), props.mat.gold), g, 0, h - 16, d * 0.37, false);
    // 모니터: 받침, 목, 얇은 화면. 앉는 사람(뒤쪽)을 보도록 돌리고 한쪽으로 비켜 둔다
    const mon = new THREE.Group();
    put(mesh(new THREE.BoxGeometry(34, 3, 22), props.mat.dark), mon, 0, 1.5, 0);
    put(mesh(new THREE.BoxGeometry(5, 34, 5), props.mat.dark), mon, 0, 18, 4);
    put(mesh(rbox(112, 66, 5, 2), sharedStd("#2b2f3d", 0.35)), mon, 0, 62, 0);
    const lit = put(mesh(new THREE.PlaneGeometry(104, 58), props.mat.screen), mon, 0, 62, -2.6, false);
    lit.rotation.y = Math.PI;
    put(mon, g, -w * 0.2, h, d * 0.06, false).rotation.y = 0.35;
    // 키보드와 마우스 (앉는 사람 앞)
    put(mesh(rbox(70, 3, 22, 1), sharedStd("#e9e8ee", 0.5)), g, -w * 0.04, h + 1.5, -d * 0.2);
    put(mesh(rbox(10, 4, 14, 3), sharedStd("#e9e8ee", 0.5)), g, w * 0.1, h + 2, -d * 0.2);
    // 서류 트레이 두 단과 종이
    for (let i = 0; i < 2; i++) {
      put(mesh(new THREE.BoxGeometry(46, 2, 34), sharedStd(tone.main, 0.5)), g, w * 0.3, h + 2 + i * 12, -d * 0.02);
      put(mesh(new THREE.BoxGeometry(40, 4, 30), props.mat.paper), g, w * 0.3, h + 5 + i * 12, -d * 0.02, false);
    }
    put(props.deskLamp(), g, w * 0.42, h, d * 0.1, false).rotation.y = Math.PI;
    put(props.books(2, Math.round(w)), g, -w * 0.43, h, d * 0.05, false);
    // 책상 아래 본체
    put(mesh(rbox(24, 50, 46, 3), sharedStd("#3a3f52", 0.4)), g, w * 0.36, 25, -d * 0.05);
    put(mesh(new THREE.BoxGeometry(2, 3, 14), glow("#9fd0ff", 1)), g, w * 0.36 - 12.5, 42, -d * 0.05, false);
    return g;
  }

  /** 수납장: 흰 래커 몸통, 방 색 문 네 짝과 금빛 손잡이, 위에 책과 화병 */
  function cabinet(w: number, d: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const h = 150;
    put(mesh(rbox(w, h, d, 4), props.mat.lacquer), g, 0, h / 2, 0);
    put(mesh(rbox(w + 8, 8, d + 6, 3), props.mat.wood), g, 0, h + 4, 0);
    const dw = (w - 20) / 4;
    for (let i = 0; i < 4; i++) {
      const x = -w / 2 + 10 + dw / 2 + i * dw;
      put(mesh(rbox(dw - 6, h - 26, 4, 2), sharedStd(tone.soft, 0.5)), g, x, h / 2 + 2, d / 2 + 1);
      put(mesh(new THREE.BoxGeometry(3, 26, 3), props.mat.gold), g, x + (i % 2 ? -1 : 1) * (dw / 2 - 12), h / 2 + 4, d / 2 + 5, false);
    }
    put(props.books(3, Math.round(w) + 3), g, -w * 0.25, h + 8, 0, false);
    put(props.vase("white", 34), g, w * 0.28, h + 8, 0, false);
    return g;
  }

  /** 서류 테이블: 나무 상판, 서류철 꽂이, 종이 더미, 작은 스탠드 */
  function docTable(w: number, d: number, tone: { main: string; soft: string }) {
    const g = new THREE.Group();
    const h = 82;
    put(mesh(rbox(w, 8, d * 0.8, 3), props.mat.wood), g, 0, h - 4, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(mesh(new THREE.CylinderGeometry(3.5, 2.5, h - 8, 8), props.mat.gold), g, sx * (w / 2 - 12), (h - 8) / 2, sz * (d * 0.32));
    put(mesh(new THREE.BoxGeometry(w - 30, 3, d * 0.6), props.mat.wood), g, 0, 22, 0, false);
    const colors = [tone.main, "#f4efe4", tone.soft, "#c9b48c", tone.main];
    colors.forEach((color, i) => {
      const f = put(mesh(rbox(9, 42, 34, 1.5), sharedStd(color, 0.6)), g, -w * 0.32 + i * 11, h + 21, -d * 0.05);
      f.rotation.z = i === 4 ? -0.18 : 0;
    });
    for (let i = 0; i < 4; i++) put(mesh(new THREE.BoxGeometry(44, 3, 32), props.mat.paper), g, w * 0.08, h + 2 + i * 3.2, 0, false).rotation.y = i * 0.06;
    put(props.tableLamp("white"), g, w * 0.34, h, -d * 0.05, false);
    put(props.books(2, 9), g, 0, 25, 0, false);
    return g;
  }

  /** 회의 테이블: 끝이 둥근 나무 상판, 받침 두 개, 자리마다 메모지와 물잔, 가운데 회의용 스피커 */
  function meetingTable(w: number, d: number) {
    const g = new THREE.Group();
    const h = TABLE_H;
    const shape = new THREE.Shape();
    const r = d * 0.42;
    shape.moveTo(-w / 2 + r, -d * 0.42);
    shape.lineTo(w / 2 - r, -d * 0.42);
    shape.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(-w / 2 + r, d * 0.42);
    shape.absarc(-w / 2 + r, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
    const top = put(mesh(new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: true, bevelSize: 2, bevelThickness: 2, bevelSegments: 2 }), props.mat.wood), g, 0, h, 0);
    top.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) {
      put(mesh(rbox(26, h - 12, d * 0.4, 6), props.mat.lacquer), g, sx * w * 0.28, (h - 12) / 2, 0);
      put(mesh(rbox(80, 6, d * 0.56, 3), props.mat.gold), g, sx * w * 0.28, 3, 0);
    }
    for (const o of [-225, -75, 75, 225]) {
      for (const side of [-1, 1]) {
        put(mesh(new THREE.BoxGeometry(30, 1.5, 40), props.mat.paper), g, o + 8, h + 1, side * d * 0.24, false);
        put(mesh(new THREE.CylinderGeometry(5, 4.4, 16, 12), props.mat.glass), g, o - 22, h + 8, side * d * 0.26, false);
      }
    }
    put(mesh(new THREE.CylinderGeometry(16, 20, 8, 3), props.mat.dark), g, 0, h + 4, 0);
    put(props.vase("white", 30), g, -110, h, 0, false);
    return g;
  }

  /** 낮은 자료 수납장: 나무 상판, 흰 몸통, 서류철과 화병 */
  function credenza(w: number, d: number) {
    const g = new THREE.Group();
    put(mesh(rbox(w, 86, d, 4), props.mat.lacquer), g, 0, 43, 0);
    put(mesh(rbox(w + 6, 6, d + 4, 2), props.mat.wood), g, 0, 89, 0);
    for (const sx of [-1, 1]) put(mesh(new THREE.BoxGeometry(3, 30, 3), props.mat.gold), g, sx * 8, 50, d / 2 + 2, false);
    ["#5b6f9a", "#c9b48c", "#8fb3a2", "#b4a8d6"].forEach((color, i) => put(mesh(rbox(10, 40, 32, 1.5), sharedStd(color, 0.6)), g, -w * 0.32 + i * 12, 112, 0));
    put(props.vase("sky", 36), g, w * 0.3, 92, 0, false);
    return g;
  }

  // ---------------------------------------------------------------- 4층 AI Agent Studio (4층 디자인 그림의 구역 소품)
  /** 구역 간판 글자 (4층 그림의 구역 이름) */
  const ZONE_SIGNS: Record<string, string> = {
    "sign-vault": "SECURE DATA VAULT",
    "sign-collab": "AGENT COLLABORATION HUB",
    "sign-tools": "TOOL & SYSTEM INTEGRATION LAB",
    "sign-sandbox": "AGENT SANDBOX & TESTING LAB",
    "sign-security": "SECURITY MONITORING CENTER",
    // 5층 Executive & Data Security
    "sign-strategy": "STRATEGY ROOM",
    "sign-command": "AI · DATA SECURITY COMMAND",
  };

  /** 지구본: 금빛 받침과 기울어진 하늘색 구 */
  function globe(k: number) {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(34 * k, 44 * k, 14 * k, 32), props.mat.wood), g, 0, 7 * k, 0);
    put(mesh(new THREE.CylinderGeometry(5 * k, 5 * k, 120 * k, 12), props.mat.gold), g, 0, 70 * k, 0);
    const ball = put(mesh(new THREE.SphereGeometry(58 * k, 32, 24), std("#8fb8ec", { roughness: 0.35 })), g, 0, 160 * k, 0);
    ball.rotation.z = 0.4;
    const ring = put(mesh(new THREE.TorusGeometry(66 * k, 3 * k, 8, 64), props.mat.gold), g, 0, 160 * k, 0, false);
    ring.rotation.set(Math.PI / 2, 0.4, 0);
    return g;
  }

  /** 서버 랙: 남색 몸통, 앞면 칸마다 하늘색 불빛 줄 */
  function serverRack(w: number, d: number) {
    const g = new THREE.Group();
    const h = 320;
    put(mesh(rbox(w, h, d, 6), std("#3c4a72", { roughness: 0.4, metalness: 0.3 })), g, 0, h / 2, 0);
    put(mesh(new THREE.BoxGeometry(w - 18, h - 30, 2), std("#26304f", { roughness: 0.3 })), g, 0, h / 2, d / 2 + 1, false);
    for (let i = 0; i < 9; i++) {
      put(mesh(new THREE.BoxGeometry(w - 40, 4, 2), glow(i % 3 === 0 ? "#9be7c4" : "#8fc6ff", 1.2)), g, 0, 34 + i * 30, d / 2 + 2.5, false);
      put(mesh(new THREE.BoxGeometry(6, 6, 2), glow(i % 2 ? "#ffd48a" : "#9be7c4", 1.5)), g, w / 2 - 22, 40 + i * 30, d / 2 + 2.5, false);
    }
    put(mesh(rbox(w + 6, 10, d + 6, 3), props.mat.gold), g, 0, h + 5, 0, false);
    return g;
  }

  /** 오케스트레이션 허브: 흰·금빛 둥근 단, 빛나는 고리, 그 위에 떠 있는 홀로그램 지구본 */
  function hubPlatform(w: number) {
    const g = new THREE.Group();
    const r = w / 2;
    put(mesh(new THREE.CylinderGeometry(r, r + 8, 26, 64), props.mat.lacquer), g, 0, 13, 0);
    put(mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.76, 22, 64), props.mat.lacquer), g, 0, 37, 0);
    put(mesh(new THREE.TorusGeometry(r * 0.9, 3, 8, 96), glow("#8fc6ff", 1.3)), g, 0, 27, 0, false).rotation.x = Math.PI / 2;
    put(mesh(new THREE.TorusGeometry(r * 0.74, 3, 8, 96), props.mat.gold), g, 0, 48, 0, false).rotation.x = Math.PI / 2;
    put(mesh(new THREE.CylinderGeometry(18, 26, 70, 24), props.mat.gold), g, 0, 83, 0);
    const R = Math.min(r * 0.42, 110);
    const sphere = new THREE.Group();
    put(mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshStandardMaterial({ color: "#cfe6ff", emissive: "#9fd0ff", emissiveIntensity: 0.5, transparent: true, opacity: 0.35, depthWrite: false })), sphere, 0, 0, 0, false);
    put(mesh(new THREE.SphereGeometry(R * 1.01, 18, 12), new THREE.MeshBasicMaterial({ color: "#f4fbff", wireframe: true, transparent: true, opacity: 0.45, toneMapped: false })), sphere, 0, 0, 0, false);
    const ringMat = new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0.85, toneMapped: false });
    put(mesh(new THREE.TorusGeometry(R * 1.5, 3, 8, 96), ringMat), sphere, 0, 0, 0, false).rotation.set(Math.PI / 2 - 0.35, 0, 0.2);
    put(mesh(new THREE.TorusGeometry(R * 1.3, 2, 8, 96), ringMat), sphere, 0, 0, 0, false).rotation.set(Math.PI / 2 + 0.5, 0.3, 0);
    put(glowSprite("#bfe2ff", R * 3, 0.3), sphere, 0, 0, 0, false);
    put(sphere, g, 0, 130 + R, 0, false);
    return g;
  }

  /** 시험용 캡슐: 둥근 받침 위 유리 캡슐과 안쪽 빛 */
  function capsule(w: number) {
    const g = new THREE.Group();
    const r = w * 0.36;
    put(mesh(new THREE.CylinderGeometry(r + 14, r + 20, 20, 40), props.mat.lacquer), g, 0, 10, 0);
    put(mesh(new THREE.TorusGeometry(r + 10, 2.5, 8, 64), glow("#9be7c4", 1.3)), g, 0, 21, 0, false).rotation.x = Math.PI / 2;
    put(mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 120, 20), glow("#b8f0da", 0.9)), g, 0, 20 + r + 75, 0, false);
    put(mesh(new THREE.CapsuleGeometry(r, 150, 8, 24), new THREE.MeshStandardMaterial({ color: "#cfeeff", emissive: "#bfe6ff", emissiveIntensity: 0.25, roughness: 0.05, transparent: true, opacity: 0.42, depthWrite: false })), g, 0, 20 + r + 75, 0, false);
    put(glowSprite("#b8f0da", r * 3, 0.35), g, 0, 110, 0, false);
    put(mesh(new THREE.CylinderGeometry(r + 6, r + 6, 16, 40), props.mat.gold), g, 0, 20 + 2 * r + 152, 0);
    return g;
  }

  /** 로봇 팔: 받침, 금빛 관절, 흰 팔 두 마디, 집게 */
  function robotArm(k: number) {
    const g = new THREE.Group();
    const white = props.mat.lacquer;
    put(mesh(new THREE.CylinderGeometry(40 * k, 52 * k, 30 * k, 32), std("#3c4a72", { roughness: 0.4 })), g, 0, 15 * k, 0);
    const lower = put(new THREE.Group(), g, 0, 30 * k, 0, false);
    lower.rotation.z = -0.35;
    put(mesh(new THREE.SphereGeometry(22 * k, 20, 16), props.mat.gold), lower, 0, 0, 0);
    put(mesh(rbox(30 * k, 150 * k, 30 * k, 10 * k), white), lower, 0, 75 * k, 0);
    const upper = put(new THREE.Group(), lower, 0, 150 * k, 0, false);
    upper.rotation.z = 1.4;
    put(mesh(new THREE.SphereGeometry(18 * k, 20, 16), props.mat.gold), upper, 0, 0, 0);
    put(mesh(rbox(24 * k, 120 * k, 24 * k, 8 * k), white), upper, 0, 60 * k, 0);
    for (const sx of [-1, 1]) put(mesh(new THREE.BoxGeometry(6 * k, 26 * k, 10 * k), std("#3c4a72")), upper, sx * 10 * k, 130 * k, 0);
    return g;
  }

  /** 모니터 벽: 남색 틀에 화면 여섯 장 (고리·연결망·자물쇠 모양의 장식 그림. 실제 상태가 없으므로 그래프·수치처럼 보이는 그림은 그리지 않는다) */
  function monitorWall(w: number, d: number) {
    const g = new THREE.Group();
    const h = 260;
    put(mesh(rbox(w, h, d * 0.4, 6), std("#2b3557", { roughness: 0.4 })), g, 0, 80 + h / 2, 0);
    for (const sx of [-1, 1]) put(mesh(rbox(16, 90, 16, 4), props.mat.gold), g, sx * (w / 2 - 30), 45, 0);
    const cw = (w - 40) / 3;
    const ch = (h - 30) / 2;
    for (let i = 0; i < 6; i++) {
      const tex = paint(192, 112, (c) => {
        c.fillStyle = "#14203f";
        c.fillRect(0, 0, 192, 112);
        c.strokeStyle = ["#8fc6ff", "#9be7c4", "#ffd48a"][i % 3];
        c.fillStyle = c.strokeStyle;
        c.lineWidth = 4;
        if (i % 3 === 0) {
          for (const r of [16, 28, 40]) {
            c.beginPath();
            c.arc(96, 56, r, 0, Math.PI * 2);
            c.stroke();
          }
        } else if (i % 3 === 1) {
          const pts: [number, number][] = [[30, 30], [80, 24], [140, 40], [56, 84], [118, 80], [168, 76]];
          c.lineWidth = 2;
          for (const [a, b] of [[0, 1], [1, 2], [0, 3], [3, 4], [4, 1], [4, 5], [2, 5]] as const) {
            c.beginPath();
            c.moveTo(pts[a][0], pts[a][1]);
            c.lineTo(pts[b][0], pts[b][1]);
            c.stroke();
          }
          for (const [x, y] of pts) {
            c.beginPath();
            c.arc(x, y, 5, 0, Math.PI * 2);
            c.fill();
          }
        } else {
          c.strokeRect(78, 52, 36, 32);
          c.beginPath();
          c.arc(96, 52, 13, Math.PI, 0);
          c.stroke();
        }
      });
      const x = -w / 2 + 20 + cw / 2 + (i % 3) * cw;
      const y = 80 + 15 + ch / 2 + (i < 3 ? ch : 0);
      put(mesh(new THREE.PlaneGeometry(cw - 10, ch - 10), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.3 })), g, x, y, (d * 0.4) / 2 + 1, false);
    }
    return g;
  }

  /** 출입 보안 키오스크: 가는 기둥과 자물쇠 화면 */
  function lockKiosk(k: number) {
    const g = new THREE.Group();
    put(mesh(rbox(54 * k, 170 * k, 34 * k, 10 * k), props.mat.lacquer), g, 0, 85 * k, 0);
    const tex = paint(96, 128, (c) => {
      c.fillStyle = "#1b2a4f";
      c.fillRect(0, 0, 96, 128);
      c.strokeStyle = "#9be7c4";
      c.lineWidth = 6;
      c.strokeRect(30, 58, 36, 32);
      c.beginPath();
      c.arc(48, 58, 13, Math.PI, 0);
      c.stroke();
    });
    put(mesh(new THREE.PlaneGeometry(40 * k, 54 * k), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.6 })), g, 0, 130 * k, 17.5 * k, false);
    put(mesh(new THREE.BoxGeometry(58 * k, 6 * k, 38 * k), props.mat.gold), g, 0, 172 * k, 0, false);
    return g;
  }

  /** 구역 간판: 금빛 기둥 둘과 남색 판의 흰 글자 */
  function zoneSign(text: string, w: number) {
    const g = new THREE.Group();
    const tex = paint(512, 80, (c) => {
      c.fillStyle = "#3d4f8a";
      c.beginPath();
      c.roundRect(2, 2, 508, 76, 20);
      c.fill();
      c.strokeStyle = "#f1d28a";
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = "#ffffff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 ${text.length > 24 ? 26 : 32}px ${SANS}`;
      c.fillText(text, 256, 42);
    });
    // 기둥 높이는 서버 랙·모니터 벽(약 340)보다 높게 두어 간판이 소품 위로 보이게 한다
    const ph = (w * 80) / 512;
    const post = 360;
    for (const sx of [-1, 1]) put(mesh(new THREE.CylinderGeometry(4, 4, post, 10), props.mat.gold), g, sx * (w / 2 - 10), post / 2, 0);
    put(mesh(new THREE.PlaneGeometry(w, ph), std("#ffffff", { map: tex, roughness: 0.6 })), g, 0, post + ph / 2, 0, false);
    return g;
  }

  // ---------------------------------------------------------------- 5층 Executive & Data Security
  /** 오너 집무 책상: 앞이 둥근 흰 래커 몸통, 남색 가죽 상판, 금빛 테, 앞면 명패 */
  function execDesk(w: number, d: number) {
    const g = new THREE.Group();
    const h = DESK_H;
    const shape = new THREE.Shape();
    const dd = d * 0.8;
    shape.moveTo(-w / 2, -dd / 2);
    shape.lineTo(w / 2, -dd / 2);
    shape.lineTo(w / 2, dd * 0.2);
    shape.quadraticCurveTo(0, dd * 0.9, -w / 2, dd * 0.2);
    shape.closePath();
    const body = put(mesh(new THREE.ExtrudeGeometry(shape, { depth: h - 14, bevelEnabled: false, curveSegments: 24 }), props.mat.lacquer), g, 0, h - 14, 0);
    body.rotation.x = Math.PI / 2;
    const top = put(mesh(new THREE.ExtrudeGeometry(shape, { depth: 8, bevelEnabled: true, bevelSize: 3, bevelThickness: 2, bevelSegments: 2, curveSegments: 24 }), props.mat.gold), g, 0, h - 4, 0);
    top.rotation.x = Math.PI / 2;
    const leather = put(mesh(new THREE.ShapeGeometry(shape, 24), sharedStd("#33427a", 0.55)), g, 0, h + 4.6, 0, false);
    leather.rotation.x = -Math.PI / 2;
    leather.scale.set(0.9, 0.84, 1);
    // 아래 금빛 띠 두 줄
    for (const y of [14, h - 26]) {
      const band = put(mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false, curveSegments: 24 }), props.mat.gold), g, 0, y, 0, false);
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.006, 1.012, 1);
    }
    // 앞면 명패 (남색 판, 금 글자)
    const plate = paint(256, 64, (c) => {
      c.fillStyle = "#2f3d72";
      c.beginPath();
      c.roundRect(2, 2, 252, 60, 12);
      c.fill();
      c.strokeStyle = "#f1d28a";
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = "#f6dc9c";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 30px ${SANS}`;
      c.letterSpacing = "8px";
      c.fillText("OWNER", 132, 34);
    });
    put(mesh(new THREE.PlaneGeometry(150, 37), std("#ffffff", { map: plate, roughness: 0.4 })), g, 0, h - 44, dd * 0.55 + 2, false);
    // 책상 위: 얇은 화면 하나(뒤쪽, 앞을 본다), 서류 받침, 펜 꽂이, 작은 지구본 장식
    put(mesh(rbox(150, 86, 6, 4), std("#dfe2ee", { metalness: 0.4, roughness: 0.3 })), g, 0, h + 62, -dd * 0.3);
    put(mesh(new THREE.PlaneGeometry(138, 74), glow("#cdd8ff", 0.8)), g, 0, h + 62, -dd * 0.3 + 3.5, false);
    put(mesh(new THREE.CylinderGeometry(4, 4, 18, 8), props.mat.gold), g, 0, h + 12, -dd * 0.3, false);
    put(mesh(new THREE.BoxGeometry(70, 3, 50), props.mat.paper), g, -w * 0.28, h + 6, 0, false);
    put(mesh(new THREE.CylinderGeometry(9, 9, 24, 12), props.mat.gold), g, w * 0.3, h + 12, -6, false);
    put(props.vase("white", 28), g, w * 0.38, h + 4, -dd * 0.2, false);
    return g;
  }

  /** 오너 집무 의자: 높은 남색 등받이와 금빛 테, 좌판 높이는 사무 의자와 같다 (앉은 표시가 같은 높이를 쓴다) */
  function execChair(k: number) {
    const g = new THREE.Group();
    const navy = sharedStd("#34437c", 0.62);
    const shell = sharedStd("#f7f5fb", 0.35);
    const sw = 150 * k;
    const sd = 120 * k;
    put(mesh(rbox(sw, 10, sd, 4), shell), g, 0, CHAIR_SEAT - 9, 0);
    put(mesh(rbox(sw * 0.96, 18, sd * 0.96, 8), navy), g, 0, CHAIR_SEAT + 2, 0);
    // 높은 등받이: 흰 셸, 남색 쿠션, 금빛 테두리, 위쪽 둥근 금장식
    const bh = 190;
    const back = put(mesh(rbox(sw * 1.02, bh, 12, 10), shell), g, 0, CHAIR_SEAT + bh / 2 + 6, -sd / 2 + 2);
    back.rotation.x = -0.08;
    const pad = put(mesh(rbox(sw * 0.86, bh - 26, 12, 10), navy), g, 0, CHAIR_SEAT + bh / 2 + 6, -sd / 2 + 12);
    pad.rotation.x = -0.08;
    const rim = put(mesh(rbox(sw * 1.06, 8, 16, 3), props.mat.gold), g, 0, CHAIR_SEAT + bh + 8, -sd / 2 - 4);
    rim.rotation.x = -0.08;
    put(mesh(new THREE.SphereGeometry(12, 16, 12), props.mat.gold), g, 0, CHAIR_SEAT + bh + 22, -sd / 2 - 6);
    for (const sx of [-1, 1]) {
      put(mesh(new THREE.CylinderGeometry(4, 4, bh, 8), props.mat.gold), g, sx * sw * 0.51, CHAIR_SEAT + bh / 2 + 6, -sd / 2 - 2, false);
      // 팔걸이
      put(mesh(rbox(16, 30, sd * 0.8, 5), shell), g, sx * (sw / 2 + 6), CHAIR_SEAT + 14, -4);
      put(mesh(rbox(18, 8, sd * 0.84, 3), props.mat.gold), g, sx * (sw / 2 + 6), CHAIR_SEAT + 32, -4, false);
    }
    put(mesh(new THREE.CylinderGeometry(6, 6, CHAIR_SEAT - 14, 10), props.mat.gold), g, 0, (CHAIR_SEAT - 14) / 2 + 6, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leg = put(mesh(new THREE.BoxGeometry(44, 6, 9), props.mat.gold), g, Math.cos(a) * 20, 8, Math.sin(a) * 20);
      leg.rotation.y = -a;
      put(mesh(wheel, sharedStd("#4b4f6b", 0.5)), g, Math.cos(a) * 40, 4.5, Math.sin(a) * 40, false);
    }
    return g;
  }

  /** 관제 화면 벽: 곡선으로 놓인 화면 세 장과 금속 틀, 위아래 보라빛 띠. 화면은 도형만 그린다 (수치·경보 없음) */
  function commandWall(w: number) {
    const g = new THREE.Group();
    const h = 250;
    const sw = w / 3;
    const arts: ((c: CanvasRenderingContext2D) => void)[] = [
      // 겹친 고리와 방패 윤곽
      (c) => {
        c.strokeStyle = "#a9b4ff";
        c.lineWidth = 3;
        for (const r of [30, 52, 74]) {
          c.beginPath();
          c.arc(128, 80, r, 0, Math.PI * 2);
          c.stroke();
        }
        c.strokeStyle = "#ffd98f";
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(128, 50);
        c.lineTo(152, 60);
        c.quadraticCurveTo(150, 98, 128, 112);
        c.quadraticCurveTo(106, 98, 104, 60);
        c.closePath();
        c.stroke();
      },
      // 점과 선으로 이은 연결망
      (c) => {
        const pts: [number, number][] = [[40, 40], [96, 30], [150, 54], [212, 36], [60, 104], [128, 92], [196, 116], [230, 84]];
        c.strokeStyle = "rgba(169,180,255,0.75)";
        c.lineWidth = 2;
        for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 2], [5, 6], [6, 7], [3, 7], [1, 5]] as const) {
          c.beginPath();
          c.moveTo(pts[a][0], pts[a][1]);
          c.lineTo(pts[b][0], pts[b][1]);
          c.stroke();
        }
        pts.forEach(([x, y], i) => {
          c.fillStyle = i % 3 === 0 ? "#ffd98f" : "#c9b8ff";
          c.beginPath();
          c.arc(x, y, 6, 0, Math.PI * 2);
          c.fill();
        });
      },
      // 자물쇠와 격자
      (c) => {
        c.strokeStyle = "rgba(169,180,255,0.35)";
        c.lineWidth = 1;
        for (let x = 16; x < 256; x += 24) {
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, 160);
          c.stroke();
        }
        for (let y = 16; y < 160; y += 24) {
          c.beginPath();
          c.moveTo(0, y);
          c.lineTo(256, y);
          c.stroke();
        }
        c.strokeStyle = "#ffd98f";
        c.lineWidth = 6;
        c.strokeRect(104, 74, 48, 40);
        c.beginPath();
        c.arc(128, 74, 17, Math.PI, 0);
        c.stroke();
      },
    ];
    const metal = std("#c9cbe0", { metalness: 0.6, roughness: 0.28 });
    const frame = std("#2a3263", { roughness: 0.4, metalness: 0.3 });
    const neon = glow("#b49cff", 1.4);
    arts.forEach((draw, i) => {
      // 반지름 1.4칸의 호 위에 화면 너비만큼 띄워 세운다 (2·asin(1/2.8) ≈ 0.73)
      const a = (i - 1) * 0.74;
      const s = put(new THREE.Group(), g, Math.sin(a) * sw * 1.4, 0, -Math.cos(a) * sw * 1.4 + sw * 1.4, false);
      s.rotation.y = -a;
      put(mesh(rbox(sw, h + 24, 18, 8), frame), s, 0, 90 + h / 2, -6);
      put(mesh(rbox(sw + 12, 8, 24, 3), metal), s, 0, 90 + h + 16, -6, false);
      put(mesh(new THREE.BoxGeometry(sw - 20, 3, 3), neon), s, 0, 90 + h + 24, 6, false);
      put(mesh(new THREE.BoxGeometry(sw - 20, 3, 3), neon), s, 0, 86, 6, false);
      const tex = paint(256, 160, (c) => {
        const q = c.createLinearGradient(0, 0, 0, 160);
        q.addColorStop(0, "#1e2756");
        q.addColorStop(1, "#2c2a6a");
        c.fillStyle = q;
        c.fillRect(0, 0, 256, 160);
        draw(c);
      });
      put(mesh(new THREE.PlaneGeometry(sw - 22, h - 6), std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.65, roughness: 0.3 })), s, 0, 90 + h / 2, 3.5, false);
      put(mesh(rbox(26, 92, 26, 6), metal), s, 0, 46, -6);
    });
    return g;
  }

  /** 5층 안내판: 공식 심볼과 층 이름 */
  const execSign = (w: number, k: number) =>
    standBoard(w, k, (c, cw, ch) => {
      skyFill(c, cw, ch, "#fffdf8", "#f3ecdf");
      c.strokeStyle = "#e3b54f";
      c.lineWidth = Math.max(3, ch * 0.02);
      c.strokeRect(ch * 0.04, ch * 0.04, cw - ch * 0.08, ch - ch * 0.08);
      const r = ch * 0.2;
      if (symbolImg) c.drawImage(symbolImg, cw / 2 - r, ch * 0.08, r * 2, r * 2);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#33427a";
      c.font = `800 ${Math.round(ch * 0.2)}px ${SANS}`;
      c.fillText("5F", cw / 2, ch * 0.6);
      c.fillStyle = "#b8935a";
      c.font = `700 ${Math.round(Math.min(ch * 0.075, cw * 0.05))}px ${SANS}`;
      c.fillText("EXECUTIVE & DATA SECURITY", cw / 2, ch * 0.78);
      c.fillStyle = "#7d7590";
      c.font = `600 ${Math.round(Math.min(ch * 0.06, cw * 0.045))}px ${SANS}`;
      c.fillText("TIDEQUUS HEADQUARTERS", cw / 2, ch * 0.89);
    });

  for (const [name, x, y, k] of furniture) {
    const m = /^(.*?)(?:-(rose|peach|mint|navy|lavender))?$/.exec(name);
    const kind = m?.[1] ?? name;
    const tone = TONES[m?.[2] ?? ""] ?? { main: "#8ea6f6", soft: "#c3cfff" };
    const [fw, fd] = FOOTPRINT[kind] ?? [100, 40];
    const w = fw * k;
    const d = fd * k * DEPTH;
    let g: THREE.Group;
    if (kind === "sofa") g = sofa(w, d, k, tone, 2);
    else if (kind === "armchair") g = sofa(w, d, k, tone, 1);
    else if (kind === "tea-table") g = teaTable(w, d, k, tone === TONES.rose ? ["#f7a8c8", "#f3c2d6"] : ["#9fc0ff", "#c9b5f5"]);
    else if (kind === "reception") g = reception(w, d, k);
    else if (kind === "statue-yongi") g = statue(w, k, yongiImg);
    else if (kind === "statue-mari") g = statue(w, k, mariImg);
    else if (kind === "plant") g = props.bigPlant(Math.round(250 + 160 * k), "palm");
    else if (kind === "cloud-lamp") g = cloudLamp(k);
    else if (kind === "desk") g = desk(w, d, tone);
    else if (kind === "office-chair") g = officeChair(k, tone);
    else if (kind === "round-table") g = roundTable(w, d, tone);
    else if (kind === "bookcase") g = props.bookcase(w, 450 * k, Math.round(x));
    else if (kind === "career-board") g = careerBoard(w, k);
    else if (kind === "portfolio-stand") g = portfolioStand(w, k);
    else if (kind === "pouf") g = props.pouf(tone === TONES.rose ? "rose" : tone === TONES.navy ? "navy" : "sky", 34 * Math.max(1, k / 0.8));
    else if (kind === "display-table") g = displayTable(w, d);
    else if (kind === "work-desk") g = workDesk(w, d, tone);
    else if (kind === "cabinet") g = cabinet(w, d, tone);
    else if (kind === "doc-table") g = docTable(w, d, tone);
    else if (kind === "meeting-table") g = meetingTable(w, d);
    else if (kind === "credenza") g = credenza(w, d);
    else if (kind === "globe") g = globe(k);
    else if (kind === "server-rack") g = serverRack(w, d);
    else if (kind === "hub-platform") g = hubPlatform(w);
    else if (kind === "capsule") g = capsule(w);
    else if (kind === "robot-arm") g = robotArm(k);
    else if (kind === "monitor-wall") g = monitorWall(w, d);
    else if (kind === "lock-kiosk") g = lockKiosk(k);
    else if (kind === "exec-desk") g = execDesk(w, d);
    else if (kind === "exec-chair") g = execChair(k);
    else if (kind === "command-wall") g = commandWall(w);
    else if (kind === "sign-5f") g = execSign(w, k);
    else if (ZONE_SIGNS[kind]) g = zoneSign(ZONE_SIGNS[kind], w);
    else if (kind === "visitor-chair") {
      // 손님 의자: 책상 쪽(뒤)을 보고 놓인다
      g = props.loungeChair(toneFabric(tone));
      g.scale.setScalar(0.82);
      g.rotation.y = Math.PI;
    } else if (kind === "meeting-chair" || kind === "meeting-chair-front") {
      g = officeChair(0.5, TONES[""] ?? tone);
      if (kind === "meeting-chair-front") g.rotation.y = Math.PI;
    }
    else {
      g = new THREE.Group();
      put(mesh(rbox(w, 160 * k, d, 12 * k), std(tone.soft)), g, 0, 80 * k, 0);
    }
    // 움직이지 않는 가구는 재질별로 판을 합쳐 그리기 호출을 줄인다 (누를 때는 그룹의 footY를 쓴다)
    bakeStatic(g);
    g.userData = { footY: y };
    put(g, furnitureRoot, x, 0, zOf(y) - d / 2, false);
  }
  return furnitureRoot;
}
