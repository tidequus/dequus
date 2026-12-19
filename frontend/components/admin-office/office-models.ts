import * as THREE from "three";

// 3D 사무실의 물체(책상, 말, 용, 화분, 서버 랙)를 만드는 함수 모음. React와 무관하다.
// 같은 모양·재질은 ModelKit으로 한 번만 만들어 공유하고, 페이지를 나갈 때 kit.dispose()로 정리한다.

type Disposable = { dispose: () => void };

export class ModelKit {
  private readonly materials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly owned: Disposable[] = [];

  /** 이름이 같으면 같은 재질을 돌려준다. */
  standard(key: string, params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    let material = this.materials.get(key);
    if (!material) {
      material = new THREE.MeshStandardMaterial(params);
      this.materials.set(key, material);
    }
    return material;
  }

  /** 이름이 같으면 같은 모양을 돌려준다. */
  geometry(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geometry = this.geometries.get(key);
    if (!geometry) {
      geometry = create();
      this.geometries.set(key, geometry);
    }
    return geometry;
  }

  /** 공유하지 않는 재질·모양도 정리 대상으로 등록한다. */
  own<T extends Disposable>(item: T): T {
    this.owned.push(item);
    return item;
  }

  dispose() {
    this.materials.forEach((material) => material.dispose());
    this.geometries.forEach((geometry) => geometry.dispose());
    this.owned.forEach((item) => item.dispose());
    this.materials.clear();
    this.geometries.clear();
    this.owned.length = 0;
  }
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) {
  const item = new THREE.Mesh(geometry, material);
  item.castShadow = shadow;
  return item;
}

/** 모서리가 둥근 두꺼운 판. 윗면이 y = 0에 오도록 맞춘다. */
export function createRoundedSlabGeometry(width: number, height: number, depth: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.min(radius, width / 2 - 0.01, depth / 2 - 0.01);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: Math.min(0.16, r * 0.4),
    bevelThickness: Math.min(0.16, height * 0.25),
  });
  geometry.rotateX(Math.PI / 2);
  geometry.computeBoundingBox();
  const top = geometry.boundingBox?.max.y ?? 0;
  geometry.translate(0, -top, 0);
  geometry.computeVertexNormals();
  return geometry;
}

