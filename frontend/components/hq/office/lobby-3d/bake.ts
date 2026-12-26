/**
 * 움직이지 않는 물체 묶음을 재질별로 하나의 판으로 합친다: 그리기 호출 수를 줄인다.
 * 그림자 설정이 같은 같은 재질의 판끼리만 합친다. 그리는 순서(renderOrder)가 정해진 판, 스프라이트,
 * 여러 개를 한 번에 그리는 판(InstancedMesh)은 그대로 둔다.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 합칠 때 남기는 꼭짓점 값 (모든 기본 도형에 있다) */
const KEEP = ["position", "normal", "uv"];

/** root 아래의 판을 합쳐 root 바로 아래에 다시 넣는다. root 자신의 위치·회전은 그대로 둔다 */
export function bakeStatic(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4().copy(root.matrixWorld).invert();
  interface Bucket {
    mat: THREE.Material;
    cast: boolean;
    receive: boolean;
    geos: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, Bucket>();
  const merged: THREE.Mesh[] = [];

  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    if (Array.isArray(o.material) || o.renderOrder !== 0 || !o.visible) return;
    const geo = o.geometry;
    if (!KEEP.every((k) => geo.getAttribute(k))) return;
    const flat = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(flat.attributes)) if (!KEEP.includes(name)) flat.deleteAttribute(name);
    flat.morphAttributes = {};
    flat.clearGroups();
    // root 기준 좌표로 옮긴다
    const m = new THREE.Matrix4().multiplyMatrices(toLocal, o.matrixWorld);
    flat.applyMatrix4(m);
    // 뒤집힌 배율이면 면의 앞뒤가 바뀌므로 꼭짓점 순서를 되돌린다
    if (m.determinant() < 0) flipWinding(flat);
    const key = `${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    const b: Bucket = buckets.get(key) ?? { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] };
    b.geos.push(flat);
    buckets.set(key, b);
    merged.push(o);
  });

  for (const o of merged) o.removeFromParent();
  // 판을 모두 떼어 낸 빈 묶음은 지운다
  const empty: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o !== root && o.type === "Group" && o.children.length === 0) empty.push(o);
  });
  for (const o of empty) o.removeFromParent();

  for (const b of buckets.values()) {
    const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos);
    if (b.geos.length > 1) b.geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const out = new THREE.Mesh(geo, b.mat);
    out.castShadow = b.cast;
    out.receiveShadow = b.receive;
    root.add(out);
  }
}

function flipWinding(geo: THREE.BufferGeometry) {
  for (const name of KEEP) {
    const a = geo.getAttribute(name);
    if (!(a instanceof THREE.BufferAttribute)) continue;
    const arr = a.array;
    const size = a.itemSize;
    for (let i = 0; i + 2 < a.count; i += 3) {
      for (let k = 0; k < size; k++) {
        const p = (i + 1) * size + k;
        const q = (i + 2) * size + k;
        const t = arr[p] ?? 0;
        arr[p] = arr[q] ?? 0;
        arr[q] = t;
      }
    }
  }
}
