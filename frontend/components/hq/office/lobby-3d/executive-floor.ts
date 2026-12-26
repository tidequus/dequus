/**
 * 5층 Executive & Data Security 전용 건물 장식: 아트리움(room.ts) 위에 더한다.
 * 가운데 뒷벽의 공식 심볼 메달리온과 남색·금빛 배너, 오른쪽 관제 구역의 곡선 금속 패널과 남색·보라빛 띠,
 * 왼쪽 전략 회의실의 유리벽(plan.walls), 바닥의 중앙 지휘 축·금빛 고리와 입구의 공식 심볼 문양.
 * 모두 장식이다. 실제 보안 정보는 화면 아래 ExecutiveSecurityPanel이 서버 응답으로만 보여 준다.
 */
import * as THREE from "three";

import type { Box } from "../office-floors";
import { wallMountAtX, type Atrium } from "./architecture";
import { bakeStatic } from "./bake";
import { SANS } from "./canvas-art";
import { mesh, put, rbox, std, type Kit } from "./kit";
import type { Materials } from "./materials";

/** 유리벽 높이 */
const WALL_TOP = 300;

interface ExecutiveOptions {
  paint: Kit["paint"];
  glowSprite: Kit["glowSprite"];
  zOf: (y: number) => number;
  atrium: Atrium;
  mats: Materials;
  /** 회의실 유리벽 (plan.walls) */
  walls: Box[];
  /** 공식 심볼. 못 불러왔으면 심볼 자리를 금빛 원으로 둔다 */
  symbol: HTMLImageElement | null;
  /** 시간에 따라 바뀌는 장식 (관제 구역 빛 띠) */
  animated: ((t: number) => void)[];
}

