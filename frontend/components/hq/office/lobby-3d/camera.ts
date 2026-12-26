/**
 * 3D 층 화면의 카메라: 내 캐릭터를 따라가며 건물(곡선 벽·발코니)이 보이도록 조금 낮게 비스듬히 보고,
 * 전체 보기에서는 시안처럼 아트리움 앞에서 돔 천장까지 담는다. 끌면 좌우로 돌려 본다.
 */
import * as THREE from "three";

import type { LobbyFrame } from "../office-lobby-3d";

interface CameraRigOptions {
  /** 방 가로 길이와 바닥 맨 아래의 z (3D 길이) */
  W: number;
  zEnd: number;
  /** 바닥 맨 위·맨 아래의 방 좌표 y */
  floorTop: number;
  floorBottom: number;
  zOf: (y: number) => number;
  /** 움직임 줄이기: 카메라를 부드럽게 옮기지 않고 바로 옮긴다 */
  calm: boolean;
  /** team: 3층처럼 칸막이 방이 있는 층. 더 높이서 내려다보고, 전체 보기는 층 전체를 위에서 담는다 */
  plan?: "atrium" | "team";
}

/** 따라가기: 바라보는 높이, 카메라 위치(바라보는 곳 기준), 세로 시야각 */
const FOLLOW = { lookY: 190, offset: new THREE.Vector3(0, 600, 1520), fov: 46 };
/** 전체 보기: 시안 구도 (아트리움 앞 눈높이에서 뒷벽과 돔을 올려다본다) */
const OVERVIEW = { lookY: 430, offset: new THREE.Vector3(0, 200, 2750), fov: 60 };

/** 3층: 칸막이 너머 옆방까지 보이게 높이서 따라가고, 전체 보기는 사무실 다섯·복도·회의실을 한 화면에 */
const TEAM_FOLLOW = { lookY: 120, offset: new THREE.Vector3(0, 1250, 1450), fov: 48 };
const TEAM_OVERVIEW = { lookY: 0, offset: new THREE.Vector3(0, 2000, 1560), fov: 50 };
/** 따라가기에서 화면 맨 아래가 바닥 앞 끝(zEnd)을 넘어도 되는 길이. 앞 난간(zEnd+70) 바로 바깥까지만 보인다 (맨 앞에 선 내 캐릭터도 화면 안에 든다) */
const FRONT_EDGE = 100;

export function createCameraRig(camera: THREE.PerspectiveCamera, { W, zEnd, floorTop, floorBottom, zOf, calm, plan = "atrium" }: CameraRigOptions) {
  const follow = plan === "team" ? TEAM_FOLLOW : FOLLOW;
  const overview = plan === "team" ? TEAM_OVERVIEW : OVERVIEW;
  let yaw = 0;
  const look = new THREE.Vector3(W / 2, follow.lookY, zEnd / 2);
  let started = false;

  function aim(frame: LobbyFrame) {
    const [fx, fy] = frame.focus ?? [W / 2, (floorTop + floorBottom) / 2];
    const mode = frame.overview ? overview : follow;
    const offset = mode.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    // 3층 따라가기: 화면 맨 아래가 바닥 앞 끝(zEnd)보다 FRONT_EDGE 넘게 나가지 않도록 앞쪽으로 덜 따라간다 (방 밖 빈 바닥이 보이지 않게)
    const bottomRay = Math.atan2(mode.offset.y, offset.z) + THREE.MathUtils.degToRad(mode.fov) / 2;
    const frontLimit = plan === "team" && bottomRay < Math.PI / 2 - 0.01 ? zEnd + FRONT_EDGE - offset.z + (mode.lookY + mode.offset.y) / Math.tan(bottomRay) : zEnd;
    const goal = frame.overview
      ? new THREE.Vector3(W / 2, mode.lookY, plan === "team" ? zEnd * 0.36 : zEnd * 0.26)
      : new THREE.Vector3(Math.min(W - 820, Math.max(820, fx)), mode.lookY, Math.min(zEnd - 120, frontLimit, Math.max(300, zOf(fy) - 160)));
    const ease = frame.snap || !started || calm ? 1 : 1 - Math.exp(-frame.dt * 4);
    started = true;
    look.lerp(goal, ease);
    camera.position.lerp(goal.clone().add(offset), ease);
    const fov = camera.fov + (mode.fov - camera.fov) * ease;
    if (Math.abs(fov - camera.fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(look);
  }

  /** 끌어서 돌려 보기 (화면 px) */
  function rotate(dx: number) {
    yaw = Math.max(-0.65, Math.min(0.65, yaw - dx * 0.004));
  }

  return { aim, rotate };
}
