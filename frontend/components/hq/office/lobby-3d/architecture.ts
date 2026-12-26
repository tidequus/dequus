/**
 * 3D 층 화면의 공용 건축 도형: 타원형 아트리움 벽, 곡선 발코니·유리 난간·금빛 띠, 기둥, 아치 틀, 유리 돔, 천장 등.
 * 1층과 2층이 같은 도구로 건물을 짓고, 층마다 배치와 색만 다르게 준다.
 *
 * 아트리움은 바닥 위에서 본 타원이다: 가운데 (cx, cz), 가로 반지름 a, 깊이 반지름 b.
 * 뒤쪽 절반(z < cz)이 곡선 벽이고, 그 앞은 양옆으로 곧은 벽이 이어진다.
 * 걸어 다니는 바닥(방 좌표 사각형)이 타원 안에 들어가도록 a·b를 정한다.
 */
import * as THREE from "three";

import { mesh, put } from "./kit";

export interface Atrium {
  cx: number;
  cz: number;
  a: number;
  b: number;
}

/** 타원 위의 점 (t: -π 왼쪽 → -π/2 가운데 뒤 → 0 오른쪽). inset만큼 안쪽 타원 */
export function ellipsePoint(at: Atrium, t: number, inset = 0): THREE.Vector3 {
  return new THREE.Vector3(at.cx + (at.a - inset) * Math.cos(t), 0, at.cz + (at.b - inset) * Math.sin(t));
}

/** 뒤쪽 곡선 벽에서 x에 해당하는 매개변수 t (x가 타원 밖이면 양 끝으로 맞춘다) */
export function tAtX(at: Atrium, x: number, inset = 0): number {
  const c = Math.max(-1, Math.min(1, (x - at.cx) / (at.a - inset)));
  return -Math.acos(c);
}

/** 곡선 벽의 t 지점에 붙는 묶음: 벽면에 놓이고 방 안쪽(+z쪽)을 바라본다. 자식은 벽에서 앞으로 z만큼 띄워 둔다 */
export function wallMount(parent: THREE.Object3D, at: Atrium, t: number, inset = 0): THREE.Group {
  const g = new THREE.Group();
  const p = ellipsePoint(at, t, inset);
  // 안쪽을 향하는 법선: 타원 바깥 법선 (cos t / a, sin t / b)의 반대
  const nx = -Math.cos(t) / (at.a - inset);
  const nz = -Math.sin(t) / (at.b - inset);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = Math.atan2(nx, nz);
  parent.add(g);
  return g;
}

/** x에 맞춰 곡선 벽에 붙는 묶음 */
export const wallMountAtX = (parent: THREE.Object3D, at: Atrium, x: number, inset = 0) => wallMount(parent, at, tAtX(at, x, inset), inset);

/** 타원 곡선 벽 한 겹 (t0~t1 구간). 안에서 보이도록 양면 재질을 쓴다 */
export function ellipseWall(parent: THREE.Object3D, at: Atrium, o: { y: number; h: number; mat: THREE.Material; inset?: number; t0?: number; t1?: number; segments?: number }) {
  const { y, h, mat, inset = 0, t0 = -Math.PI, t1 = 0, segments = 96 } = o;
  // CylinderGeometry는 x = r·sin θ, z = r·cos θ 이므로 θ = π/2 − t
  const geo = new THREE.CylinderGeometry(1, 1, h, segments, 1, true, Math.PI / 2 - t1, t1 - t0);
  const m = put(mesh(geo, mat), parent, at.cx, y + h / 2, at.cz, false);
  m.scale.set(at.a - inset, 1, at.b - inset);
  m.receiveShadow = true;
  return m;
}

/** 타원을 따라가는 곡선 (금빛 띠·난간 손잡이·조명 띠용) */
class EllipseCurve3 extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly at: Atrium,
    private readonly inset: number,
    private readonly y: number,
    private readonly t0: number,
    private readonly t1: number,
  ) {
    super();
  }
  override getPoint(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const t = this.t0 + (this.t1 - this.t0) * u;
    return target.set(this.at.cx + (this.at.a - this.inset) * Math.cos(t), this.y, this.at.cz + (this.at.b - this.inset) * Math.sin(t));
  }
}

