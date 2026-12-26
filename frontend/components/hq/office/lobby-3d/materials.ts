/**
 * 3D 층 화면의 공용 재질(PBR). 층마다 색 묶음(Palette)만 다르게 주고, 같은 재질은 한 번만 만들어 함께 쓴다.
 * 재질은 장면을 닫을 때 office-lobby-3d의 dispose()가 장면을 돌며 해제한다.
 */
import * as THREE from "three";

/** 층의 색 묶음 */
export interface Palette {
  /** 장면 배경 (벽 너머로 보이는 색) */
  background: string;
  /** 아래층 벽, 위층 벽 */
  wall: string;
  wallUpper: string;
  /** 벽 아래 걸레받이 */
  base: string;
  /** 바닥 타일 바탕과 줄눈 */
  floor: string;
  /** 바닥 대리석 판의 두 번째 바탕색, 결 색 (r,g,b) */
  floorAlt: string;
  vein: string;
  floorLine: string;
  /** 금빛 테두리, 따뜻한 간접 조명 */
  gold: string;
  goldGlow: string;
  /** 차가운 간접 조명 (난간 아래·화면 테두리) */
  coolGlow: string;
  /** 유리 색 */
  glass: string;
}

export const LOBBY_PALETTE: Palette = {
  background: "#efe9fb",
  wall: "#f8e9d6",
  wallUpper: "#e7dcf3",
  base: "#d9cdea",
  floor: "#f3ece4",
  floorAlt: "#e8e0d8",
  vein: "132,120,128",
  floorLine: "rgba(214,184,128,0.6)",
  gold: "#f2cd86",
  goldGlow: "#ffd9a0",
  coolGlow: "#bcd6ff",
  glass: "#dcecff",
};

export const ACADEMY_PALETTE: Palette = {
  background: "#e9eefc",
  wall: "#e9effd",
  wallUpper: "#dfdef2",
  base: "#cdd4ec",
  floor: "#eff1f6",
  floorAlt: "#e3e5eb",
  vein: "118,124,146",
  floorLine: "rgba(214,184,128,0.55)",
  gold: "#f2cd86",
  goldGlow: "#ffdcaa",
  coolGlow: "#a9cbff",
  glass: "#d6e8ff",
};

/** 3층 Team Headquarters: 크림·아이보리 벽, 밝은 돌 복도, 절제한 금빛 */
export const TEAM_PALETTE: Palette = {
  background: "#efeae1",
  wall: "#f6f1e6",
  wallUpper: "#efe8da",
  base: "#d8c8ae",
  floor: "#f1ebdf",
  floorAlt: "#e8e0d1",
  vein: "150,124,96",
  floorLine: "rgba(196,166,112,0.45)",
  gold: "#d6b678",
  goldGlow: "#f1d9a8",
  coolGlow: "#cddbef",
  glass: "#e6eff7",
};

/** 5층 Executive & Data Security: 흰 대리석·아이보리 바탕에 따뜻한 금(5층 강조색 #e3b54f 계열), 보조로 남색·라벤더 */
export const EXECUTIVE_PALETTE: Palette = {
  background: "#eeeaf8",
  wall: "#f8f4ee",
  wallUpper: "#e9e4f4",
  base: "#d6cde6",
  floor: "#f6f3ee",
  floorAlt: "#ebe6e0",
  vein: "124,118,140",
  floorLine: "rgba(222,186,104,0.62)",
  gold: "#e3b54f",
  goldGlow: "#ffd98f",
  coolGlow: "#b9c4ff",
  glass: "#dfe6ff",
};

/** 층 하나에서 함께 쓰는 재질 */
export function createMaterials(p: Palette) {
  return {
    wall: new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.82, side: THREE.DoubleSide }),
    wallUpper: new THREE.MeshStandardMaterial({ color: p.wallUpper, roughness: 0.85, side: THREE.DoubleSide }),
    base: new THREE.MeshStandardMaterial({ color: p.base, roughness: 0.6 }),
    /** 흰 래커 (기둥·발코니·틀) */
    lacquer: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.32, metalness: 0.02 }),
    /** 진주빛 흰색 (천장·장식) */
    pearl: new THREE.MeshStandardMaterial({ color: "#fbf8ff", roughness: 0.55 }),
    /** 천장: 아래에서 보므로 빛을 덜 받아도 밝게 보이도록 조금 스스로 빛난다 */
    ceiling: new THREE.MeshStandardMaterial({ color: "#fbf8ff", emissive: "#f6efff", emissiveIntensity: 0.28, roughness: 0.7, side: THREE.DoubleSide }),
    /** 금: 거울처럼 번쩍이지 않게 살짝 거친 붓 마감 */
    gold: new THREE.MeshStandardMaterial({ color: p.gold, roughness: 0.4, metalness: 0.7 }),
    goldGlow: new THREE.MeshStandardMaterial({ color: p.goldGlow, emissive: p.goldGlow, emissiveIntensity: 0.6, roughness: 0.4 }),
    coolGlow: new THREE.MeshStandardMaterial({ color: p.coolGlow, emissive: p.coolGlow, emissiveIntensity: 0.9, roughness: 0.4 }),
    /** 난간 유리: 살짝 비치고 환경을 반사한다 */
    glass: new THREE.MeshStandardMaterial({
      color: p.glass,
      transparent: true,
      opacity: 0.26,
      roughness: 0.04,
      metalness: 0.1,
      envMapIntensity: 1.4,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    /** 천장 등 (빛나는 원판) */
    lamp: new THREE.MeshStandardMaterial({ color: "#fffaf0", emissive: "#fff6e4", emissiveIntensity: 2.2, roughness: 0.3 }),
  };
}

export type Materials = ReturnType<typeof createMaterials>;