/** 책상 + 노트북 + 앞쪽의 빈 아크릴 명패(왼쪽에 부서 색 점) */
export function createDesk(kit: ModelKit, accentColor: string) {
  const group = new THREE.Group();
  const deskMat = kit.standard("desk", { color: 0xdcc7be, roughness: 0.55, metalness: 0.05 });
  const legMat = kit.standard("desk-leg", { color: 0xb9a29b, roughness: 0.65, metalness: 0.05 });
  const laptopMat = kit.standard("laptop", { color: 0x6f7b8e, roughness: 0.35, metalness: 0.3 });
  const screenMat = kit.standard(`screen-${accentColor}`, {
    color: 0xcbe8ff,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.22,
    roughness: 0.2,
  });
  const plateMat = kit.standard("plate", {
    color: 0xffffff,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  const dotMat = kit.standard(`dot-${accentColor}`, {
    color: new THREE.Color(accentColor),
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  const top = mesh(kit.geometry("desk-top", () => new THREE.BoxGeometry(1.55, 0.1, 0.82)), deskMat);
  top.position.set(0, 0.68, 0);
  top.receiveShadow = true;
  group.add(top);

  const legGeo = kit.geometry("desk-leg", () => new THREE.CylinderGeometry(0.05, 0.04, 0.68, 8));
  for (const [lx, lz] of [
    [-0.66, -0.32],
    [0.66, -0.32],
    [-0.66, 0.32],
    [0.66, 0.32],
  ]) {
    const leg = mesh(legGeo, legMat);
    leg.position.set(lx, 0.34, lz);
    group.add(leg);
  }

  const base = mesh(kit.geometry("laptop-base", () => new THREE.BoxGeometry(0.55, 0.03, 0.38)), laptopMat);
  base.position.set(0, 0.745, 0.06);
  group.add(base);

  const lid = mesh(kit.geometry("laptop-lid", () => new THREE.BoxGeometry(0.55, 0.36, 0.03)), laptopMat);
  lid.position.set(0, 0.91, -0.14);
  lid.rotation.x = -0.22;
  group.add(lid);

  const display = new THREE.Mesh(kit.geometry("laptop-display", () => new THREE.PlaneGeometry(0.47, 0.28)), screenMat);
  display.position.set(0, 0, 0.017);
  lid.add(display);

  const plate = new THREE.Mesh(kit.geometry("plate", () => new THREE.BoxGeometry(0.46, 0.14, 0.04)), plateMat);
  plate.position.set(0, 0.79, 0.36);
  plate.rotation.x = -0.18;
  group.add(plate);

  const dot = new THREE.Mesh(kit.geometry("plate-dot", () => new THREE.SphereGeometry(0.032, 10, 10)), dotMat);
  dot.position.set(-0.14, 0, 0.025);
  plate.add(dot);

  return group;
}

export function createPlant(kit: ModelKit) {
  const group = new THREE.Group();
  const pot = mesh(
    kit.geometry("pot", () => new THREE.CylinderGeometry(0.28, 0.2, 0.42, 12)),
    kit.standard("pot", { color: 0xd99b82, roughness: 0.75 }),
  );
  pot.position.y = 0.21;
  group.add(pot);

  const leafMat = kit.standard("leaf", { color: 0x67c18a, roughness: 0.55 });
  for (const [x, y, z, r] of [
    [0, 0.65, 0, 0.32],
    [-0.18, 0.55, 0.12, 0.2],
    [0.18, 0.58, -0.1, 0.22],
    [0.08, 0.82, 0.06, 0.18],
  ]) {
    const leaf = mesh(kit.geometry(`leaf-${r}`, () => new THREE.SphereGeometry(r, 12, 12)), leafMat);
    leaf.position.set(x, y, z);
    group.add(leaf);
  }
  return group;
}

/** 애니메이션에서 움직이는 부분 */
export type CharacterParts = {
  body: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Mesh[];
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  /** 말의 갈기 */
  mane: THREE.Group | null;
  /** 용의 꼬리 */
  tail: THREE.Group | null;
  /** 용의 왕관 */
  crown: THREE.Group | null;
};

export type Character = { root: THREE.Group; parts: CharacterParts };

function createEyes(kit: ModelKit, head: THREE.Group, size: number, x: number, y: number, z: number) {
  const white = kit.standard("eye-white", { color: 0xffffff, roughness: 0.22 });
  const pupil = kit.standard("eye-pupil", { color: 0x0b1640, roughness: 0.2 });
  const eyeGeo = kit.geometry(`eye-${size}`, () => new THREE.SphereGeometry(size, 12, 12));
  const pupilGeo = kit.geometry(`pupil-${size}`, () => new THREE.SphereGeometry(size * 0.57, 10, 10));
  return [-x, x].map((eyeX) => {
    const eye = new THREE.Mesh(eyeGeo, white);
    eye.position.set(eyeX, y, z);
    const dot = new THREE.Mesh(pupilGeo, pupil);
    dot.position.set(0, 0, size * 0.7);
    eye.add(dot);
    head.add(eye);
    return eye;
  });
}

/** 에이전트: 남색 말, 보라 목도리, 부서 색 갈기 (왕관 없음) */
export function createHorse(kit: ModelKit, maneColor: string): Character {
  const root = new THREE.Group();
  const navy = kit.standard("horse-navy", { color: 0x0b1640, roughness: 0.42, metalness: 0.05 });
  const maneMat = kit.standard(`mane-${maneColor}`, { color: new THREE.Color(maneColor), roughness: 0.45, metalness: 0.05 });
  const scarfMat = kit.standard("scarf", { color: 0xb39ddb, roughness: 0.6, metalness: 0.02 });

  const body = new THREE.Group();
  root.add(body);

  const torso = mesh(kit.geometry("horse-torso", () => new THREE.CapsuleGeometry(0.32, 0.32, 10, 16)), navy);
  torso.position.y = 0.6;
  body.add(torso);

  const scarf = mesh(kit.geometry("horse-scarf", () => new THREE.TorusGeometry(0.28, 0.09, 10, 20)), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.88;
  body.add(scarf);

  const scarfTail = new THREE.Mesh(kit.geometry("horse-scarf-tail", () => new THREE.BoxGeometry(0.16, 0.28, 0.06)), scarfMat);
  scarfTail.position.set(0.14, 0.72, 0.26);
  scarfTail.rotation.z = 0.15;
  body.add(scarfTail);

  const armGeo = kit.geometry("horse-arm", () => new THREE.CapsuleGeometry(0.08, 0.26, 8, 10));
  const leftArm = mesh(armGeo, navy);
  leftArm.position.set(-0.28, 0.74, 0.22);
  leftArm.rotation.x = 1.05;
  body.add(leftArm);
  const rightArm = mesh(armGeo, navy);
  rightArm.position.set(0.28, 0.74, 0.22);
  rightArm.rotation.x = 1.05;
  body.add(rightArm);

  const head = new THREE.Group();
  head.position.set(0, 1.18, 0.05);
  body.add(head);

  const skull = mesh(kit.geometry("horse-skull", () => new THREE.SphereGeometry(0.37, 18, 16)), navy);
  skull.scale.set(0.95, 1.0, 1.08);
  head.add(skull);

  const snout = mesh(kit.geometry("horse-snout", () => new THREE.SphereGeometry(0.22, 14, 12)), navy);
  snout.position.set(0, -0.09, 0.34);
  snout.scale.set(0.95, 0.78, 1.1);
  head.add(snout);

  const earGeo = kit.geometry("horse-ear", () => new THREE.ConeGeometry(0.1, 0.26, 10));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, navy);
    ear.position.set(0.22 * side, 0.36, -0.05);
    ear.rotation.z = -0.22 * side;
    head.add(ear);
  }

  const eyes = createEyes(kit, head, 0.085, 0.18, 0.04, 0.31);

  const mane = new THREE.Group();
  head.add(mane);
  const bangs = mesh(kit.geometry("horse-bangs", () => new THREE.SphereGeometry(0.22, 12, 10)), maneMat);
  bangs.position.set(0, 0.28, 0.16);
  bangs.scale.set(1.25, 0.72, 0.9);
  mane.add(bangs);
  const backMane = mesh(kit.geometry("horse-back-mane", () => new THREE.CapsuleGeometry(0.16, 0.42, 8, 12)), maneMat);
  backMane.position.set(0, 0.08, -0.3);
  backMane.rotation.x = 0.28;
  mane.add(backMane);

  const tail = mesh(kit.geometry("horse-tail", () => new THREE.CapsuleGeometry(0.1, 0.3, 8, 10)), maneMat);
  tail.position.set(0, 0.46, -0.38);
  tail.rotation.x = -0.65;
  body.add(tail);

  return { root, parts: { body, head, eyes, leftArm, rightArm, mane, tail: null, crown: null } };
}

/** 총괄: 파란 용, 하늘색 뿔·등 가시, 금색 왕관, 보라 목도리 */
export function createDragon(kit: ModelKit): Character {
  const root = new THREE.Group();
  const bodyMat = kit.standard("dragon-body", { color: 0x4b74ff, roughness: 0.38, metalness: 0.06 });
  const spikeMat = kit.standard("dragon-spike", { color: 0x8fb0ff, roughness: 0.42, metalness: 0.05 });
  const bellyMat = kit.standard("dragon-belly", { color: 0xaac4ff, roughness: 0.55 });
  const scarfMat = kit.standard("scarf", { color: 0xb39ddb, roughness: 0.6, metalness: 0.02 });
  const crownMat = kit.standard("crown", {
    color: 0xf2c14e,
    roughness: 0.25,
    metalness: 0.55,
    emissive: 0xf2c14e,
    emissiveIntensity: 0.18,
  });

  const body = new THREE.Group();
  root.add(body);

  const torso = mesh(kit.geometry("dragon-torso", () => new THREE.CapsuleGeometry(0.46, 0.48, 12, 18)), bodyMat);
  torso.position.y = 0.85;
  body.add(torso);

  const belly = new THREE.Mesh(kit.geometry("dragon-belly", () => new THREE.SphereGeometry(0.35, 14, 12)), bellyMat);
  belly.position.set(0, 0.8, 0.24);
  belly.scale.set(0.9, 1.1, 0.55);
  body.add(belly);

  const scarf = mesh(kit.geometry("dragon-scarf", () => new THREE.TorusGeometry(0.38, 0.11, 10, 22)), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.24;
  body.add(scarf);

  const armGeo = kit.geometry("dragon-arm", () => new THREE.CapsuleGeometry(0.11, 0.34, 8, 10));
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.42, 1.02, 0.28);
  leftArm.rotation.x = 0.95;
  body.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.42, 1.02, 0.28);
  rightArm.rotation.x = 0.95;
  body.add(rightArm);

  const head = new THREE.Group();
  head.position.set(0, 1.65, 0.08);
  body.add(head);

  const skull = mesh(kit.geometry("dragon-skull", () => new THREE.SphereGeometry(0.5, 20, 18)), bodyMat);
  skull.scale.set(0.96, 0.98, 1.06);
  head.add(skull);

  const snout = mesh(kit.geometry("dragon-snout", () => new THREE.SphereGeometry(0.3, 16, 14)), bodyMat);
  snout.position.set(0, -0.1, 0.44);
  snout.scale.set(1.05, 0.72, 1.0);
  head.add(snout);

  const eyes = createEyes(kit, head, 0.12, 0.24, 0.06, 0.4);

  const hornGeo = kit.geometry("dragon-horn", () => new THREE.ConeGeometry(0.11, 0.38, 10));
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, spikeMat);
    horn.position.set(0.28 * side, 0.48, -0.1);
    horn.rotation.z = -0.32 * side;
    head.add(horn);
  }

  const spikeGeo = kit.geometry("dragon-back-spike", () => new THREE.ConeGeometry(0.1, 0.24, 8));
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(spikeGeo, spikeMat);
    spike.position.set(0, 1.38 - i * 0.26, -0.44 - (i === 3 ? 0.08 : 0));
    spike.rotation.x = -1.25;
    body.add(spike);
  }

  const crown = new THREE.Group();
  crown.position.set(0, 0.48, 0.02);
  head.add(crown);
  crown.add(new THREE.Mesh(kit.geometry("crown-base", () => new THREE.CylinderGeometry(0.22, 0.19, 0.16, 12)), crownMat));
  const tipGeo = kit.geometry("crown-tip", () => new THREE.ConeGeometry(0.06, 0.16, 6));
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const tip = new THREE.Mesh(tipGeo, crownMat);
    tip.position.set(Math.cos(angle) * 0.17, 0.14, Math.sin(angle) * 0.17);
    crown.add(tip);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.45, -0.35);
  body.add(tail);
  const tailSeg = mesh(kit.geometry("dragon-tail", () => new THREE.CapsuleGeometry(0.16, 0.65, 8, 12)), bodyMat);
  tailSeg.rotation.x = -1.2;
  tailSeg.position.set(0, 0.05, -0.4);
  tail.add(tailSeg);
  const tailTip = new THREE.Mesh(kit.geometry("dragon-tail-tip", () => new THREE.ConeGeometry(0.18, 0.34, 6)), spikeMat);
  tailTip.rotation.x = -Math.PI / 2;
  tailTip.position.set(0, 0.18, -0.82);
  tail.add(tailTip);

  return { root, parts: { body, head, eyes, leftArm, rightArm, mane: null, tail, crown } };
}

