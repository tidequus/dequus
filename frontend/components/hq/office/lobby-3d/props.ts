/**
 * 3D 층 화면의 장식 가구·소품: 라운지 체어, 푸프, 커피·사이드 테이블, 조명, 화병, 책, 대형 화분, 장식장, 콘솔, 파티션, 액자.
 * 모두 앉거나 부딪히는 대상이 아니다(앉는 자리는 층 배치의 가구만). 원점은 바닥 가운데, 앞은 +z.
 * 재질과 자주 쓰는 도형은 장면마다 한 번만 만들어 함께 쓴다.
 */
import * as THREE from "three";

import { archFrameGeometry } from "./architecture";
import { SANS, drawSky } from "./canvas-art";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { mesh, put, std, type Kit } from "./kit";

interface PropOptions {
  paint: Kit["paint"];
  glowSprite: Kit["glowSprite"];
}

/** 소파 천 색 (벨벳) */
export type Fabric = "rose" | "sky" | "lavender" | "cream" | "navy" | "mint";
const FABRIC: Record<Fabric, string> = {
  rose: "#f2a7c6",
  sky: "#9dbcf7",
  lavender: "#bba6f2",
  cream: "#f6ead8",
  navy: "#6d79d6",
  mint: "#93d8bd",
};

/** 바깥으로 휘는 잎 한 장 (길이 1, 폭 1) */
export function leafGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1, 2, 8);
  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const v = pos.getY(i) + 0.5;
      const width = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.03)), 0.8) * 0.5;
      pos.setXYZ(i, pos.getX(i) * 2 * width, v, -0.42 * v * v + Math.abs(pos.getX(i)) * 0.18);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** 모서리가 둥근 상자 (작은 소품이 많으므로 분할을 적게 한다) */
const rbox = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.max(0.5, Math.min(r, w / 2 - 0.1, h / 2 - 0.1, d / 2 - 0.1)));

/** 열린 원통 조각의 안쪽 면: 좌우를 뒤집어 안쪽에서 보이게 하고, 빛 계산용 방향도 안쪽으로 돌린다 */
function innerShell(geo: THREE.BufferGeometry) {
  geo.scale(-1, 1, 1);
  const n = geo.getAttribute("normal");
  if (n) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return geo;
}

/** 돌림판 도형: [반지름, 높이] 점들을 세로축으로 돌린다 */
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);

