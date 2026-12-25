/**
 * 3D 층 화면의 공용 도구: 좌표 변환, 재질·형상·배치 도구, 캔버스 텍스처와 그 목록.
 * 텍스처는 모두 createKit()의 textures에 모아 두고, 화면을 닫을 때 한꺼번에 해제한다.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** 방 좌표 y 1만큼이 3D 공간에서 차지하는 깊이 (2.5D 그림의 눌린 깊이를 펼친다) */
export const DEPTH = 2.4;

export const TONES: Record<string, { main: string; soft: string }> = {
  "": { main: "#9db0e2", soft: "#cfd8f0" },
  rose: { main: "#dfa5b9", soft: "#f2d5de" },
  peach: { main: "#e8b597", soft: "#f5dccc" },
  mint: { main: "#96c6b1", soft: "#d2e9de" },
  navy: { main: "#5b63a3", soft: "#9ca1cc" },
  lavender: { main: "#b4a8d6", soft: "#e0d9f0" },
};

export function loadTexture(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`그림을 불러오지 못했습니다: ${src}`));
    img.src = src;
  });
}

/** "rgba(r,g,b,a)" → 색과 투명도 */
export function parseRgba(text: string): { color: THREE.Color; alpha: number } {
  const m = /rgba?\(([^)]+)\)/.exec(text);
  if (!m?.[1]) return { color: new THREE.Color(text), alpha: 1 };
  const [r = 255, g = 255, b = 255, a = 1] = m[1].split(",").map((v) => Number(v.trim()));
  return { color: new THREE.Color(r / 255, g / 255, b / 255), alpha: a };
}

/** 방 좌표 y(깊이) ↔ 3D z. 바닥 맨 위(floorTop)가 z 0이다 */
export function createSpace(floorTop: number) {
  return {
    zOf: (y: number) => (y - floorTop) * DEPTH,
    yOf: (z: number) => z / DEPTH + floorTop,
  };
}

export const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...extra });
export const glow = (color: string, intensity = 1.4) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
export const rbox = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.max(0.5, Math.min(r, w / 2 - 0.1, h / 2 - 0.1, d / 2 - 0.1)));

export function put<T extends THREE.Object3D>(obj: T, parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true): T {
  obj.position.set(x, y, z);
  if (shadow && obj instanceof THREE.Mesh) {
    obj.castShadow = true;
    obj.receiveShadow = true;
  }
  parent.add(obj);
  return obj;
}
export const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => new THREE.Mesh(geo, mat);

/** 텍스처를 만들 때마다 목록에 넣는 도구 묶음. 화면 하나에 하나씩 만든다 */
export function createKit() {
  const textures = new Set<THREE.Texture>();

  function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    const c = el.getContext("2d");
    if (!c) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
    draw(c);
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textures.add(t);
    return t;
  }
  function imageTexture(img: HTMLImageElement): THREE.Texture {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    textures.add(t);
    return t;
  }

  /** 가운데가 밝고 가장자리가 투명한 빛 (빛 번짐·그림자에 쓴다) */
  const radial = (inner: string, outer: string) =>
    paint(128, 128, (c) => {
      const q = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, inner);
      q.addColorStop(1, outer);
      c.fillStyle = q;
      c.fillRect(0, 0, 128, 128);
    });
  const glowTex = radial("rgba(255,255,255,1)", "rgba(255,255,255,0)");
  const shadowTex = radial("rgba(50,40,125,0.55)", "rgba(50,40,125,0)");
  const glowSprite = (color: string, size: number, opacity = 0.8) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    s.scale.set(size, size, 1);
    return s;
  };

  return { textures, paint, imageTexture, shadowTex, glowSprite };
}

/** createKit()이 돌려주는 도구 묶음 */
export type Kit = ReturnType<typeof createKit>;
