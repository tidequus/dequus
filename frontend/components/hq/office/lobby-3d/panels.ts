/**
 * 3D 층 화면의 벽 화면·간판 (층 배치의 panels): 테두리, 캔버스 그림, 쇼케이스 화면 갱신.
 * 그림은 canvas-art(벽 화면·간판)와 showcase-display(쇼케이스)가 그리고, 여기서는 배치와 텍스처를 맡는다.
 */
import * as THREE from "three";

import type { Panel } from "../office-floors";
import { drawShowcase, SAMPLE_SHOWCASE } from "../showcase-display";
import { wallMountAtX, type Atrium } from "./architecture";
import { drawPanel } from "./canvas-art";
import { glow, mesh, put, rbox, std, type Kit } from "./kit";

/** 화면 그림판 크기: 3D 길이 1당 약 1.2px, 가로 최대 1024px */
export const panelPx = (w: number, h: number) => {
  const k = Math.min(1.2, 1024 / w);
  return [Math.round(w * k), Math.round(h * k)] as const;
};

interface PanelOptions {
  textures: Kit["textures"];
  zOf: (y: number) => number;
  /** 뒤쪽 곡선 벽 (y가 없는 화면은 이 벽에 붙는다) */
  atrium: Atrium;
  mariImg: HTMLImageElement;
  /** 쇼케이스 화면의 공식 심볼. 없으면 심볼 없이 그린다 */
  symbolImg: HTMLImageElement | null;
  /** 시간에 따라 다시 그리는 함수 목록 (쇼케이스 화면을 넣는다) */
  animated: ((t: number) => void)[];
}

/** 벽 화면·간판을 room에 붙인다 */
export function buildPanels(room: THREE.Group, panels: Panel[], { textures, zOf, atrium, mariImg, symbolImg, animated }: PanelOptions) {
  for (const p of panels) {
    const [cw, ch] = panelPx(p.w, p.h);
    // 벽 화면은 곡선 벽면을 따라 붙이고, 깊이(y)가 있는 화면은 그 자리에 세운다
    const g = p.y === undefined ? put(new THREE.Group(), wallMountAtX(room, atrium, p.x, 4), 0, p.lift, 24, false) : put(new THREE.Group(), room, p.x, p.lift, zOf(p.y), false);
    g.rotation.y = p.turn ?? 0;
    const sign = p.art === "learning-sign" || p.art === "careers-sign";
    if (!sign) {
      put(mesh(rbox(p.w + 40, p.h + 40, 22, 18), std("#ffffff")), g, 0, 0, -13);
      put(mesh(rbox(p.w + 54, p.h + 54, 8, 24), glow(p.art === "world-map" ? "#ffd98f" : "#bcd6ff", 0.9)), g, 0, 0, -19, false);
    }
    const el = document.createElement("canvas");
    el.width = cw;
    el.height = ch;
    const c = el.getContext("2d");
    if (!c) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
    const tex = new THREE.CanvasTexture(el);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures.add(tex);
    if (p.art === "showcase") {
      // 쇼케이스는 6초마다 다음 항목으로 넘긴다 (움직임 줄이기 설정이면 첫 항목만)
      let shown = -1;
      const update = (t: number) => {
        const index = Math.floor(t / 6);
        if (index === shown) return;
        shown = index;
        c.clearRect(0, 0, cw, ch);
        drawShowcase(c, cw, ch, { items: SAMPLE_SHOWCASE, index, sample: true, symbol: symbolImg });
        tex.needsUpdate = true;
      };
      update(0);
      animated.push(update);
    } else drawPanel(c, cw, ch, p.art, mariImg);
    put(
      mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        std("#ffffff", { map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.5, transparent: sign, alphaTest: sign ? 0.4 : 0 }),
      ),
      g, 0, 0, 0, false,
    );
  }
}
