/**
 * 3D 층 화면의 캐릭터: 엔진이 그려 넘긴 그림판을 3D 공간에 세운 그림(스프라이트)으로 보여 주고,
 * 이름표·발밑 그림자·클릭 자리 표시를 그린다. 캐릭터를 누른 것도 여기서 판정한다.
 * 이름표 텍스처는 바뀔 때마다 여기서 해제하고, 나머지 텍스처는 공용 목록(kit)으로 해제한다.
 */
import * as THREE from "three";

import type { ActorFrame, LobbyFrame } from "../office-lobby-3d";
import { mesh, put, type Kit } from "./kit";
import { NO_REFLECT_LAYER } from "./pipeline";

/** 엔진이 캐릭터 한 명을 그려 넘기는 그림판 규격: 그림 원래 크기 기준, 발이 놓이는 곳 */
export const ACTOR_CANVAS = { w: 560, h: 660, foot: 620, res: 0.7 } as const;
/** 캐릭터 그림 1px이 3D 공간에서 차지하는 길이 */
const CHAR_SCALE = 0.58;

interface ActorLayerOptions {
  textures: Kit["textures"];
  paint: Kit["paint"];
  shadowTex: Kit["shadowTex"];
  zOf: (y: number) => number;
  /** 앉은 캐릭터를 카메라 쪽으로 당길 때 쓰는 카메라 (ActorFrame.nudge) */
  camera: THREE.Camera;
}