/** 깜빡이는 서버 랙 불빛 하나 */
export type RackLed = { material: THREE.MeshStandardMaterial; phase: number };

/** 인프라실: 서버 랙 4대 + 관리 책상 */
export function createServerRoom(kit: ModelKit, accentColor: string) {
  const group = new THREE.Group();
  const leds: RackLed[] = [];
  const rackMat = kit.standard("rack", { color: 0x3b4e63, roughness: 0.45, metalness: 0.28 });
  const faceMat = kit.standard("rack-face", { color: 0x263445, roughness: 0.6 });
  const rackGeo = kit.geometry("rack", () => new THREE.BoxGeometry(0.82, 2.1, 0.85));
  const faceGeo = kit.geometry("rack-face", () => new THREE.PlaneGeometry(0.68, 1.85));
  const ledGeo = kit.geometry("rack-led", () => new THREE.BoxGeometry(0.18, 0.06, 0.02));

  [-2.0, -1.0, 1.0, 2.0].forEach((x, rackIndex) => {
    const rack = mesh(rackGeo, rackMat);
    rack.position.set(x, 1.05, -1.2);
    rack.receiveShadow = true;
    group.add(rack);

    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 0, 0.43);
    rack.add(face);

    for (let row = 0; row < 5; row++) {
      const color = row % 2 === 0 ? 0x5fc6a8 : row === 1 ? 0x4b74ff : 0xf2c46d;
      // 불빛마다 따로 깜빡이므로 재질을 공유하지 않는다.
      const material = kit.own(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4 }));
      const led = new THREE.Mesh(ledGeo, material);
      led.position.set(-0.15 + (row % 2) * 0.26, 0.6 - row * 0.3, 0.44);
      rack.add(led);
      leds.push({ material, phase: rackIndex * 1.1 + row * 0.85 });
    }
  });

  const desk = createDesk(kit, accentColor);
  desk.position.set(0, 0, 1.45);
  group.add(desk);

  return { group, leds };
}
