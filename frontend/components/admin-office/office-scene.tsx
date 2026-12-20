"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cn } from "@/lib/utils";
import { DEPARTMENT_COLORS, ROOM_CELLS, agentIdentity, type DepartmentName, type OfficeAgent } from "./agents";
import {
  ModelKit,
  createDesk,
  createDragon,
  createHorse,
  createPlant,
  createRoundedSlabGeometry,
  createServerRoom,
  type Character,
  type RackLed,
} from "./office-models";

const CELL = 7.4;
const FLOOR_SIZE = CELL * 3 + 0.6;
const HOME_TARGET = new THREE.Vector3(0, 0.5, 0);
const HOME_OFFSET = new THREE.Vector3(19, 17, 19);
const FLY_MS = 600;
/** 이만큼(px) 넘게 움직이면 드래그(회전)로 보고 선택하지 않는다. */
const DRAG_THRESHOLD = 6;
const LABEL_HEIGHT = { orchestrator: 2.85, infra: 2.7, agent: 2.1 } as const;
// 선택했을 때 카메라 위치(대상 기준)와 바라볼 높이. 명패까지 화면에 들어오게 한다.
const FOCUS_OFFSET = {
  orchestrator: new THREE.Vector3(7.2, 6.4, 7.2),
  infra: new THREE.Vector3(8.4, 7.2, 8.4),
  agent: new THREE.Vector3(5.8, 5.2, 5.8),
} as const;
const FOCUS_HEIGHT = 1.2;

// 사이트 토큰(globals.css)에 없는 장면 전용 값. 칸막이는 연한 청록(민트).
const SCENE_ONLY = {
  light: { partition: 0xbfe8de, ambient: 0.85, sun: 0.95, sky: 0xffffff },
  dark: { partition: 0x4e9a92, ambient: 0.65, sun: 0.85, sky: 0xc2f0e4 },
} as const;

function roomCenter(department: DepartmentName): [number, number] {
  const [column, row] = ROOM_CELLS[department];
  return [column * CELL, row * CELL];
}

export type OfficeSceneProps = {
  /** 장면에 자리가 있는 에이전트 (agents.ts의 SEATED_AGENTS) */
  agents: OfficeAgent[];
  selectedCode: string | null;
  hoveredCode: string | null;
  showNameplates: boolean;
  reduceMotion: boolean;
  /** 값이 바뀔 때마다 처음 시점으로 돌아간다. */
  resetToken: number;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
  /** WebGL을 만들 수 없을 때 (2D로 바꾼다) */
  onUnavailable: () => void;
};

type AgentEntry = {
  agent: OfficeAgent;
  anchor: THREE.Group;
  character: Character | null;
  phase: number;
  labelHeight: number;
};

type SceneApi = {
  entries: Map<string, AgentEntry>;
  flyTo: (target: THREE.Vector3, offset: THREE.Vector3) => void;
  homeOffset: () => THREE.Vector3;
};

