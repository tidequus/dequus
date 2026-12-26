/**
 * 3D 층 화면 (three.js). 1층 로비, 2층 교육·커리어 센터, 3층 Team Headquarters, 5층 Executive & Data Security.
 * 걷기·앉기·충돌·길 찾기는 office-engine이 방 좌표로 계산하고, 여기서는 그 결과를 3D로 그리고 클릭한 곳을 알려 준다.
 * 방 좌표 x는 3D의 x, 방 좌표 y(깊이)는 3D의 z로 옮긴다. 캐릭터는 공식 그림을 3D 공간에 세워 보여 준다.
 */
import * as THREE from "three";

import { createActorLayer } from "./lobby-3d/actors";
import { createCameraRig } from "./lobby-3d/camera";
import { buildDecor } from "./lobby-3d/decor";
import { buildExecutiveFloor } from "./lobby-3d/executive-floor";
import { buildFurniture } from "./lobby-3d/furniture";
import { buildPanels } from "./lobby-3d/panels";
import { buildRoom } from "./lobby-3d/room";
import { buildTeamFloor } from "./lobby-3d/team-floor";
import { addLighting } from "./lobby-3d/lighting";
import { createKit, createSpace, loadTexture } from "./lobby-3d/kit";
import { ACADEMY_PALETTE, createMaterials, EXECUTIVE_PALETTE, LOBBY_PALETTE, TEAM_PALETTE } from "./lobby-3d/materials";
import { createPipeline, pickQuality, QUALITY_SETTINGS } from "./lobby-3d/pipeline";
import { createProps } from "./lobby-3d/props";
import { ROOM_WIDTH, type Decor, type FloorPlan, type Panel, type Pt } from "./office-floors";

/** 소파·1인 소파에 앉았을 때 발밑 높이 (배율 1 기준) */
const SEAT_LIFT = 120;
/** 3층 책상·회의 의자에 앉았을 때 발밑 높이: 좌판 윗면(76) − 그림의 엉덩이 높이(발에서 65px × 캐릭터 배율 0.58) */
const CHAIR_SIT_LIFT = 38;
/** 3층 의자에 앉은 캐릭터를 카메라 쪽으로 당기는 거리: 내려다보는 그림이 뒤로 기울어 등받이(좌판 위 108)에 파묻히지 않을 만큼 */
const CHAIR_NUDGE = 260;

export { ACTOR_CANVAS } from "./lobby-3d/actors";
export { CHAIR_NUDGE, CHAIR_SIT_LIFT, SEAT_LIFT };

export interface ActorFrame {
  /** 캐릭터를 구분하는 값 (엔진의 Actor) */
  key: object;
  canvas: HTMLCanvasElement;
  /** 이번에 그림판을 다시 그렸으면 true */
  dirty: boolean;
  /** 방 좌표 */
  x: number;
  y: number;
  /** 발밑 높이 (앉았을 때) */
  lift: number;
  /** 앉은 캐릭터를 카메라 쪽으로 당기는 거리 (화면 크기는 그대로, 의자에 가려지지 않게). 없으면 0 */
  nudge?: number;
  /** 숨쉬기 세로 배율 */
  breath: number;
  /** 캐릭터 크기 배율 (OfficePerson.size). 이름표 크기는 그대로 */
  size: number;
  shadow: boolean;
  tag: { name: string; sub: string | null; color?: string; hover: boolean };
}

export interface LobbyFrame {
  actors: ActorFrame[];
  mark: { at: Pt; age: number } | null;
  /** 카메라가 따라갈 곳 (내 캐릭터). 없으면 방 가운데 */
  focus: Pt | null;
  overview: boolean;
  dt: number;
  time: number;
  /** true면 카메라를 바로 옮긴다 */
  snap: boolean;
}

export interface LobbyPick {
  actor: object | null;
  /** 누른 가구: 누른 곳의 x와 그 가구의 발 y (방 좌표) */
  furniture: { x: number; footY: number } | null;
  /** 누른 바닥 (방 좌표) */
  floor: Pt | null;
}