export function ellipseTube(parent: THREE.Object3D, at: Atrium, o: { inset: number; y: number; radius: number; mat: THREE.Material; t0?: number; t1?: number; shadow?: boolean }) {
  const { inset, y, radius, mat, t0 = -Math.PI, t1 = 0, shadow = false } = o;
  const curve = new EllipseCurve3(at, inset, y, t0, t1);
  return put(mesh(new THREE.TubeGeometry(curve, 160, radius, 8, false), mat), parent, 0, 0, 0, shadow);
}

/** 타원 띠 모양 판 (발코니 바닥판·천장 돌림띠). inset부터 inset+width까지, 아래 높이 y, 두께 thick */
export function ellipseBand(parent: THREE.Object3D, at: Atrium, o: { inset: number; width: number; y: number; thick: number; mat: THREE.Material; t0?: number; t1?: number }) {
  const { inset, width, y, thick, mat, t0 = -Math.PI, t1 = 0 } = o;
  const shape = new THREE.Shape();
  const n = 120;
  // 모양 평면 (x, −z)에서 그리고, x축으로 −90° 눕혀 위로 두께를 준다
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const x = at.cx + (at.a - inset) * Math.cos(t);
    const z = at.cz + (at.b - inset) * Math.sin(t);
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  for (let i = n; i >= 0; i--) {
    const t = t0 + ((t1 - t0) * i) / n;
    shape.lineTo(at.cx + (at.a - inset - width) * Math.cos(t), -(at.cz + (at.b - inset - width) * Math.sin(t)));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 1 });
  const m = put(mesh(geo, mat), parent, 0, y, 0);
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** 원기둥: 받침, 몸통, 머리, 금빛 세로 조명 */
export function column(parent: THREE.Object3D, x: number, z: number, o: { h: number; r: number; body: THREE.Material; trim: THREE.Material; glow?: THREE.Material; turn?: number }) {
  const { h, r, body, trim, glow, turn = 0 } = o;
  const g = put(new THREE.Group(), parent, x, 0, z, false);
  g.rotation.y = turn;
  put(mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.42, 34, 32), body), g, 0, 17, 0);
  put(mesh(new THREE.TorusGeometry(r * 1.22, 5, 8, 40), trim), g, 0, 38, 0).rotation.x = Math.PI / 2;
  put(mesh(new THREE.CylinderGeometry(r, r * 1.06, h - 80, 32), body), g, 0, 34 + (h - 80) / 2, 0);
  put(mesh(new THREE.CylinderGeometry(r * 1.3, r * 1.05, 46, 32), body), g, 0, h - 23, 0);
  put(mesh(new THREE.TorusGeometry(r * 1.12, 4, 8, 40), trim), g, 0, h - 50, 0).rotation.x = Math.PI / 2;
  if (glow) put(mesh(new THREE.BoxGeometry(7, h - 140, 7), glow), g, 0, h / 2, r + 1, false);
  return g;
}

/** 아치 틀: 바깥 아치에서 안쪽 아치를 뺀 모양을 두께 depth로 세운다 (바닥 가운데가 원점) */
export function archFrameGeometry(w: number, h: number, border: number, depth: number): THREE.ExtrudeGeometry {
  const arch = (path: THREE.Path, ww: number, hh: number) => {
    const r = ww / 2;
    path.moveTo(-r, 0);
    path.lineTo(-r, hh - r);
    path.absarc(0, hh - r, r, Math.PI, 0, true);
    path.lineTo(r, 0);
  };
  const outer = new THREE.Shape();
  arch(outer, w + border * 2, h + border);
  outer.lineTo(-(w / 2 + border), 0);
  const hole = new THREE.Path();
  arch(hole, w, h);
  hole.lineTo(-w / 2, 0);
  outer.holes.push(hole);
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelSize: Math.min(4, border / 4), bevelThickness: 3, bevelSegments: 2, curveSegments: 32 });
}

