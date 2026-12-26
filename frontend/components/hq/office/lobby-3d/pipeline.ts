/**
 * 3D 층 화면의 그리기 단계: 화질 단계(high·medium·low), 환경 반사(RoomEnvironment), 바닥 반사판, 빛 번짐(bloom) 후처리.
 * 여기서 만든 GPU 자원(환경 텍스처, 반사판, 후처리 버퍼)은 이 모듈의 dispose()가 해제한다.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export type Quality = "high" | "medium" | "low";

/** 반사에 비치지 않는 것 (이름표 등)을 두는 층 번호 */
export const NO_REFLECT_LAYER = 1;

/** 기기에 맞는 화질: 터치 위주의 작은 화면·적은 코어는 낮춘다 */
export function pickQuality(requested?: string): Quality {
  if (requested === "high" || requested === "medium" || requested === "low") return requested;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse) return cores >= 8 && Math.min(window.innerWidth, window.innerHeight) >= 700 ? "medium" : "low";
  return cores >= 8 ? "high" : "medium";
}

/** 화질별 설정 */
/** shadows: 실시간 그림자 (낮은 화질에서는 끄고, 캐릭터 발밑 그림자 그림만 쓴다) */
export const QUALITY_SETTINGS: Record<Quality, { pixelRatio: number; shadows: boolean; shadowMap: number; bloom: boolean; reflect: boolean; samples: number }> = {
  high: { pixelRatio: 1.5, shadows: true, shadowMap: 2048, bloom: true, reflect: true, samples: 4 },
  medium: { pixelRatio: 1.25, shadows: true, shadowMap: 1536, bloom: true, reflect: false, samples: 4 },
  low: { pixelRatio: 1, shadows: false, shadowMap: 1024, bloom: false, reflect: false, samples: 0 },
};

interface PipelineOptions {
  quality: Quality;
  /** 바닥판의 가운데·크기 (반사판을 같은 자리에 깐다) */
  floor: { x: number; z: number; w: number; d: number };
  /** false면 화질과 상관없이 반사판을 깔지 않는다 (비치지 않는 바닥) */
  reflect?: boolean;
}

export function createPipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, { quality, floor, reflect = true }: PipelineOptions) {
  const q = QUALITY_SETTINGS[quality];

  // 환경 반사: 밝은 방 모양의 환경맵 (유리·금속·광택 바닥이 은은하게 반사한다)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.45;

  // 바닥 반사판: 바닥 바로 아래에 깔고, 바닥을 조금 비치게 해 부드러운 반사를 낸다
  let reflector: Reflector | null = null;
  if (q.reflect && reflect) {
    reflector = new Reflector(new THREE.PlaneGeometry(floor.w, floor.d), { textureWidth: 512, textureHeight: 512, color: 0x8c88a8, clipBias: 0.003 });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(floor.x, -0.6, floor.z);
    reflector.renderOrder = -20;
    const render = reflector.onBeforeRender.bind(reflector);
    // 반사 화면을 그릴 때는 이름표 층을 끈다 (반사 카메라는 첫 그리기 때 이 카메라를 복제해 만든다)
    reflector.onBeforeRender = (r, s, c, g, m, grp) => {
      const had = c.layers.isEnabled(NO_REFLECT_LAYER);
      c.layers.disable(NO_REFLECT_LAYER);
      render(r, s, c, g, m, grp);
      if (had) c.layers.enable(NO_REFLECT_LAYER);
    };
    scene.add(reflector);
  }
  camera.layers.enable(NO_REFLECT_LAYER);

  // 후처리: 장면 → 빛 번짐 → 색 변환·톤 매핑
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let output: OutputPass | null = null;
  if (q.bloom) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q.samples });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 1.7);
    composer.addPass(bloom);
    output = new OutputPass();
    composer.addPass(output);
  }

  // 한 장면을 그릴 때 여러 번 그리므로 그리기 횟수는 직접 모은다
  renderer.info.autoReset = false;

  return {
    pixelRatio: q.pixelRatio,
    shadowMap: q.shadowMap,
    setSize(w: number, h: number) {
      composer?.setPixelRatio(renderer.getPixelRatio());
      composer?.setSize(w, h);
      if (reflector) {
        const pr = renderer.getPixelRatio();
        reflector.getRenderTarget().setSize(Math.max(256, Math.round(w * pr * 0.5)), Math.max(256, Math.round(h * pr * 0.5)));
      }
    },
    render() {
      renderer.info.reset();
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
    stats() {
      const { calls, triangles } = renderer.info.render;
      const { geometries, textures } = renderer.info.memory;
      return { quality, calls, triangles, geometries, textures, programs: renderer.info.programs?.length ?? 0 };
    },
    dispose() {
      bloom?.dispose();
      output?.dispose();
      composer?.dispose();
      reflector?.dispose();
      envTarget.dispose();
      pmrem.dispose();
      scene.environment = null;
    },
  };
}
