/**
 * 3D 층 화면의 장식 (층 배치의 decor): 러그, 바닥 엠블럼, 발표 무대, 허브 연결선, 홀로그램, 별 조명.
 * 장식은 누르는 대상이 아니다 (방 그룹에 붙인다). 움직이는 장식은 animated 목록에 넣는다.
 */
import * as THREE from "three";

import type { Decor } from "../office-floors";
import { DEPTH, mesh, parseRgba, put, std, type Kit } from "./kit";

interface DecorOptions {
  paint: Kit["paint"];
  glowSprite: Kit["glowSprite"];
  zOf: (y: number) => number;
  /** 시간에 따라 움직이는 함수 목록 */
  animated: ((t: number) => void)[];
  /** 유리 돔 가운데: 홀로그램은 돔 안에 띄운다 (뒷벽 화면을 가리지 않는다) */
  dome: { y: number; z: number };
}

/** 장식을 room에 붙인다 */
export function buildDecor(room: THREE.Group, decor: Decor[], { paint, glowSprite, zOf, animated, dome }: DecorOptions) {
  for (const d of decor) {
    if (d.kind === "rug") {
      const { color: tint, alpha } = parseRgba(d.color);
      // 양모 러그: 배치의 파스텔 색에 따뜻한 베이지를 섞어 차분하게
      const color = new THREE.Color(tint).lerp(new THREE.Color("#eadfd2"), 0.35);
      const rug = put(mesh(new THREE.CircleGeometry(1, 64), std("#ffffff", { color, transparent: true, opacity: Math.min(1, alpha + 0.45), roughness: 0.95 })), room, d.x, 1.5, zOf(d.y), false);
      rug.rotation.x = -Math.PI / 2;
      rug.scale.set(d.rx, d.ry * DEPTH, 1);
      rug.receiveShadow = true;
      const edge = put(mesh(new THREE.RingGeometry(0.93, 0.96, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7 })), room, d.x, 2, zOf(d.y), false);
      edge.rotation.x = -Math.PI / 2;
      edge.scale.set(d.rx, d.ry * DEPTH, 1);
    } else if (d.kind === "emblem") {
      const tex = paint(1024, 1024, (c) => {
        c.translate(512, 512);
        c.fillStyle = "#eef0ff";
        c.beginPath();
        c.arc(0, 0, 500, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#f3c978";
        c.lineWidth = 26;
        c.beginPath();
        c.arc(0, 0, 486, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = "#a8b6f2";
        c.lineWidth = 10;
        c.beginPath();
        c.arc(0, 0, 430, 0, Math.PI * 2);
        c.stroke();
        const q = c.createRadialGradient(0, 0, 40, 0, 0, 400);
        q.addColorStop(0, "rgba(120,150,240,0.28)");
        q.addColorStop(1, "rgba(120,150,240,0)");
        c.fillStyle = q;
        c.beginPath();
        c.arc(0, 0, 400, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#f6c76f";
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          const px = Math.cos(a) * 330;
          const py = Math.sin(a) * 330;
          c.beginPath();
          for (let j = 0; j < 8; j++) {
            const rr = j % 2 === 0 ? 46 : 14;
            c.lineTo(px + Math.cos((j * Math.PI) / 4) * rr, py + Math.sin((j * Math.PI) / 4) * rr);
          }
          c.closePath();
          c.fill();
        }
        c.fillStyle = "#5c6ed6";
        c.font = '900 120px system-ui, "Segoe UI", sans-serif';
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(d.text, 0, 0);
      });
      // 그림 바깥(원 밖)은 투명이라 그 부분은 그리지 않는다
      const mat = std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.05, alphaTest: 0.5 });
      const r = d.rx * 0.95;
      const plate = put(mesh(new THREE.CircleGeometry(r, 96), mat), room, d.x, 2.5, zOf(d.y), false);
      plate.rotation.x = -Math.PI / 2;
      plate.receiveShadow = true;
      const halo = put(mesh(new THREE.RingGeometry(r, r * 1.12, 96), new THREE.MeshBasicMaterial({ color: "#bcd0ff", transparent: true, opacity: 0.35, depthWrite: false })), room, d.x, 2, zOf(d.y), false);
      halo.rotation.x = -Math.PI / 2;
      animated.push((t) => {
        mat.emissiveIntensity = 0.12 + 0.04 * Math.sin(t * 1.6);
        halo.material.opacity = 0.14 + 0.06 * Math.sin(t * 1.6);
      });
    } else if (d.kind === "stage") {
      // 낮은 발표 무대: 흰 원판, 위에 빛나는 테두리
      const ry = d.ry * DEPTH;
      const base = put(mesh(new THREE.CylinderGeometry(1, 1.04, 7, 72), std("#f7f6ff", { roughness: 0.35 })), room, d.x, 3.5, zOf(d.y), false);
      base.scale.set(d.rx, 1, ry);
      base.receiveShadow = true;
      const top = put(mesh(new THREE.RingGeometry(0.9, 0.95, 72), new THREE.MeshBasicMaterial({ color: "#9cc4ff", transparent: true, opacity: 0.8, toneMapped: false })), room, d.x, 7.5, zOf(d.y), false);
      top.rotation.x = -Math.PI / 2;
      top.scale.set(d.rx, ry, 1);
      const inner = put(mesh(new THREE.CircleGeometry(0.55, 64), new THREE.MeshBasicMaterial({ color: "#d8e6ff", transparent: true, opacity: 0.55, depthWrite: false })), room, d.x, 7.6, zOf(d.y), false);
      inner.rotation.x = -Math.PI / 2;
      inner.scale.set(d.rx, ry, 1);
      animated.push((t) => {
        top.material.opacity = 0.6 + 0.25 * Math.sin(t * 1.4);
      });
    } else if (d.kind === "link") {
      // 허브 연결선: 바닥에 깔린 파란 빛 띠와, 허브에서 구역 쪽으로 흐르는 파란 구슬 (흰 바닥에서도 보이게 더하기 혼합을 쓰지 않는다)
      const from = new THREE.Vector3(d.x, 3, zOf(d.y));
      const to = new THREE.Vector3(d.x2, 3, zOf(d.y2));
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const lineMat = new THREE.MeshBasicMaterial({ color: "#6f9dff", transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
      const ribbon = put(mesh(new THREE.PlaneGeometry(Math.hypot(dx, dz), 16), lineMat), room, (from.x + to.x) / 2, 3, (from.z + to.z) / 2, false);
      // 평면을 바닥에 눕힌(X축 −90°) 뒤 선 방향으로 돌린다(Y축)
      ribbon.rotation.set(-Math.PI / 2, -Math.atan2(dz, dx), 0, "YXZ");
      const orb = put(mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: "#4b74ff", toneMapped: false })), room, from.x, 12, from.z, false);
      const seed = (d.x2 + d.y2) * 0.001;
      animated.push((t) => {
        const p = (t * 0.35 + seed) % 1;
        orb.position.set(from.x + dx * p, 12, from.z + dz * p);
        lineMat.opacity = 0.62 + 0.12 * Math.sin(t * 1.6 + seed * 6);
      });
    } else if (d.kind === "hologram") {
      const r = d.r * 1.3;
      const lift = dome.y;
      const g = put(new THREE.Group(), room, d.x, lift, dome.z, false);
      put(mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshStandardMaterial({ color: "#cfe6ff", emissive: "#a9d4ff", emissiveIntensity: 0.45, transparent: true, opacity: 0.22, depthWrite: false })), g, 0, 0, 0, false);
      const wire = put(mesh(new THREE.SphereGeometry(r * 1.01, 18, 12), new THREE.MeshBasicMaterial({ color: "#f4fbff", wireframe: true, transparent: true, opacity: 0.4, toneMapped: false })), g, 0, 0, 0, false);
      const ringMat = new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0.85, toneMapped: false });
      const ring1 = put(mesh(new THREE.TorusGeometry(r * 1.75, 4, 8, 120), ringMat), g, 0, 0, 0, false);
      const ring2 = put(mesh(new THREE.TorusGeometry(r * 1.45, 2.5, 8, 120), ringMat), g, 0, 0, 0, false);
      ring1.rotation.set(Math.PI / 2 - 0.35, 0, 0.2);
      ring2.rotation.set(Math.PI / 2 + 0.5, 0.3, 0);
      put(glowSprite("#bfe2ff", r * 2.4, 0.22), g, 0, 0, 0, false);
      const motes = [0, 1, 2].map(() => put(mesh(new THREE.SphereGeometry(7, 10, 8), new THREE.MeshBasicMaterial({ color: "#fffbe8", toneMapped: false })), g, 0, 0, 0, false));
      const beam = put(
        mesh(new THREE.ConeGeometry(r * 1.6, 520, 40, 1, true), new THREE.MeshBasicMaterial({ color: "#bfe2ff", transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })),
        g, 0, -300, 0, false,
      );
      beam.rotation.x = Math.PI;
      animated.push((t) => {
        wire.rotation.y = t * 0.35;
        ring1.rotation.z = 0.2 + t * 0.25;
        ring2.rotation.z = -t * 0.18;
        motes.forEach((m, i) => {
          const a = t * 0.9 + (i * Math.PI * 2) / 3;
          m.position.set(Math.cos(a) * r * 1.75, Math.sin(a) * r * 1.75 * Math.sin(0.35), Math.sin(a) * r * 1.75 * Math.cos(0.35));
        });
        g.position.y = lift + Math.sin(t * 1.2) * 8;
      });
    } else {
      const R = 24 * d.s;
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? R : R * 0.45;
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      shape.closePath();
      // 놋쇠 별 조각: 은은하게만 빛난다
      const mat = new THREE.MeshStandardMaterial({ color: "#e8c98a", emissive: "#ffd56b", emissiveIntensity: 0.3, metalness: 0.7, roughness: 0.35 });
      const geo = new THREE.ExtrudeGeometry(shape, { depth: R * 0.35, bevelEnabled: true, bevelSize: R * 0.12, bevelThickness: R * 0.12, bevelSegments: 2 });
      geo.center();
      const baseY = d.lift * 0.78;
      const star = put(mesh(geo, mat), room, d.x, baseY + R * 1.15, zOf(d.y), false);
      const halo = put(glowSprite("#ffe0a0", R * 4, 0.25), room, d.x, baseY + R * 1.15, zOf(d.y), false);
      const seed = d.x * 0.01;
      animated.push((t) => {
        const p = 0.7 + 0.3 * Math.sin(t * 2.2 + seed);
        mat.emissiveIntensity = 0.2 + 0.15 * p;
        halo.material.opacity = 0.12 + 0.12 * p;
        star.rotation.y = Math.sin(t * 0.8 + seed) * 0.4;
      });
    }
  }
}
