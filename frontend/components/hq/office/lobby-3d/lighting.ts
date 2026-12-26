/**
 * 3D 층 화면의 조명: 은은한 하늘빛, 그림자를 만드는 햇빛(돔 쪽에서), 반대쪽 보조광, 돔 아래 따뜻한 빛,
 * 그리고 구역마다 색온도가 다른 빛 웅덩이(라운지는 따뜻하게, 학습은 맑은 흰빛, 상담은 은은하게, 전시는 모아서).
 * 환경 반사는 pipeline이 맡고, 여기서는 직접광만 둔다.
 */
import * as THREE from "three";

interface LightingOptions {
  /** 방 가로 길이와 바닥 맨 아래의 z (3D 길이) */
  W: number;
  zEnd: number;
  /** 그림자 지도 크기 (화질 단계별) */
  shadowMap: number;
  /** 층 종류: 1층 로비(더 따뜻한 빛), 2층 교육 센터, 3층 Team Headquarters, 5층 Executive & Data Security */
  kind: "lobby" | "academy" | "team" | "executive";
  /** 방 좌표 y → 3D z */
  zOf: (y: number) => number;
  /** 구역 빛 웅덩이를 켠다 (낮은 화질에서는 끈다) */
  pools: boolean;
}

/** 구역 빛: 방 좌표 [x, y], 높이, 색, 세기, 닿는 거리(거리에 따라 줄지 않고 이 거리에서 부드럽게 끝난다). spot이면 위에서 아래로 모아 비춘다 */
interface Pool {
  at: [number, number];
  lift: number;
  color: string;
  power: number;
  reach: number;
  spot?: boolean;
}

const POOLS: Record<LightingOptions["kind"], Pool[]> = {
  lobby: [
    // 양쪽 라운지: 소파 둘레의 따뜻한 등빛 (환영 공간)
    { at: [600, 960], lift: 520, color: "#ffc993", power: 0.5, reach: 1100 },
    { at: [2744, 960], lift: 520, color: "#ffc993", power: 0.5, reach: 1100 },
    // 안내 데스크: 손님을 맞는 밝고 따뜻한 빛
    { at: [1672, 760], lift: 700, color: "#ffe2bd", power: 0.9, reach: 900, spot: true },
    // 뒤쪽 양 날개: 업무 책상(맑은 흰빛)과 상담 테이블(은은한 빛)
    { at: [600, 620], lift: 480, color: "#f1f4ff", power: 0.3, reach: 800 },
    { at: [2744, 640], lift: 480, color: "#ffe6cc", power: 0.25, reach: 800 },
  ],
  academy: [
    // Learning: 집중하는 맑은 흰빛
    { at: [664, 760], lift: 560, color: "#f2f6ff", power: 0.4, reach: 1200 },
    // 그룹 스터디: 조금 따뜻한 독서등 빛
    { at: [630, 1080], lift: 480, color: "#ffe4c4", power: 0.35, reach: 900 },
    // Showcase: 전시대와 조각상에 모은 빛
    { at: [1672, 580], lift: 900, color: "#fff3e0", power: 1.4, reach: 1400, spot: true },
    // Career: 상담·면접실 같은 은은하고 차분한 빛
    { at: [2580, 700], lift: 460, color: "#ffd9b5", power: 0.22, reach: 900 },
    // 라운지: 호텔 라운지 같은 따뜻한 빛
    { at: [2725, 1020], lift: 500, color: "#ffc993", power: 0.45, reach: 1100 },
  ],
  team: [
    // 개인 사무실(모서리 네 곳): 책상 위 일하기 좋은 중간 색온도의 빛
    { at: [560, 620], lift: 420, color: "#fff1dc", power: 0.3, reach: 900 },
    { at: [2784, 620], lift: 420, color: "#fff1dc", power: 0.3, reach: 900 },
    { at: [560, 1040], lift: 420, color: "#fff1dc", power: 0.3, reach: 900 },
    { at: [2784, 1040], lift: 420, color: "#fff1dc", power: 0.3, reach: 900 },
    // 오너 사무실: 엠블럼 벽과 임원 책상을 비추는 따뜻한 빛
    { at: [1672, 560], lift: 600, color: "#ffe6c4", power: 0.6, reach: 900, spot: true },
    // 회의실: 테이블에 모은 맑은 흰빛
    { at: [1672, 960], lift: 700, color: "#f6f8ff", power: 0.8, reach: 900, spot: true },
  ],
  executive: [
    // 오너 집무실: 메달리온과 집무 책상에 모으는 따뜻한 금빛
    { at: [1672, 600], lift: 900, color: "#ffe7bf", power: 1.2, reach: 1300, spot: true },
    // 전략 회의실: 테이블 위 맑은 흰빛
    { at: [620, 720], lift: 560, color: "#f4f6ff", power: 0.42, reach: 1000 },
    // AI·데이터 보안 관제실: 이 구역만 남색·보라빛
    { at: [2760, 620], lift: 460, color: "#8f8cff", power: 0.55, reach: 1000 },
    { at: [2760, 860], lift: 380, color: "#7fb0ff", power: 0.35, reach: 800 },
    // 앞쪽 라운지 둘: 따뜻한 등빛
    { at: [560, 1060], lift: 500, color: "#ffcf9e", power: 0.42, reach: 1000 },
    { at: [2780, 1070], lift: 500, color: "#ffcf9e", power: 0.38, reach: 1000 },
  ],
};

export function addLighting(scene: THREE.Scene, { W, zEnd, shadowMap, kind, zOf, pools }: LightingOptions) {
  const lobby = kind === "lobby";
  // 하늘빛은 낮추고 햇빛을 높여 밝은 곳과 그늘의 차이를 만든다
  scene.add(new THREE.HemisphereLight("#f6f1ff", lobby ? "#e9d8d0" : "#d9dcea", 0.36));
  // 5층은 1층의 따뜻한 빛과 2·4층의 맑은 빛 사이
  const executive = kind === "executive";
  const sun = new THREE.DirectionalLight(lobby ? "#ffefd9" : executive ? "#fff2e2" : "#fff6ea", 1.9);
  sun.position.set(W * 0.38, 2700, zEnd * 0.35 + 1500);
  sun.target.position.set(W / 2, 0, zEnd * 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowMap, shadowMap);
  const sc = sun.shadow.camera;
  sc.left = -2500;
  sc.right = 2500;
  sc.top = 1900;
  sc.bottom = -1900;
  sc.near = 200;
  sc.far = 7000;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 2;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(lobby ? "#e8dcff" : "#dbe6ff", 0.38);
  fill.position.set(W * 0.85, 1500, zEnd + 1800);
  scene.add(fill);
  // 돔 아래에서 퍼지는 따뜻한 빛 (가운데 광장을 밝힌다)
  const dome = new THREE.PointLight(lobby ? "#ffe6c4" : executive ? "#fff0da" : "#e6eeff", 0.9, 2600, 1.2);
  dome.position.set(W / 2, 1150, 600);
  scene.add(dome);
  if (!pools) return;
  for (const p of POOLS[kind]) {
    const [x, y] = p.at;
    const z = zOf(y);
    if (p.spot) {
      const spot = new THREE.SpotLight(p.color, p.power, p.reach + p.lift, 0.55, 0.7, 0);
      spot.position.set(x, p.lift, z + 120);
      spot.target.position.set(x, 0, z);
      scene.add(spot, spot.target);
    } else {
      const lamp = new THREE.PointLight(p.color, p.power, p.reach, 0);
      lamp.position.set(x, p.lift, z);
      scene.add(lamp);
    }
  }
}