export interface LobbyScene {
  setSize: (w: number, h: number) => void;
  render: (frame: LobbyFrame) => void;
  pick: (clientX: number, clientY: number) => LobbyPick;
  /** 끌어서 돌려 보기 (화면 px) */
  rotate: (dx: number) => void;
  /** 마지막 화면을 그린 비용 (화질 단계, 그리기 호출 수 등). 성능 확인용 */
  stats: () => Record<string, number | string>;
  /** 3층 방 명패의 이름 {방 번호: 닉네임}. 다른 층은 아무것도 하지 않는다 */
  setPlaques: (names: Record<number, string>) => void;
  dispose: () => void;
}

interface LobbyOptions {
  assetBase: string;
  floorTop: number;
  floorBottom: number;
  calm: boolean;
  /** 화질 단계 high·medium·low. 없으면 기기에 맞춰 고른다 */
  quality?: string;
}

/** 그림판마다 마지막으로 그린 렌더러. 개발 모드에서는 같은 그림판에 화면이 두 번 만들어질 수 있다 */
const lastRenderer = new WeakMap<HTMLCanvasElement, THREE.WebGLRenderer>();

/** 이 브라우저가 3D(WebGL)를 그릴 수 있는지 */
export function canUseWebGL(): boolean {
  try {
    const test = document.createElement("canvas");
    return !!(test.getContext("webgl2") ?? test.getContext("webgl"));
  } catch {
    return false;
  }
}