export function OfficeScene({
  agents,
  selectedCode,
  hoveredCode,
  showNameplates,
  reduceMotion,
  resetToken,
  onHover,
  onSelect,
  onUnavailable,
}: OfficeSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<SceneApi | null>(null);
  // 명패 요소. 애니메이션 루프가 위치(transform)를 직접 바꿔서 React를 다시 그리지 않는다.
  const platesRef = useRef(new Map<string, HTMLDivElement>());
  // 애니메이션 루프와 이벤트 처리기가 읽는 최신 값
  const liveRef = useRef({ selectedCode, hoveredCode, reduceMotion, onHover, onSelect, onUnavailable });

  useEffect(() => {
    liveRef.current = { selectedCode, hoveredCode, reduceMotion, onHover, onSelect, onUnavailable };
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      liveRef.current.onUnavailable();
      return;
    }

    const kit = new ModelKit();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const background = new THREE.Color();
    scene.background = background;
    scene.fog = new THREE.Fog(background, 55, 110);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 200);
    const homeOffset = () => {
      // 세로로 긴 화면(휴대폰)에서는 사무실이 잘리지 않게 조금 더 멀리서 본다.
      const factor = camera.aspect < 1 ? Math.min(1.7, 0.95 / camera.aspect) : 1;
      return HOME_OFFSET.clone().multiplyScalar(Math.max(factor, 1));
    };
    camera.position.copy(HOME_TARGET).add(homeOffset());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.copy(HOME_TARGET);
    // 위아래 25°~70°: 바닥 밑이 보이지 않게 한다. 거리 제한으로 너무 멀어지거나 바닥 안으로 들어가지 않는다.
    controls.minPolarAngle = THREE.MathUtils.degToRad(25);
    controls.maxPolarAngle = THREE.MathUtils.degToRad(70);
    controls.minDistance = 7;
    controls.maxDistance = 56;
    controls.enablePan = false;
    controls.autoRotateSpeed = 0.35;

    // 사용자가 만지거나 카메라가 이동하면 자동 회전을 멈춘다.
    let autoRotateWanted = true;
    let fly: {
      start: number;
      fromPosition: THREE.Vector3;
      fromTarget: THREE.Vector3;
      toPosition: THREE.Vector3;
      toTarget: THREE.Vector3;
    } | null = null;

    const flyTo = (target: THREE.Vector3, offset: THREE.Vector3) => {
      autoRotateWanted = false;
      const toPosition = target.clone().add(offset);
      if (liveRef.current.reduceMotion) {
        fly = null;
        camera.position.copy(toPosition);
        controls.target.copy(target);
        return;
      }
      fly = {
        start: performance.now(),
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toPosition,
        toTarget: target.clone(),
      };
    };
    const onControlStart = () => {
      autoRotateWanted = false;
      fly = null;
    };
    controls.addEventListener("start", onControlStart);

    // 조명: 부드러운 스튜디오 조명
    const ambient = new THREE.AmbientLight(0xffffff, SCENE_ONLY.light.ambient);
    scene.add(ambient);
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0xe5dbfa, 0.55);
    hemisphere.position.set(0, 20, 0);
    scene.add(hemisphere);
    const sun = new THREE.DirectionalLight(0xffffff, SCENE_ONLY.light.sun);
    sun.position.set(14, 24, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    // 테마를 따라 색이 바뀌는 재질
    const slabMat = kit.own(new THREE.MeshStandardMaterial({ roughness: 0.68 }));
    const tileMat = kit.own(new THREE.MeshStandardMaterial({ roughness: 0.75 }));
    const centerTileMat = kit.own(new THREE.MeshStandardMaterial({ roughness: 0.75 }));
    const wallMat = kit.own(new THREE.MeshStandardMaterial({ roughness: 0.65 }));
    const partitionMat = kit.own(new THREE.MeshStandardMaterial({ roughness: 0.55 }));

    const applyTheme = () => {
      const root = document.documentElement;
      const style = getComputedStyle(root);
      const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
      const sceneOnly = root.classList.contains("dark") ? SCENE_ONLY.dark : SCENE_ONLY.light;
      background.setStyle(token("--background", "#f0eafd"));
      scene.fog?.color.copy(background);
      slabMat.color.setStyle(token("--border", "#d9ccf5"));
      tileMat.color.setStyle(token("--muted", "#eae2fb"));
      centerTileMat.color.setStyle(token("--secondary", "#e5dbfa"));
      wallMat.color.setStyle(token("--secondary", "#e5dbfa"));
      partitionMat.color.setHex(sceneOnly.partition);
      hemisphere.groundColor.setStyle(token("--secondary", "#e5dbfa"));
      hemisphere.color.setHex(sceneOnly.sky);
      ambient.intensity = sceneOnly.ambient;
      sun.intensity = sceneOnly.sun;
    };
    applyTheme();
    // 사이트 테마는 <html>의 dark 클래스로 바뀐다.
    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // 섬처럼 떠 있는 둥근 바닥
    const slab = new THREE.Mesh(kit.own(createRoundedSlabGeometry(FLOOR_SIZE, 1.15, FLOOR_SIZE, 1.1)), slabMat);
    slab.receiveShadow = true;
    scene.add(slab);

    // 3×3 방 바닥 타일과 방마다 부서 색 조명 띠
    const tileGeo = kit.geometry("room-tile", () => new THREE.BoxGeometry(CELL - 0.16, 0.06, CELL - 0.16));
    const stripGeo = kit.geometry("room-strip", () => new THREE.BoxGeometry(1.6, 0.06, 0.14));
    (Object.keys(ROOM_CELLS) as DepartmentName[]).forEach((department) => {
      const [cx, cz] = roomCenter(department);
      const tile = new THREE.Mesh(tileGeo, department === "총괄실" ? centerTileMat : tileMat);
      tile.position.set(cx, 0.03, cz);
      tile.receiveShadow = true;
      scene.add(tile);
      if (department === "총괄실") return;
      const color = DEPARTMENT_COLORS[department];
      const strip = new THREE.Mesh(
        stripGeo,
        kit.standard(`strip-${color}`, { color: new THREE.Color(color), emissive: new THREE.Color(color), emissiveIntensity: 0.45 }),
      );
      strip.position.set(cx, 0.09, cz - (CELL / 2 - 0.35));
      scene.add(strip);
    });

    // 뒤쪽 낮은 벽 두 면
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_SIZE - 0.4, 2.2, 0.32), wallMat);
    backWall.position.set(0, 1.1, -FLOOR_SIZE / 2 + 0.18);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, FLOOR_SIZE - 0.4), wallMat);
    leftWall.position.set(-FLOOR_SIZE / 2 + 0.18, 1.1, 0);
    for (const wall of [backWall, leftWall]) {
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);
    }

    // 통로를 남긴 민트 칸막이
    for (const [px, pz, pw, pd] of [
      [-CELL / 2, -CELL, 0.22, 3.6],
      [-CELL / 2, CELL, 0.22, 3.6],
      [CELL / 2, -CELL, 0.22, 3.6],
      [CELL / 2, CELL, 0.22, 3.6],
      [-CELL, -CELL / 2, 3.6, 0.22],
      [CELL, -CELL / 2, 3.6, 0.22],
      [-CELL, CELL / 2, 3.6, 0.22],
      [CELL, CELL / 2, 3.6, 0.22],
    ]) {
      const partition = new THREE.Mesh(kit.geometry(`partition-${pw}-${pd}`, () => new THREE.BoxGeometry(pw, 1.45, pd)), partitionMat);
      partition.position.set(px, 0.725, pz);
      partition.castShadow = true;
      partition.receiveShadow = true;
      scene.add(partition);
    }

    for (const [px, pz] of [
      [-10.2, -10.2],
      [10.2, -10.2],
      [-3.5, -3.5],
      [3.5, -3.5],
      [-3.5, 3.5],
      [3.5, 3.5],
      [10.2, 10.2],
    ]) {
      const plant = createPlant(kit);
      plant.position.set(px, 0.05, pz);
      scene.add(plant);
    }

    // 가운데 원탁
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.35, 0.18, 32),
      kit.standard("desk", { color: 0xdcc7be, roughness: 0.55, metalness: 0.05 }),
    );
    table.position.set(0, 0.72, 0.2);
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);
    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.9, 0.72, 16),
      kit.standard("desk-leg", { color: 0xb9a29b, roughness: 0.65, metalness: 0.05 }),
    );
    tableBase.position.set(0, 0.36, 0.2);
    scene.add(tableBase);

    // 원탁에서 각 방으로 이어지는 빛나는 점선 길과 그 위를 흐르는 빛 알갱이
    const flowDotGeo = kit.geometry("flow-dot", () => new THREE.BoxGeometry(0.24, 0.04, 0.24));
    const orbGeo = kit.geometry("flow-orb", () => new THREE.SphereGeometry(0.14, 10, 10));
    const orbs: { mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; speed: number; offset: number }[] = [];
    (Object.keys(ROOM_CELLS) as DepartmentName[]).forEach((department, index) => {
      if (department === "총괄실") return;
      const [cx, cz] = roomCenter(department);
      const color = DEPARTMENT_COLORS[department];
      const start = new THREE.Vector3(0, 0.09, 0);
      const end = new THREE.Vector3(cx * 0.78, 0.09, cz * 0.78);
      const dotMat = kit.standard(`flow-${color}`, {
        color: new THREE.Color(color),
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      for (let i = 1; i < 9; i++) {
        const dot = new THREE.Mesh(flowDotGeo, dotMat);
        dot.position.lerpVectors(start, end, i / 9);
        scene.add(dot);
      }
      const orb = new THREE.Mesh(
        orbGeo,
        kit.standard(`orb-${color}`, { color: 0xffffff, emissive: new THREE.Color(color), emissiveIntensity: 1.5 }),
      );
      orb.position.copy(start);
      scene.add(orb);
      orbs.push({ mesh: orb, start, end, speed: 0.28 + (index % 4) * 0.035, offset: (index * 0.37) % 1 });
    });

    // 선택 고리 (부서 색)
    const ringMat = kit.own(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    const ring = new THREE.Mesh(kit.own(new THREE.RingGeometry(0.72, 0.96, 32)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    // 캐릭터와 책상
    const entries = new Map<string, AgentEntry>();
    const clickable: THREE.Object3D[] = [];
    let leds: RackLed[] = [];
    const hitMat = kit.own(new THREE.MeshBasicMaterial({ visible: false }));

    agents.forEach((agent, index) => {
      if (!agent.seat) return;
      const [rx, rz] = roomCenter(agent.department);
      const anchor = new THREE.Group();
      anchor.position.set(rx + agent.seat.x, 0.06, rz + agent.seat.z);
      scene.add(anchor);

      let character: Character | null = null;
      const holder = new THREE.Group();
      holder.rotation.y = agent.seat.facing;
      anchor.add(holder);

      if (agent.kind === "orchestrator") {
        character = createDragon(kit);
        holder.add(character.root);
      } else if (agent.kind === "infra") {
        const room = createServerRoom(kit, agent.color);
        leds = room.leds;
        holder.add(room.group);
        // 서버실은 방 전체를 누를 수 있게 보이지 않는 상자를 둔다.
        const hitBox = new THREE.Mesh(kit.own(new THREE.BoxGeometry(5.2, 2.5, 4.0)), hitMat);
        hitBox.position.set(0, 1.25, 0);
        holder.add(hitBox);
      } else {
        const desk = createDesk(kit, agent.color);
        desk.position.set(0, 0, 0.72);
        holder.add(desk);
        character = createHorse(kit, agent.color);
        holder.add(character.root);
      }

      holder.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData.agentCode = agent.code;
          clickable.push(child);
        }
      });

      entries.set(agent.code, {
        agent,
        anchor,
        character,
        // 캐릭터마다 동작 시작 시점을 다르게 한다.
        phase: index * 0.73 + ((index * 37) % 10) * 0.15,
        labelHeight: LABEL_HEIGHT[agent.kind],
      });
    });

    apiRef.current = { entries, flyTo, homeOffset };

    // 마우스 올리기·누르기. 드래그(회전)와 탭(선택)을 움직인 거리로 구분한다.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downAt: { x: number; y: number } | null = null;
    let lastHover: string | null = null;

    const pick = (event: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(clickable, false)[0];
      const code: unknown = hit?.object.userData.agentCode;
      return typeof code === "string" ? code : null;
    };
    const setHover = (code: string | null) => {
      if (code === lastHover) return;
      lastHover = code;
      renderer.domElement.style.cursor = code ? "pointer" : "grab";
      liveRef.current.onHover(code);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || downAt) return;
      setHover(pick(event));
    };
    const onPointerDown = (event: PointerEvent) => {
      downAt = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      const start = downAt;
      downAt = null;
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_THRESHOLD) return;
      const code = pick(event);
      if (code) liveRef.current.onSelect(code);
    };
    const onPointerLeave = () => setHover(null);
    const canvas = renderer.domElement;
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("pointercancel", onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 화면 밖으로 스크롤되면 그리기를 멈춘다.
    let inView = true;
    let frameId = 0;
    const projected = new THREE.Vector3();
    const scaleTarget = new THREE.Vector3();

    const frame = (now: number) => {
      frameId = 0;
      if (!inView) return;
      const t = now * 0.001;
      const { reduceMotion: still, hoveredCode: hovered, selectedCode: selected } = liveRef.current;

      if (fly) {
        const progress = Math.min((now - fly.start) / FLY_MS, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        camera.position.lerpVectors(fly.fromPosition, fly.toPosition, ease);
        controls.target.lerpVectors(fly.fromTarget, fly.toTarget, ease);
        if (progress >= 1) fly = null;
      }
      controls.autoRotate = autoRotateWanted && !still;
      controls.update();

      const selectedEntry = selected ? entries.get(selected) : undefined;
      ring.visible = Boolean(selectedEntry);
      if (selectedEntry) {
        ring.position.set(selectedEntry.anchor.position.x, 0.12, selectedEntry.anchor.position.z);
        ringMat.color.setStyle(selectedEntry.agent.color);
        const pulse = still ? 1 : 1 + Math.sin(t * 4) * 0.08;
        ring.scale.set(pulse, pulse, 1);
      }

      entries.forEach(({ agent, character, phase }) => {
        if (!character) return;
        const isHovered = hovered === agent.code;
        const scale = isHovered ? 1.12 : 1;
        character.root.scale.lerp(scaleTarget.set(scale, scale, scale), 0.16);
        if (still) return;

        const { parts } = character;
        // 숨 쉬듯 위아래, 4초쯤마다 눈 깜빡임
        parts.body.position.y = Math.sin(t * 2.2 + phase) * 0.032;
        const blink = (t + phase) % 4.2 > 4.05 ? 0.12 : 1;
        parts.eyes.forEach((eye) => {
          eye.scale.y = blink;
        });
        if (agent.kind === "orchestrator") {
          // 꼬리 흔들기, 고개 돌려 둘러보기, 왕관 반짝
          if (parts.tail) parts.tail.rotation.y = Math.sin(t * 1.8 + phase) * 0.35;
          parts.head.rotation.y = Math.sin(t * 0.65 + phase) * 0.32;
          if (parts.crown) parts.crown.rotation.y = t * 0.5;
        } else {
          // 키보드 치는 손, 갈기 살랑, 고개 갸웃. 마우스를 올리면 손을 흔든다.
          parts.leftArm.rotation.x = 1.05 + Math.sin(t * 9.5 + phase) * 0.08;
          parts.rightArm.rotation.x = isHovered ? -0.6 + Math.sin(t * 12) * 0.35 : 1.05 + Math.cos(t * 9.5 + phase) * 0.08;
          if (parts.mane) parts.mane.rotation.z = Math.sin(t * 2.5 + phase) * 0.05;
          parts.head.rotation.z = Math.sin(t * 1.1 + phase) * 0.06;
        }
      });

      if (!still) {
        orbs.forEach((orb) => {
          const p = (t * orb.speed + orb.offset) % 1;
          orb.mesh.position.lerpVectors(orb.start, orb.end, p);
          orb.mesh.position.y = 0.12 + Math.sin(p * Math.PI) * 0.08;
        });
        leds.forEach((led) => {
          led.material.emissiveIntensity = Math.sin(t * 5 + led.phase) > 0 ? 1.8 : 0.25;
        });
      }

      renderer.render(scene, camera);

      // HTML 명패를 캐릭터 머리 위로 옮긴다 (React 상태를 거치지 않음).
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      platesRef.current.forEach((plate, code) => {
        const entry = entries.get(code);
        if (!entry) return;
        projected.set(entry.anchor.position.x, entry.anchor.position.y + entry.labelHeight, entry.anchor.position.z);
        projected.project(camera);
        const visible = projected.z < 1 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05;
        plate.style.visibility = visible ? "visible" : "hidden";
        plate.style.transform = `translate3d(${(projected.x * 0.5 + 0.5) * w}px, ${(-projected.y * 0.5 + 0.5) * h}px, 0)`;
      });

      frameId = requestAnimationFrame(frame);
    };

    const viewObserver = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? true;
      if (inView && !frameId) frameId = requestAnimationFrame(frame);
    });
    viewObserver.observe(container);
    frameId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameId);
      apiRef.current = null;
      themeObserver.disconnect();
      resizeObserver.disconnect();
      viewObserver.disconnect();
      controls.removeEventListener("start", onControlStart);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointercancel", onPointerLeave);
      controls.dispose();
      // 장면의 모든 geometry·material을 정리한다 (공유 재질은 kit이 한 번 더 정리해도 안전하다).
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      });
      kit.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [agents]);

  // 선택하면 카메라가 그 캐릭터 쪽으로 다가간다.
  useEffect(() => {
    const api = apiRef.current;
    const entry = selectedCode ? api?.entries.get(selectedCode) : undefined;
    if (!api || !entry) return;
    const target = entry.anchor.position.clone();
    target.y += FOCUS_HEIGHT;
    api.flyTo(target, FOCUS_OFFSET[entry.agent.kind]);
  }, [selectedCode]);

  useEffect(() => {
    const api = apiRef.current;
    if (!api || resetToken === 0) return;
    api.flyTo(HOME_TARGET, api.homeOffset());
  }, [resetToken]);

  return (
    <div className="relative size-full">
      <div ref={mountRef} className="size-full touch-none" />
      {showNameplates && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {agents.map((agent) => {
            const isHovered = hoveredCode === agent.code;
            const isSelected = selectedCode === agent.code;
            return (
              <div
                key={agent.code}
                ref={(element) => {
                  if (element) platesRef.current.set(agent.code, element);
                  else platesRef.current.delete(agent.code);
                }}
                className="invisible absolute top-0 left-0"
                style={{ zIndex: isSelected ? 30 : isHovered ? 20 : 10 }}
              >
                <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center">
                  {isHovered && (
                    <div className="mb-1 animate-in rounded-lg bg-primary px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-primary-foreground shadow-md fade-in zoom-in-95">
                      {agentIdentity(agent)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelect(agent.code)}
                    onMouseEnter={() => onHover(agent.code)}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => onHover(agent.code)}
                    onBlur={() => onHover(null)}
                    aria-pressed={isSelected}
                    aria-label={`${agent.role} (${agentIdentity(agent)})`}
                    className={cn(
                      "group pointer-events-auto flex origin-bottom flex-col items-center outline-none transition-transform duration-150",
                      isHovered && "-translate-y-0.5 scale-110",
                    )}
                  >
                    <span
                      className={cn(
                        "flex items-center gap-1 rounded-full border px-1.5 py-px text-[9px] leading-tight font-bold whitespace-nowrap shadow-sm backdrop-blur-md group-focus-visible:ring-3 group-focus-visible:ring-ring/50",
                        isSelected ? "text-[#1b1433]" : "border-border bg-card/90 text-foreground",
                      )}
                      style={{
                        backgroundColor: isSelected ? agent.color : undefined,
                        borderColor: isSelected || isHovered ? agent.color : undefined,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: isSelected ? "#ffffff" : agent.color }}
                      />
                      {agent.role}
                    </span>
                    {/* 꼬리(▼): 명패가 어느 캐릭터인지 가리킨다 */}
                    <span
                      aria-hidden="true"
                      className={cn("-mt-[3px] size-1.5 rotate-45 border-r border-b", isSelected ? "" : "border-border bg-card/90")}
                      style={{
                        backgroundColor: isSelected ? agent.color : undefined,
                        borderColor: isSelected || isHovered ? agent.color : undefined,
                      }}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