export function buildExecutiveFloor(room: THREE.Group, { paint, glowSprite, zOf, atrium, mats, walls, symbol, animated }: ExecutiveOptions) {
  const root = put(new THREE.Group(), room, 0, 0, 0, false);
  const cx = 1672;

  /** 공식 심볼을 가운데 그린 둥근 판 그림 (아이보리 바탕, 금 테) */
  const symbolDisc = (px: number, ring: string) =>
    paint(px, px, (c) => {
      const r = px / 2;
      c.fillStyle = "#fffaf0";
      c.beginPath();
      c.arc(r, r, r - 2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = ring;
      c.lineWidth = px * 0.03;
      c.beginPath();
      c.arc(r, r, r - px * 0.03, 0, Math.PI * 2);
      c.stroke();
      if (symbol) c.drawImage(symbol, px * 0.14, px * 0.14, px * 0.72, px * 0.72);
      else {
        c.fillStyle = "#e3b54f";
        c.beginPath();
        c.arc(r, r, r * 0.4, 0, Math.PI * 2);
        c.fill();
      }
    });

  // ---------------------------------------------------------------- 가운데 뒷벽: 공식 심볼 메달리온과 배너 둘
  const wall = wallMountAtX(root, atrium, cx, 4);
  const medal = 170;
  put(mesh(new THREE.CylinderGeometry(medal + 26, medal + 26, 16, 72), std("#2f3d72", { roughness: 0.45 })), wall, 0, 380, 8, false).rotation.x = Math.PI / 2;
  put(mesh(new THREE.TorusGeometry(medal + 14, 9, 12, 96), mats.gold), wall, 0, 380, 18);
  put(mesh(new THREE.TorusGeometry(medal + 34, 4, 8, 96), mats.goldGlow), wall, 0, 380, 14, false);
  put(mesh(new THREE.CircleGeometry(medal, 72), std("#ffffff", { map: symbolDisc(512, "#e3b54f"), roughness: 0.35, emissive: "#fff4dc", emissiveIntensity: 0.18 })), wall, 0, 380, 17, false);
  put(glowSprite("#ffe2a8", medal * 3.4, 0.22), wall, 0, 380, 40, false);
  // 남색 배너: 금 테두리, 위쪽에 작은 공식 심볼
  const banner = paint(180, 400, (c) => {
    c.fillStyle = "#33427a";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(180, 0);
    c.lineTo(180, 340);
    c.lineTo(90, 400);
    c.lineTo(0, 340);
    c.closePath();
    c.fill();
    c.strokeStyle = "#e3b54f";
    c.lineWidth = 8;
    c.stroke();
    c.strokeStyle = "rgba(227,181,79,0.7)";
    c.lineWidth = 3;
    c.strokeRect(22, 22, 136, 300);
    c.fillStyle = "#fffaf0";
    c.beginPath();
    c.arc(90, 110, 52, 0, Math.PI * 2);
    c.fill();
    if (symbol) c.drawImage(symbol, 48, 68, 84, 84);
    c.fillStyle = "#f1d28a";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 22px ${SANS}`;
    c.fillText("TIDEQUUS", 90, 220);
  });
  const bannerMat = new THREE.MeshStandardMaterial({ map: banner, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  for (const dx of [-340, 340]) {
    const m = wallMountAtX(root, atrium, cx + dx, 10);
    put(mesh(new THREE.PlaneGeometry(150, 333), bannerMat), m, 0, 380, 0, false);
    put(mesh(new THREE.CylinderGeometry(4, 4, 176, 8), mats.gold), m, 0, 552, 0).rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) put(mesh(new THREE.SphereGeometry(7, 12, 10), mats.gold), m, sx * 90, 552, 0, false);
  }

  // ---------------------------------------------------------------- 오른쪽 관제 구역: 곡선 벽을 따라 금속 패널과 남색·보라빛 띠
  const navyPanel = std("#4a548f", { roughness: 0.45, metalness: 0.25 });
  const metal = std("#d3d5e6", { metalness: 0.65, roughness: 0.26 });
  const neon = new THREE.MeshStandardMaterial({ color: "#b49cff", emissive: "#a58bff", emissiveIntensity: 1.5, roughness: 0.4 });
  const neonCool = new THREE.MeshStandardMaterial({ color: "#8fb0ff", emissive: "#7fa2ff", emissiveIntensity: 1.3, roughness: 0.4 });
  for (let x = 2280; x <= 3240; x += 120) {
    const m = wallMountAtX(root, atrium, x, 6);
    put(mesh(new THREE.PlaneGeometry(116, 400), navyPanel), m, 0, 300, 0, false);
    put(mesh(rbox(14, 430, 18, 4), metal), m, -60, 300, 6);
    put(mesh(new THREE.BoxGeometry(100, 3, 4), neon), m, 0, 505, 4, false);
    put(mesh(new THREE.BoxGeometry(100, 3, 4), neonCool), m, 0, 104, 4, false);
  }
  animated.push((t) => {
    neon.emissiveIntensity = 1.3 + 0.35 * Math.sin(t * 1.2);
  });
  // 관제 구역 바닥: 남색 반투명 판과 보라빛 테
  const zoneZ = zOf(760);
  const zone = put(mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshStandardMaterial({ color: "#3a4580", transparent: true, opacity: 0.16, roughness: 0.3, depthWrite: false })), root, 2770, 0.8, zoneZ, false);
  zone.rotation.x = -Math.PI / 2;
  zone.scale.set(520, 520, 1);
  const zoneRim = put(mesh(new THREE.RingGeometry(0.985, 1, 96), new THREE.MeshBasicMaterial({ color: "#b49cff", transparent: true, opacity: 0.7, toneMapped: false })), root, 2770, 0.9, zoneZ, false);
  zoneRim.rotation.x = -Math.PI / 2;
  zoneRim.scale.set(520, 520, 1);

  // ---------------------------------------------------------------- 왼쪽 전략 회의실 유리벽: 낮은 금빛 걸레받이, 바닥까지 유리, 위 금빛 띠, 얇은 기둥
  for (const [x0, y0, x1, y1] of walls) {
    const vertical = x1 - x0 < y1 - y0;
    const z0 = zOf(y0);
    const z1 = zOf(y1);
    const wx = (x0 + x1) / 2;
    const wz = (z0 + z1) / 2;
    const len = vertical ? z1 - z0 : x1 - x0;
    const sized = (h: number, t: number) => (vertical ? new THREE.BoxGeometry(t, h, len) : new THREE.BoxGeometry(len, h, t));
    put(mesh(sized(14, 12), mats.lacquer), root, wx, 7, wz);
    put(mesh(sized(4, 14), mats.gold), root, wx, 15, wz, false);
    put(mesh(sized(WALL_TOP - 24, 3), mats.glass), root, wx, (18 + WALL_TOP) / 2, wz, false);
    put(mesh(sized(10, 12), mats.gold), root, wx, WALL_TOP, wz, false);
    const posts = Math.floor(len / 220);
    for (let i = 0; i <= posts + 1; i++) {
      const t = -len / 2 + (i * len) / (posts + 1);
      put(mesh(new THREE.BoxGeometry(8, WALL_TOP, 8), mats.lacquer), root, vertical ? wx : wx + t, WALL_TOP / 2, vertical ? wz + t : wz);
    }
  }

  // ---------------------------------------------------------------- 바닥: 중앙 지휘 축(집무실 단 → 입구)과 금빛 고리, 입구의 공식 심볼 문양
  const inlay = new THREE.MeshBasicMaterial({ color: "#e3b54f", transparent: true, opacity: 0.85, toneMapped: false });
  const axisZ0 = zOf(760);
  const axisZ1 = zOf(1010);
  for (const sx of [-1, 1]) {
    const line = put(mesh(new THREE.PlaneGeometry(4, axisZ1 - axisZ0), inlay), root, cx + sx * 26, 1, (axisZ0 + axisZ1) / 2, false);
    line.rotation.x = -Math.PI / 2;
  }
  const ringZ = zOf(860);
  for (const [r, wdt] of [[300, 5], [250, 2.5]] as const) {
    const ring = put(mesh(new THREE.RingGeometry(r - wdt, r, 128), inlay), root, cx, 1.1, ringZ, false);
    ring.rotation.x = -Math.PI / 2;
  }
  const ringGlow = put(mesh(new THREE.RingGeometry(270, 278, 128), new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0.5, toneMapped: false })), root, cx, 1.2, ringZ, false);
  ringGlow.rotation.x = -Math.PI / 2;
  animated.push((t) => {
    ringGlow.material.opacity = 0.35 + 0.2 * Math.sin(t * 1.1);
  });
  const emblemZ = zOf(1085);
  const emblem = put(mesh(new THREE.CircleGeometry(150, 72), new THREE.MeshStandardMaterial({ map: symbolDisc(512, "#e3b54f"), roughness: 0.3, transparent: true, depthWrite: false })), root, cx, 1.3, emblemZ, false);
  emblem.rotation.x = -Math.PI / 2;
  emblem.receiveShadow = true;
  const emblemRim = put(mesh(new THREE.RingGeometry(164, 172, 96), inlay), root, cx, 1.3, emblemZ, false);
  emblemRim.rotation.x = -Math.PI / 2;

  bakeStatic(root);
  return root;
}