export async function createLobbyScene(canvas: HTMLCanvasElement, plan: FloorPlan, options: LobbyOptions): Promise<LobbyScene> {
  const { assetBase, floorTop, floorBottom, calm } = options;
  const { zOf, yOf } = createSpace(floorTop);
  const W = ROOM_WIDTH;
  const zEnd = zOf(floorBottom);

  const lobby = plan.floor === 1;
  // 3층: 아트리움 대신 칸막이 사무실·복도·회의실 건물을 세운다
  const team = plan.floor === 3;
  // 5층: 아트리움에 집무실·관제실·회의실 장식을 더한다 (executive-floor)
  const executive = plan.floor === 5;
  const panels: Panel[] = plan.panels ?? [];
  const [yongiImg, mariImg, symbolImg] = await Promise.all([
    loadTexture(`${assetBase}/yongi-front.webp`),
    loadTexture(`${assetBase}/mari-front.webp`),
    // 쇼케이스 화면의 공식 심볼. 못 불러오면 심볼 없이 그린다
    panels.some((p) => p.art === "showcase") || team || executive ? loadTexture("/brand/tidequus-symbol-2d.webp").catch(() => null) : null,
  ]);

  const quality = pickQuality(options.quality);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_SETTINGS[quality].pixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // 파스텔 색이 바래지 않도록 색을 덜 건드리는 톤 매핑을 쓴다
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = QUALITY_SETTINGS[quality].shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const palette = team ? TEAM_PALETTE : lobby ? LOBBY_PALETTE : executive ? EXECUTIVE_PALETTE : ACADEMY_PALETTE;
  const mats = createMaterials(palette);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.background);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 20, 12000);
  const { textures, paint, shadowTex, glowSprite } = createKit();

  // ---------------------------------------------------------------- 방
  const reflective = QUALITY_SETTINGS[quality].reflect;
  const props = createProps({ paint, glowSprite });
  const teamFloor = team ? buildTeamFloor(scene, { paint, W, zEnd, zOf, palette, mats, props, walls: plan.walls ?? [], symbol: symbolImg }) : null;
  const { room, atrium, floor, dome } = teamFloor ?? buildRoom(scene, { paint, glowSprite, W, zEnd, zOf, lobby, palette, mats, reflective, props, executive });
  // 나무 마루는 비치지 않으므로 반사판을 깔지 않는다
  const pipeline = createPipeline(renderer, scene, camera, { quality, floor, reflect: !team });

  // 벽 화면·간판 (층 배치의 panels)
  const animated: ((t: number) => void)[] = [];
  if (executive) buildExecutiveFloor(room, { paint, glowSprite, zOf, atrium, mats, walls: plan.walls ?? [], symbol: symbolImg, animated });
  buildPanels(room, panels, { textures, zOf, atrium, mariImg, symbolImg, animated });

  // ---------------------------------------------------------------- 가구
  const furnitureRoot = buildFurniture(scene, plan.furniture, { paint, glowSprite, zOf, yongiImg, mariImg, props, symbolImg });

  // ---------------------------------------------------------------- 장식 (러그·엠블럼·홀로그램·별 조명)
  const decor: Decor[] = plan.decor ?? [];
  buildDecor(room, decor, { paint, glowSprite, zOf, animated, dome });

  // ---------------------------------------------------------------- 조명
  addLighting(scene, { W, zEnd, shadowMap: pipeline.shadowMap, kind: team ? "team" : lobby ? "lobby" : executive ? "executive" : "academy", zOf, pools: quality !== "low" });

  // ---------------------------------------------------------------- 캐릭터
  const actors = createActorLayer(scene, { textures, paint, shadowTex, zOf, camera });

  // ---------------------------------------------------------------- 카메라
  const rig = createCameraRig(camera, { W, zEnd, floorTop, floorBottom, zOf, calm, plan: team ? "team" : "atrium" });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  return {
    setSize: (w, h) => {
      renderer.setSize(w, h, false);
      pipeline.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    render: (frame) => {
      const t = calm ? 0 : frame.time;
      animated.forEach((fn) => fn(t));
      actors.sync(frame);
      rig.aim(frame);
      // 같은 그림판을 다른 렌더러가 썼으면 GL 상태를 다시 맞춘다 (매 프레임 맞추면 느려진다)
      if (lastRenderer.get(canvas) !== renderer) {
        renderer.resetState();
        lastRenderer.set(canvas, renderer);
      }
      pipeline.render();
    },
    pick: (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const { actor: actorHit, dist: actorDist } = actors.pickActor(raycaster, camera);
      let actor: object | null = actorHit;
      // 빛 번짐·조각상 그림(스프라이트)은 누르는 대상에서 뺀다 (뒤의 의자를 가린다)
      const fh = raycaster.intersectObjects(furnitureRoot.children, true).find((h) => h.object instanceof THREE.Mesh);
      let furniture: LobbyPick["furniture"] = null;
      if (fh && fh.distance < actorDist) {
        actor = null;
        let o: THREE.Object3D | null = fh.object;
        while (o && typeof o.userData.footY !== "number") o = o.parent;
        const footY: unknown = o?.userData.footY;
        if (typeof footY === "number") furniture = { x: fh.point.x, footY };
      }
      const p = new THREE.Vector3();
      const onFloor = raycaster.ray.intersectPlane(floorPlane, p);
      return { actor, furniture, floor: onFloor ? [p.x, yOf(p.z)] : null };
    },
    rotate: (dx) => {
      rig.rotate(dx);
    },
    stats: () => pipeline.stats(),
    setPlaques: (names) => {
      if (!teamFloor) return;
      for (const [roomNumber, name] of Object.entries(names)) teamFloor.setPlaque(Number(roomNumber), name);
    },
    dispose: () => {
      actors.dispose();
      pipeline.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
          // 스프라이트는 three.js가 함께 쓰는 판을 쓰므로 판은 지우지 않는다
          if (o instanceof THREE.Mesh) o.geometry.dispose();
          const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
        // 여러 개를 한 번에 그리는 판의 위치 버퍼, 조명의 그림자 지도
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (o instanceof THREE.Light) o.dispose();
      });
      textures.forEach((t) => t.dispose());
      textures.clear();
      renderer.dispose();
    },
  };
}