export function createActorLayer(scene: THREE.Scene, { textures, paint, shadowTex, zOf, camera }: ActorLayerOptions) {
  interface ActorView {
    sprite: THREE.Sprite;
    tex: THREE.CanvasTexture;
    shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    tag: THREE.Sprite;
    tagKey: string;
  }
  const views = new Map<object, ActorView>();
  const actorRoot = new THREE.Group();
  scene.add(actorRoot);
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  const charW = ACTOR_CANVAS.w * CHAR_SCALE;
  const charH = ACTOR_CANVAS.h * CHAR_SCALE;
  const camPos = new THREE.Vector3();
  const toCam = new THREE.Vector3();

  function drawTag(tag: ActorFrame["tag"]): { tex: THREE.CanvasTexture; w: number; h: number } {
    const nameFont = '700 42px system-ui, "Malgun Gothic", sans-serif';
    const subFont = '600 30px system-ui, "Malgun Gothic", sans-serif';
    const probe = document.createElement("canvas").getContext("2d");
    if (!probe) throw new Error("이 브라우저에서는 화면을 그릴 수 없습니다.");
    probe.font = nameFont;
    let w = probe.measureText(tag.name).width;
    if (tag.sub) {
      probe.font = subFont;
      w = Math.max(w, probe.measureText(tag.sub).width);
    }
    const cw = Math.ceil(w + 60 + 8);
    const ch = tag.sub ? 112 : 74;
    const tex = paint(cw, ch, (c) => {
      c.fillStyle = tag.hover ? "#5b45d6" : "rgba(255,255,255,0.94)";
      c.beginPath();
      c.roundRect(4, 4, cw - 8, ch - 8, 34);
      c.fill();
      if (tag.color) {
        c.strokeStyle = tag.color;
        c.lineWidth = 8;
        c.stroke();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = tag.hover ? "#ffffff" : "#352a78";
      c.font = nameFont;
      c.fillText(tag.name, cw / 2, tag.sub ? 40 : ch / 2);
      if (tag.sub) {
        c.fillStyle = tag.hover ? "rgba(255,255,255,0.85)" : "#6b6396";
        c.font = subFont;
        c.fillText(tag.sub, cw / 2, 80);
      }
    });
    return { tex, w: cw, h: ch };
  }

  function viewFor(f: ActorFrame): ActorView {
    let v = views.get(f.key);
    if (v) return v;
    const tex = new THREE.CanvasTexture(f.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.add(tex);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.35, transparent: true }));
    sprite.center.set(0.5, (ACTOR_CANVAS.h - ACTOR_CANVAS.foot) / ACTOR_CANVAS.h);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
    tag.renderOrder = 20;
    // 이름표는 바닥 반사에 비치지 않게 한다
    tag.layers.set(NO_REFLECT_LAYER);
    tag.center.set(0.5, 0);
    actorRoot.add(sprite, shadow, tag);
    v = { sprite, tex, shadow, tag, tagKey: "" };
    views.set(f.key, v);
    return v;
  }

  function dropView(key: object, v: ActorView) {
    actorRoot.remove(v.sprite, v.shadow, v.tag);
    v.sprite.material.dispose();
    v.tex.dispose();
    textures.delete(v.tex);
    v.tag.material.map?.dispose();
    v.tag.material.dispose();
    views.delete(key);
  }

  // 클릭 자리 표시
  const markMesh = put(mesh(new THREE.RingGeometry(0.75, 1, 48), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false })), scene, 0, 3, 0, false);
  markMesh.rotation.x = -Math.PI / 2;
  markMesh.visible = false;

  /** 캐릭터·이름표·그림자 위치를 맞추고, 빠진 캐릭터를 지우고, 클릭 자리 표시를 그린다 */
  function sync(frame: LobbyFrame) {
    const seen = new Set<object>();
    camera.getWorldPosition(camPos);
    for (const f of frame.actors) {
      seen.add(f.key);
      const v = viewFor(f);
      if (f.dirty) v.tex.needsUpdate = true;
      const z = zOf(f.y);
      v.sprite.position.set(f.x, f.lift, z);
      // 앉은 캐릭터: 보는 방향 그대로 카메라 쪽으로 당기고 그만큼 줄인다. 화면의 자리·크기는 같고, 깊이만 의자 등받이보다 앞이 된다
      let k = f.size;
      if (f.nudge) {
        toCam.subVectors(camPos, v.sprite.position);
        const dist = toCam.length();
        const step = Math.min(f.nudge, dist * 0.5);
        k *= (dist - step) / dist;
        v.sprite.position.addScaledVector(toCam, step / dist);
      }
      v.sprite.scale.set(charW * k, charH * f.breath * k, 1);
      v.shadow.visible = f.shadow;
      v.shadow.position.set(f.x, 1.2, z);
      v.shadow.scale.set(130 * f.size, 60 * f.size, 1);
      const key = `${f.tag.name}|${f.tag.sub ?? ""}|${f.tag.color ?? ""}|${f.tag.hover}`;
      if (key !== v.tagKey) {
        v.tagKey = key;
        const old = v.tag.material.map;
        const { tex, w, h } = drawTag(f.tag);
        v.tag.material.map = tex;
        v.tag.material.needsUpdate = true;
        v.tag.scale.set(w / 2, h / 2, 1);
        if (old) {
          old.dispose();
          textures.delete(old);
        }
      }
      v.tag.position.set(f.x, f.lift + 426 * CHAR_SCALE * f.size + 6, z);
    }
    for (const [key, v] of views) if (!seen.has(key)) dropView(key, v);
    if (frame.mark && frame.mark.age < 0.6) {
      const p = frame.mark.age / 0.6;
      markMesh.visible = true;
      markMesh.position.set(frame.mark.at[0], 3, zOf(frame.mark.at[1]));
      markMesh.scale.set(30 + 60 * p, 30 + 60 * p, 1);
      markMesh.material.opacity = 1 - p;
    } else markMesh.visible = false;
  }

  /** 누른 곳에 있는 캐릭터와 그 거리. raycaster는 카메라 기준으로 맞춰 둔 것을 받는다 */
  function pickActor(raycaster: THREE.Raycaster, camera: THREE.Camera): { actor: object | null; dist: number } {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    let actor: object | null = null;
    let actorDist = Infinity;
    for (const [key, v] of views) {
      const hit = raycaster.intersectObject(v.sprite, false)[0];
      if (!hit || hit.distance >= actorDist) continue;
      const rel = hit.point.clone().sub(v.sprite.position);
      // 당겨서 줄인 캐릭터(nudge)는 줄인 비율로 되돌려 잰다
      const k = v.sprite.scale.x / charW;
      const side = Math.abs(rel.dot(right)) / CHAR_SCALE / k;
      const up = rel.y / CHAR_SCALE / k;
      if (side < 130 && up > 0 && up < 440) {
        actor = key;
        actorDist = hit.distance;
      }
    }
    return { actor, dist: actorDist };
  }

  function dispose() {
    for (const [key, v] of [...views]) dropView(key, v);
  }

  return { sync, pickActor, dispose };
}