/** 아치 모양 판 (창·문 안쪽 그림용) */
export function archPanelGeometry(w: number, h: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 32);
  // 그림이 판 전체에 맞도록 uv를 0~1로 다시 잡는다
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (pos && uv) for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + r) / w, pos.getY(i) / h);
  return geo;
}

/** 유리 돔: 안쪽에 하늘 그림, 금빛 살과 고리, 아래 돌림띠. (x, z)가 가운데, y는 돔이 시작하는 천장 높이 */
export function glassDome(parent: THREE.Object3D, o: { x: number; y: number; z: number; r: number; rise: number; sky: THREE.Texture; rib: THREE.Material; rim: THREE.Material; glow: THREE.Material; ribs?: number }) {
  const { x, y, z, r, rise, sky, rib, rim, glow, ribs = 12 } = o;
  const g = put(new THREE.Group(), parent, x, y, z, false);
  // 구의 일부: 밑 반지름 r, 높이 rise
  const rs = (r * r + rise * rise) / (2 * rise);
  const theta = Math.asin(r / rs);
  const skyMat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: sky, emissive: "#ffffff", emissiveMap: sky, emissiveIntensity: 0.85, side: THREE.BackSide, roughness: 1 });
  put(mesh(new THREE.SphereGeometry(rs, 64, 24, 0, Math.PI * 2, 0, theta), skyMat), g, 0, rise - rs, 0, false);
  // 세로 살: 돔 표면을 따라가는 곡선
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 16; k++) {
      const p = (k / 16) * theta;
      const rr = rs * Math.sin(p) * 0.995;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, rise - rs + rs * Math.cos(p) * 0.995, Math.sin(a) * rr));
    }
    put(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 7, 6, false), rib), g, 0, 0, 0, false);
  }
  // 가로 고리 두 줄
  for (const f of [0.45, 0.78]) {
    const p = f * theta;
    const ring = put(mesh(new THREE.TorusGeometry(rs * Math.sin(p) * 0.995, 6, 6, 96), rib), g, 0, rise - rs + rs * Math.cos(p) * 0.995, 0, false);
    ring.rotation.x = Math.PI / 2;
  }
  // 돔 아래 돌림띠: 굵은 흰 고리 + 금빛 조명 띠
  const base = put(mesh(new THREE.TorusGeometry(r + 18, 30, 12, 128), rim), g, 0, -10, 0, false);
  base.rotation.x = Math.PI / 2;
  const light = put(mesh(new THREE.TorusGeometry(r + 2, 6, 8, 128), glow), g, 0, -38, 0, false);
  light.rotation.x = Math.PI / 2;
  return g;
}

/** 가운데에 둥근 구멍이 난 천장판 (아래에서 보인다) */
export function ceilingWithOpening(parent: THREE.Object3D, o: { x: number; y: number; z: number; hole: number; outer: number; mat: THREE.Material }) {
  const m = put(mesh(new THREE.RingGeometry(o.hole, o.outer, 96, 1), o.mat), parent, o.x, o.y, o.z, false);
  // RingGeometry는 +z를 보므로 x축으로 +90° 돌려 아래(−y)를 보게 한다
  m.rotation.x = Math.PI / 2;
  return m;
}

/** 천장에 박힌 작은 등 (원판 여러 개를 한 묶음으로) */
export function downlights(parent: THREE.Object3D, points: THREE.Vector3[], o: { r: number; mat: THREE.Material }) {
  const geo = new THREE.CircleGeometry(o.r, 20);
  const im = new THREE.InstancedMesh(geo, o.mat, points.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const one = new THREE.Vector3(1, 1, 1);
  points.forEach((p, i) => im.setMatrixAt(i, m.compose(p, q, one)));
  im.instanceMatrix.needsUpdate = true;
  parent.add(im);
  return im;
}