export function createProps({ paint, glowSprite }: PropOptions) {
  // ------------------------------------------------------------ 재질
  const marbleTex = paint(512, 512, (c) => {
    c.fillStyle = "#f7f4f1";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 22; i++) {
      c.strokeStyle = i % 11 === 0 ? "rgba(200,170,120,0.4)" : `rgba(136,130,138,${0.1 + (i % 4) * 0.045})`;
      c.lineWidth = i % 5 === 0 ? 1.5 : 1 + (i % 3);
      c.beginPath();
      let x = (i * 61) % 512;
      let y = 0;
      c.moveTo(x, y);
      while (y < 512) {
        y += 22;
        x += Math.sin(i * 1.7 + y * 0.03) * 14 + ((i % 3) - 1) * 6;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  marbleTex.wrapS = THREE.RepeatWrapping;
  marbleTex.wrapT = THREE.RepeatWrapping;
  const woodTex = paint(256, 256, (c) => {
    c.fillStyle = "#e2c29b";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(150,105,70,${0.08 + (i % 5) * 0.03})`;
      c.lineWidth = 1 + (i % 3);
      c.beginPath();
      const y0 = i * 6.4;
      c.moveTo(0, y0);
      c.bezierCurveTo(80, y0 + Math.sin(i) * 6, 170, y0 - Math.cos(i) * 6, 256, y0 + 2);
      c.stroke();
    }
  });
  woodTex.wrapS = THREE.RepeatWrapping;
  woodTex.wrapT = THREE.RepeatWrapping;

  const mat = {
    marble: std("#ffffff", { map: marbleTex, roughness: 0.16, metalness: 0.02 }),
    wood: std("#ffffff", { map: woodTex, roughness: 0.45 }),
    gold: std("#e3bd72", { metalness: 0.85, roughness: 0.3 }),
    lacquer: std("#fffdfa", { roughness: 0.25 }),
    lacquerLav: std("#e9e1fb", { roughness: 0.3 }),
    ceramic: std("#ffffff", { roughness: 0.12 }),
    ceramicSky: std("#bcd3fb", { roughness: 0.14 }),
    ceramicRose: std("#f7c3d7", { roughness: 0.14 }),
    glass: new THREE.MeshStandardMaterial({ color: "#e8f3ff", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, envMapIntensity: 1.5 }),
    shade: std("#fff6e6", { emissive: "#ffe2b0", emissiveIntensity: 0.55, roughness: 0.8, side: THREE.DoubleSide }),
    bulb: new THREE.MeshBasicMaterial({ color: "#fff3d6", toneMapped: false }),
    soil: std("#7d5c48", { roughness: 1 }),
    stem: std("#5d9c5a", { roughness: 0.7 }),
    leaves: [std("#5f9f61", { roughness: 0.6, side: THREE.DoubleSide }), std("#3f8150", { roughness: 0.6, side: THREE.DoubleSide }), std("#7cad6b", { roughness: 0.6, side: THREE.DoubleSide })],
    screen: new THREE.MeshStandardMaterial({ color: "#bcd6ff", emissive: "#a9c8ff", emissiveIntensity: 0.9, roughness: 0.2 }),
    dark: std("#4a4f6e", { roughness: 0.4, metalness: 0.3 }),
    paper: std("#fbf8f1", { roughness: 0.9 }),
  };
  const velvet = new Map<string, THREE.MeshPhysicalMaterial>();
  const fabric = (f: Fabric | string) => {
    const color = FABRIC[f as Fabric] ?? f;
    let m = velvet.get(color);
    if (!m) {
      m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.4 });
      velvet.set(color, m);
    }
    return m;
  };
  const bookColors = ["#7d8ef0", "#f3a6c6", "#9fd3f5", "#c9b5f5", "#ffd38a", "#8fd3b6", "#f7c0a6", "#ffffff"].map((c) => std(c, { roughness: 0.7 }));
  const flowerColors = ["#ffd1e3", "#ffffff", "#f7a8c8", "#cdb8ff", "#ffe3a3"].map((c) => std(c, { roughness: 0.6 }));

  // ------------------------------------------------------------ 함께 쓰는 도형
  const leaf = leafGeometry();
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const taperLeg = new THREE.CylinderGeometry(2.6, 1.6, 1, 10);
  taperLeg.translate(0, 0.5, 0);
  const rod = new THREE.CylinderGeometry(1, 1, 1, 8);
  rod.translate(0, 0.5, 0);

  /** 끝이 가늘어지는 금빛 다리 (아래 끝이 원점) */
  function leg(parent: THREE.Object3D, x: number, z: number, h: number, w = 1) {
    const l = put(mesh(taperLeg, mat.gold), parent, x, 0, z);
    l.scale.set(w * 1.6, h, w * 1.6);
    return l;
  }
  function bar(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material = mat.gold) {
    const d = new THREE.Vector3().subVectors(b, a);
    const o = put(mesh(rod, m), parent, a.x, a.y, a.z, false);
    o.scale.set(r, d.length(), r);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return o;
  }

  // ------------------------------------------------------------ 앉는 가구 모양 (장식)
  /** 등이 둥근 1인 라운지 체어: 둥근 등판, 두툼한 방석, 금빛 다리 */
  function loungeChair(f: Fabric = "cream") {
    const g = new THREE.Group();
    const cloth = fabric(f);
    for (const [x, z] of [[-40, -36], [40, -36], [-40, 36], [40, 36]] as const) leg(g, x, z, 26);
    put(mesh(rbox(112, 26, 100, 10), cloth), g, 0, 38, 0);
    put(mesh(rbox(98, 20, 82, 9), fabric("cream")), g, 0, 60, 6);
    // 둥근 등판: 뒤쪽 반원통(바깥 면 + 안쪽 면) + 위 둥근 테
    put(mesh(new THREE.CylinderGeometry(58, 54, 78, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76), cloth), g, 0, 88, -2);
    put(mesh(innerShell(new THREE.CylinderGeometry(51, 47, 76, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76)), cloth), g, 0, 88, -2);
    const rim = put(mesh(new THREE.TorusGeometry(54.5, 7, 8, 28, Math.PI * 0.76), cloth), g, 0, 127, -2);
    rim.rotation.set(Math.PI / 2, 0, -Math.PI * 0.88);
    // 쿠션
    const pillow = put(mesh(rbox(46, 36, 14, 7), fabric("cream")), g, 0, 92, -28);
    pillow.rotation.x = -0.2;
    return g;
  }

  /** 장식 소파 (2~3인): 등받이, 팔걸이, 방석, 쿠션, 금빛 다리 */
  function sofa(w: number, f: Fabric) {
    const g = new THREE.Group();
    const cloth = fabric(f);
    const d = 110;
    for (const x of [-w / 2 + 16, w / 2 - 16]) for (const z of [-d / 2 + 14, d / 2 - 14]) leg(g, x, z, 22);
    put(mesh(rbox(w, 34, d, 12), cloth), g, 0, 38, 0);
    const seats = Math.max(2, Math.round(w / 110));
    const sw = (w - 56) / seats;
    for (let i = 0; i < seats; i++) put(mesh(rbox(sw - 4, 20, d - 34, 9), cloth), g, -w / 2 + 28 + sw * (i + 0.5), 64, 8);
    put(mesh(rbox(w - 20, 70, 24, 12), cloth), g, 0, 92, -d / 2 + 14);
    for (const s of [-1, 1]) put(mesh(rbox(26, 56, d, 12), cloth), g, s * (w / 2 - 13), 72, 0);
    const pillows = [fabric("cream"), fabric(f === "cream" ? "rose" : "cream")];
    for (let i = 0; i < seats; i++) {
      const p = put(mesh(rbox(40, 36, 12, 7), pillows[i % 2] ?? cloth), g, -w / 2 + 28 + sw * (i + 0.5) + (i % 2 ? 6 : -6), 86, -d / 2 + 34);
      p.rotation.set(-0.25, (i % 2 ? -1 : 1) * 0.15, (i % 2 ? 1 : -1) * 0.08);
    }
    return g;
  }

  /** 둥근 푸프: 부드러운 원통에 가운데 단추, 금빛 받침 */
  function pouf(f: Fabric = "rose", r = 34) {
    const g = new THREE.Group();
    put(mesh(lathe([[0, 0], [r * 0.9, 0], [r, 6], [r * 1.03, 24], [r, 42], [r * 0.82, 50], [0, 52]], 32), fabric(f)), g, 0, 4, 0);
    put(mesh(new THREE.TorusGeometry(r * 0.88, 2, 6, 32), mat.gold), g, 0, 4, 0).rotation.x = Math.PI / 2;
    const b = put(mesh(sphere, fabric(f)), g, 0, 56, 0);
    b.scale.set(4, 2, 4);
    return g;
  }

  // ------------------------------------------------------------ 테이블
  /** 원형 커피 테이블: 대리석 상판, 금빛 테, 모래시계 모양 받침 */
  function coffeeTable(r = 62) {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(r, r, 7, 48), mat.marble), g, 0, 58, 0);
    put(mesh(new THREE.TorusGeometry(r, 2.4, 6, 48), mat.gold), g, 0, 58, 0).rotation.x = Math.PI / 2;
    put(mesh(lathe([[r * 0.42, 0], [r * 0.46, 4], [r * 0.16, 28], [r * 0.12, 30], [r * 0.16, 32], [r * 0.4, 54], [0, 54]]), mat.gold), g, 0, 0, 0);
    return g;
  }

  /** 사각 유리 커피 테이블: 유리 상판, 금빛 틀, 아래 대리석 선반 */
  function glassTable(w = 170, d = 84) {
    const g = new THREE.Group();
    const h = 56;
    put(mesh(new THREE.BoxGeometry(w, 4, d), mat.glass), g, 0, h, 0, false);
    put(mesh(new THREE.BoxGeometry(w - 16, 5, d - 16), mat.marble), g, 0, 14, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) bar(g, new THREE.Vector3(sx * (w / 2 - 4), 0, sz * (d / 2 - 4)), new THREE.Vector3(sx * (w / 2 - 4), h, sz * (d / 2 - 4)), 1.8);
      bar(g, new THREE.Vector3(sx * (w / 2 - 4), h - 2, -d / 2 + 4), new THREE.Vector3(sx * (w / 2 - 4), h - 2, d / 2 - 4), 1.6);
    }
    for (const sz of [-1, 1]) bar(g, new THREE.Vector3(-w / 2 + 4, h - 2, sz * (d / 2 - 4)), new THREE.Vector3(w / 2 - 4, h - 2, sz * (d / 2 - 4)), 1.6);
    return g;
  }

  /** 작은 사이드 테이블: 대리석 원판, 금빛 세 다리 */
  function sideTable(top: "marble" | "wood" = "marble") {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(28, 28, 5, 32), top === "marble" ? mat.marble : mat.wood), g, 0, 76, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      bar(g, new THREE.Vector3(Math.cos(a) * 20, 0, Math.sin(a) * 20), new THREE.Vector3(Math.cos(a) * 8, 74, Math.sin(a) * 8), 1.8);
    }
    put(mesh(new THREE.TorusGeometry(15, 1.4, 6, 24), mat.gold), g, 0, 30, 0).rotation.x = Math.PI / 2;
    return g;
  }

  /** 긴 도서관 테이블 (원목 상판, 흰 다리) */
  function libraryTable(w = 300, d = 110) {
    const g = new THREE.Group();
    put(mesh(rbox(w, 8, d, 3), mat.wood), g, 0, 92, 0);
    for (const sx of [-1, 1]) {
      put(mesh(rbox(12, 88, d - 20, 4), mat.lacquer), g, sx * (w / 2 - 20), 44, 0);
      put(mesh(rbox(12, 6, d - 10, 3), mat.gold), g, sx * (w / 2 - 20), 3, 0);
    }
    put(mesh(new THREE.BoxGeometry(w - 50, 10, 6), mat.lacquer), g, 0, 70, 0);
    return g;
  }

  /** 등받이 의자 (원목 다리, 천 방석·등판) */
  function sideChair(f: Fabric = "sky") {
    const g = new THREE.Group();
    for (const [x, z] of [[-20, -18], [20, -18], [-20, 18], [20, 18]] as const) put(mesh(rod, mat.wood), g, x, 0, z).scale.set(2.6, 58, 2.6);
    put(mesh(rbox(54, 10, 50, 4), fabric(f)), g, 0, 62, 0);
    put(mesh(rbox(50, 50, 8, 4), fabric(f)), g, 0, 98, -22);
    for (const x of [-20, 20]) put(mesh(rod, mat.wood), g, x, 62, -24).scale.set(2.4, 36, 2.4);
    return g;
  }

  // ------------------------------------------------------------ 조명
  /** 플로어 램프: 금빛 받침·기둥, 크림색 갓, 은은한 빛 */
  function floorLamp(h = 230) {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(24, 27, 5, 28), mat.gold), g, 0, 2.5, 0);
    put(mesh(rod, mat.gold), g, 0, 5, 0).scale.set(2.4, h - 40, 2.4);
    put(mesh(new THREE.CylinderGeometry(26, 36, 44, 28, 1, true), mat.shade), g, 0, h - 18, 0);
    const b = put(mesh(sphere, mat.bulb), g, 0, h - 24, 0, false);
    b.scale.setScalar(9);
    put(glowSprite("#ffe3b0", 190, 0.4), g, 0, h - 20, 0, false);
    return g;
  }

  /** 탁상 램프: 유광 도자기 받침, 작은 갓 */
  function tableLamp(color: "sky" | "rose" | "white" = "white") {
    const g = new THREE.Group();
    const c = color === "sky" ? mat.ceramicSky : color === "rose" ? mat.ceramicRose : mat.ceramic;
    put(mesh(lathe([[0, 0], [9, 0], [14, 6], [15, 18], [10, 30], [4, 34], [3, 44], [0, 44]], 20), c), g, 0, 0, 0);
    put(mesh(new THREE.CylinderGeometry(12, 19, 22, 20, 1, true), mat.shade), g, 0, 52, 0);
    put(glowSprite("#ffe3b0", 80, 0.35), g, 0, 50, 0, false);
    return g;
  }

  /** 책상 스탠드: 금빛 받침과 꺾인 팔, 작은 갓 */
  function deskLamp() {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(9, 10, 3, 18), mat.gold), g, 0, 1.5, 0);
    const a = new THREE.Vector3(0, 3, 0);
    const b = new THREE.Vector3(-4, 34, -6);
    const c = new THREE.Vector3(10, 46, 4);
    bar(g, a, b, 1.4);
    bar(g, b, c, 1.4);
    const shade = put(mesh(new THREE.ConeGeometry(9, 14, 16, 1, true), mat.shade), g, c.x + 3, c.y - 4, c.z + 2);
    shade.rotation.z = -0.5;
    put(glowSprite("#fff0c8", 46, 0.35), g, c.x + 5, c.y - 10, c.z + 3, false);
    return g;
  }

  // ------------------------------------------------------------ 작은 소품
  /** 유광 화병과 꽃 */
  function vase(color: "sky" | "rose" | "white" = "white", h = 34) {
    const g = new THREE.Group();
    const c = color === "sky" ? mat.ceramicSky : color === "rose" ? mat.ceramicRose : mat.ceramic;
    const s = h / 34;
    put(mesh(lathe([[0, 0], [7 * s, 0], [11 * s, 8 * s], [12 * s, 18 * s], [7 * s, 30 * s], [6 * s, 34 * s], [0, 34 * s]], 20), c), g, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      const top = new THREE.Vector3(Math.cos(a) * 10 * s, (44 + (i % 3) * 7) * s, Math.sin(a) * 8 * s);
      bar(g, new THREE.Vector3(0, 30 * s, 0), top, 0.7, mat.stem);
      const fl = put(mesh(sphere, flowerColors[i % flowerColors.length] ?? mat.ceramic), g, top.x, top.y, top.z, false);
      fl.scale.setScalar((5 + (i % 2) * 2) * s);
    }
    return g;
  }

  /** 쌓아 둔 책 */
  function books(n = 3, seed = 0) {
    const g = new THREE.Group();
    let y = 0;
    for (let i = 0; i < n; i++) {
      const h = 5 + ((i + seed) % 3) * 1.5;
      const b = put(mesh(new THREE.BoxGeometry(38 - (i % 2) * 4, h, 28 - (i % 3) * 2), bookColors[(i * 3 + seed) % bookColors.length] ?? mat.paper), g, ((i + seed) % 2) * 2, y + h / 2, 0);
      b.rotation.y = ((i * 7 + seed) % 5) * 0.07 - 0.14;
      y += h;
    }
    return g;
  }

  /** 노트북 (열린 상태, 화면이 앞(-z 쪽에서 +z를 본다)) */
  function laptop() {
    const g = new THREE.Group();
    put(mesh(rbox(40, 2.5, 28, 1), std("#d9dbe8", { metalness: 0.5, roughness: 0.3 })), g, 0, 1.2, 0);
    const lid = put(mesh(rbox(40, 27, 2, 1), std("#d9dbe8", { metalness: 0.5, roughness: 0.3 })), g, 0, 14, -14);
    lid.rotation.x = -0.25;
    const s = put(mesh(new THREE.PlaneGeometry(36, 23), mat.screen), g, 0, 14, -12.7, false);
    s.rotation.x = -0.25;
    return g;
  }

  /** 트로피·크리스털 같은 전시물 */
  function trophy() {
    const g = new THREE.Group();
    put(mesh(rbox(18, 6, 18, 2), mat.lacquer), g, 0, 3, 0);
    put(mesh(lathe([[5, 0], [2, 6], [2, 12], [9, 18], [10, 28], [0, 28]], 18), mat.gold), g, 0, 6, 0);
    return g;
  }
  function crystal(color = "#cfe3ff") {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(10, 12, 6, 18), mat.gold), g, 0, 3, 0);
    const c = put(mesh(new THREE.OctahedronGeometry(12, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 })), g, 0, 22, 0);
    c.scale.y = 1.5;
    return g;
  }
  /** 금빛 고리가 도는 행성 조각 (장식용) */
  function orbitSculpture(r = 24) {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.6, 8, 24), mat.lacquer), g, 0, 4, 0);
    put(mesh(sphere, mat.ceramicSky), g, 0, 8 + r, 0).scale.setScalar(r * 0.7);
    const ring = put(mesh(new THREE.TorusGeometry(r, 1.6, 8, 40), mat.gold), g, 0, 8 + r, 0);
    ring.rotation.set(Math.PI / 2 - 0.4, 0, 0.3);
    return g;
  }

  // ------------------------------------------------------------ 큰 화분
  /** 대형 화분: 유광 도자기 화분과 금빛 테, 줄기와 층층이 난 큰 잎 */
  function bigPlant(h = 300, style: "fig" | "palm" = "fig", pot: "white" | "sky" | "rose" = "white") {
    const g = new THREE.Group();
    const potMat = pot === "sky" ? mat.ceramicSky : pot === "rose" ? mat.ceramicRose : mat.ceramic;
    const ph = Math.min(90, h * 0.3);
    put(mesh(lathe([[0, 0], [26, 0], [34, 8], [40, ph * 0.6], [38, ph], [0, ph]], 28), potMat), g, 0, 0, 0);
    put(mesh(new THREE.TorusGeometry(38, 2.4, 6, 28), mat.gold), g, 0, ph, 0).rotation.x = Math.PI / 2;
    put(mesh(new THREE.CylinderGeometry(36, 36, 3, 24), mat.soil), g, 0, ph - 4, 0);
    if (style === "fig") {
      put(mesh(rod, std("#8b6b52")), g, 0, ph, 0).scale.set(4, h - ph - 40, 4);
      for (let i = 0; i < 26; i++) {
        const y = ph + 30 + (i / 26) * (h - ph - 30);
        const a = i * 2.39;
        const l = put(mesh(leaf, mat.leaves[i % 3] ?? mat.stem), g, Math.cos(a) * 6, y, Math.sin(a) * 6);
        const s = 52 - (i / 26) * 18;
        l.scale.set(s * 0.8, s, s);
        l.rotation.set(0, -a + Math.PI / 2, 0);
        l.rotateX(-0.9 - (i % 3) * 0.2);
      }
    } else {
      // 아레카 야자: 화분에서 솟아 활처럼 휘는 잎줄기마다 양옆으로 가는 잎이 늘어진다
      const up = new THREE.Vector3(0, 1, 0);
      const fronds = 9;
      for (let f = 0; f < fronds; f++) {
        const a = f * 2.39;
        const reach = (h - ph) * (0.62 + (f % 3) * 0.12);
        const lift = (h - ph) * (0.95 - (f % 3) * 0.16);
        const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const point = (u: number) => dir.clone().multiplyScalar(reach * u).setY(ph + lift * (1.25 * u - 0.75 * u * u));
        const stemMat = mat.leaves[f % 3] ?? mat.stem;
        const steps = 5;
        for (let i = 0; i < steps; i++) {
          const p0 = point(i / steps);
          const p1 = point((i + 1) / steps);
          const seg = put(mesh(rod, stemMat), g, p0.x, p0.y, p0.z);
          seg.quaternion.setFromUnitVectors(up, p1.clone().sub(p0).normalize());
          seg.scale.set(1.8, p1.distanceTo(p0), 1.8);
        }
        for (let i = 3; i < 15; i++) {
          const u = i / 15;
          const at = point(u);
          for (const side of [-1, 1]) {
            const l = put(mesh(leaf, mat.leaves[(f + i) % 3] ?? mat.stem), g, at.x, at.y, at.z);
            const len = 74 * (1 - u * 0.55);
            l.scale.set(11, len, len * 0.7);
            l.rotation.set(0, -a, 0);
            l.rotateZ(0.75);
            l.rotateX(side * (1.95 + u * 0.35));
          }
        }
      }
    }
    return g;
  }

  // ------------------------------------------------------------ 수납·전시
  /** 콘솔(사이드보드): 대리석 상판, 서랍 넷, 금빛 손잡이와 다리 */
  function consoleTable(w = 220, d = 56) {
    const g = new THREE.Group();
    for (const x of [-w / 2 + 14, w / 2 - 14]) for (const z of [-d / 2 + 10, d / 2 - 10]) leg(g, x, z, 22, 1.2);
    put(mesh(rbox(w, 70, d, 6), mat.lacquerLav), g, 0, 57, 0);
    put(mesh(new THREE.BoxGeometry(w + 8, 6, d + 6), mat.marble), g, 0, 95, 0);
    const n = Math.max(2, Math.round(w / 60));
    const dw = (w - 20) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 10 + dw * (i + 0.5);
      put(mesh(rbox(dw - 6, 58, 3, 2), mat.lacquer), g, x, 57, d / 2 + 0.5, false);
      put(mesh(sphere, mat.gold), g, x, 62, d / 2 + 4, false).scale.set(5, 2, 2);
    }
    return g;
  }

  /** 유리 장식장: 흰 받침, 유리 상자, 금빛 모서리, 선반의 전시물, 위쪽 조명 */
  function displayCase(w = 120, h = 230, d = 54, fill: "trophy" | "books" | "crystal" = "crystal") {
    const g = new THREE.Group();
    put(mesh(rbox(w, 60, d, 5), mat.lacquer), g, 0, 30, 0);
    put(mesh(new THREE.BoxGeometry(w - 6, h - 70, d - 6), mat.glass), g, 0, 60 + (h - 70) / 2, 0, false);
    put(mesh(rbox(w + 4, 10, d + 4, 3), mat.lacquer), g, 0, h - 5, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(mesh(new THREE.BoxGeometry(3, h - 70, 3), mat.gold), g, (sx * (w - 3)) / 2, 60 + (h - 70) / 2, (sz * (d - 3)) / 2, false);
    put(mesh(new THREE.BoxGeometry(w - 16, 3, 4), new THREE.MeshBasicMaterial({ color: "#fff3d6", toneMapped: false })), g, 0, h - 12, d / 2 - 6, false);
    const shelves = [60, 60 + (h - 70) / 2];
    shelves.forEach((sy, si) => {
      put(mesh(new THREE.BoxGeometry(w - 10, 3, d - 10), mat.glass), g, 0, sy + 1.5, 0, false);
      for (const dx of [-w * 0.27, 0, w * 0.27]) {
        const item = fill === "books" ? books(3, si + Math.round(dx)) : fill === "trophy" ? trophy() : dx === 0 ? orbitSculpture(14) : crystal(si % 2 ? "#ffd4e6" : "#cfe3ff");
        put(item, g, dx, sy + 3, 0, false);
      }
    });
    return g;
  }

  /** 높은 책장 (원목 선반, 책·화병·소품이 섞여 있다) */
  function bookcase(w = 220, h = 300, seed = 0) {
    const g = new THREE.Group();
    const d = 46;
    put(mesh(new THREE.BoxGeometry(w, h, 4), mat.lacquerLav), g, 0, h / 2, -d / 2 + 2);
    for (const sx of [-1, 1]) put(mesh(rbox(12, h, d, 3), mat.lacquer), g, (sx * (w - 12)) / 2, h / 2, 0);
    put(mesh(rbox(w + 10, 12, d + 6, 3), mat.lacquer), g, 0, h - 6, 0);
    put(mesh(rbox(w, 14, d, 3), mat.lacquer), g, 0, 7, 0);
    const rows = Math.max(3, Math.round((h - 30) / 68));
    const rh = (h - 26) / rows;
    for (let r = 0; r < rows; r++) {
      const sy = 14 + r * rh;
      put(mesh(new THREE.BoxGeometry(w - 20, 5, d - 6), mat.wood), g, 0, sy, 0);
      let x = -w / 2 + 16;
      let i = r * 5 + seed;
      while (x < w / 2 - 22) {
        const kind = (i * 7 + r) % 9;
        if (kind === 4 && x < w / 2 - 50) {
          put(vase(i % 2 ? "sky" : "rose", 26), g, x + 14, sy + 2.5, 2, false);
          x += 34;
        } else if (kind === 7 && x < w / 2 - 50) {
          const st = books(3, i);
          st.rotation.y = 0.1;
          put(st, g, x + 18, sy + 2.5, 4, false);
          x += 42;
        } else {
          const bw = 7 + ((i * 5) % 6);
          const bh = Math.min(rh - 14, 36 + ((i * 11) % 18));
          const b = put(mesh(new THREE.BoxGeometry(bw, bh, 30), bookColors[i % bookColors.length] ?? mat.paper), g, x + bw / 2, sy + 2.5 + bh / 2, 0, false);
          if (i % 11 === 0) b.rotation.z = -0.12;
          x += bw + 1.5;
        }
        i++;
      }
    }
    return g;
  }

  /** 장식 파티션: 금빛 아치 틀과 격자, 아래 화단 */
  function partition(w = 160, h = 230) {
    const g = new THREE.Group();
    put(mesh(rbox(w, 44, 40, 6), mat.lacquer), g, 0, 22, 0);
    put(mesh(new THREE.BoxGeometry(w - 10, 4, 32), mat.soil), g, 0, 44, 0);
    for (let i = 0; i < 7; i++) {
      const l = put(mesh(leaf, mat.leaves[i % 3] ?? mat.stem), g, -w / 2 + 14 + (i * (w - 28)) / 6, 44, 0);
      l.scale.set(20, 40 + (i % 3) * 8, 30);
      l.rotation.set(0, i * 1.3, 0);
      l.rotateX(-0.3);
    }
    put(mesh(archFrameGeometry(w - 16, h - 44, 6, 4), mat.gold), g, 0, 46, 0, false);
    for (let i = 1; i < 4; i++) bar(g, new THREE.Vector3(-w / 2 + 8 + (i * (w - 16)) / 4, 46, 0), new THREE.Vector3(-w / 2 + 8 + (i * (w - 16)) / 4, 46 + (h - 44) - (w - 16) / 2 + 8, 0), 0.9);
    return g;
  }

  /** 액자: 금빛 틀과 캔버스 그림 (하늘·구름·성 풍경) */
  function artFrame(w: number, h: number, seed: number, castle = false) {
    const g = new THREE.Group();
    const tex = paint(256, Math.round((256 * h) / w), (c) => drawSky(c, 256, Math.round((256 * h) / w), castle, seed));
    put(mesh(rbox(w + 22, h + 22, 6, 3), mat.gold), g, 0, 0, 0);
    put(mesh(new THREE.PlaneGeometry(w, h), std("#ffffff", { map: tex, roughness: 0.7, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.12 })), g, 0, 0, 3.2, false);
    return g;
  }

  /** 안내 표지 (세워 두는 작은 판) */
  function signStand(text: string, sub: string) {
    const g = new THREE.Group();
    const tex = paint(256, 320, (c) => {
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, 256, 320);
      c.strokeStyle = "#e3bd72";
      c.lineWidth = 8;
      c.strokeRect(10, 10, 236, 300);
      c.fillStyle = "#4c5fd6";
      c.textAlign = "center";
      c.font = `800 40px ${SANS}`;
      c.fillText(text, 128, 120);
      c.fillStyle = "#8a83b8";
      c.font = `600 24px ${SANS}`;
      c.fillText(sub, 128, 180);
    });
    put(mesh(new THREE.CylinderGeometry(16, 18, 4, 20), mat.gold), g, 0, 2, 0);
    put(mesh(rod, mat.gold), g, 0, 4, 0).scale.set(2, 96, 2);
    const board = put(mesh(rbox(64, 80, 3, 2), mat.lacquer), g, 0, 130, 0);
    board.rotation.x = -0.25;
    const face = put(mesh(new THREE.PlaneGeometry(58, 72), std("#ffffff", { map: tex, roughness: 0.6 })), g, 0, 130, 1.8, false);
    face.rotation.x = -0.25;
    return g;
  }

  /** 둥근 러그 (바닥 장식) */
  function rug(rx: number, rz: number, color: string) {
    const g = new THREE.Group();
    const r = put(mesh(new THREE.CircleGeometry(1, 64), std(color, { roughness: 0.95 })), g, 0, 1.2, 0, false);
    r.rotation.x = -Math.PI / 2;
    r.scale.set(rx, rz, 1);
    r.receiveShadow = true;
    const e = put(mesh(new THREE.RingGeometry(0.94, 0.97, 64), mat.gold), g, 0, 1.6, 0, false);
    e.rotation.x = -Math.PI / 2;
    e.scale.set(rx, rz, 1);
    return g;
  }

  return {
    mat,
    fabric,
    leaf,
    loungeChair,
    sofa,
    pouf,
    coffeeTable,
    glassTable,
    sideTable,
    libraryTable,
    sideChair,
    floorLamp,
    tableLamp,
    deskLamp,
    vase,
    books,
    laptop,
    trophy,
    crystal,
    orbitSculpture,
    bigPlant,
    consoleTable,
    displayCase,
    bookcase,
    partition,
    artFrame,
    signStand,
    rug,
  };
}

export type Props = ReturnType<typeof createProps>;
