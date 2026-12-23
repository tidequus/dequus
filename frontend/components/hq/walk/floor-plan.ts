// 층별 배경 그림과 걸을 수 있는 영역. 화면 표시용 정보만 담는다 (권한·업무 데이터 없음).
// 좌표는 모두 "그림 크기 기준 %", 캐릭터 발 위치. 걷는 영역 다각형은 hq-floors.zip의 walk-areas.json 값을 그대로 옮겼다.

export type WalkPoint = { x: number; y: number };
export type WalkDirection = "down" | "up" | "left" | "right";

export type FloorArt = {
  src: string;
  /** 그림 원본 크기 (px). 비율 유지와 이동 거리 계산에 쓴다 */
  width: number;
  height: number;
  /** 걸을 수 있는 다각형 (발 위치, %) */
  walkArea: readonly (readonly [number, number])[];
  /** 내 캐릭터가 처음 서는 곳 (다각형 안) */
  start: WalkPoint;
  /** 층 조명: 캐릭터 색감을 아주 약하게 맞춘다 */
  tint: FloorTint;
};

export type FloorTint = "warm" | "cool";

/** 조명 색 (캐릭터 위에 그림 모양대로 아주 옅게 겹친다). 바꾸려면 여기만 고친다. */
export const TINT_COLORS: Record<FloorTint, string> = {
  warm: "rgb(255 168 84 / 0.12)",
  cool: "rgb(96 150 255 / 0.12)",
};

/** 1F 공용 로비: 배경만 쓰고 걷지 않는다 */
export const FLOOR1_ART = { src: "/hq/v1/floors/floor-1.webp", width: 1600, height: 660 } as const;

export const FLOOR_ARTS: Record<2 | 3 | 4 | 5, FloorArt> = {
  2: {
    src: "/hq/v1/floors/floor-2.webp",
    width: 1600,
    height: 336,
    walkArea: [[70.8, 62.5], [77.5, 62.5], [77.5, 72.6], [91.9, 74.4], [91.9, 82.1], [76.9, 86.3], [70.8, 83.3]],
    start: { x: 82, y: 79 },
    tint: "warm",
  },
  3: {
    src: "/hq/v1/floors/floor-3.webp",
    width: 1600,
    height: 300,
    walkArea: [
      [7.5, 80.7], [19.4, 84], [30, 91.5], [45.6, 93], [48.8, 79.3], [56.9, 77.3], [61, 85.8], [68, 85.8],
      [71, 81], [77.5, 80.7], [77.5, 84], [59.4, 91.5], [46.9, 98], [29.4, 97], [7.5, 86.7],
    ],
    start: { x: 38, y: 95 },
    tint: "warm",
  },
  4: {
    src: "/hq/v1/floors/floor-4.webp",
    width: 1600,
    height: 308,
    walkArea: [
      [7.5, 78.5], [31.9, 78.5], [40.6, 68.8], [41.2, 84.5], [65.6, 83.8], [76.9, 74],
      [76.9, 79.2], [64.4, 89.6], [46.9, 94.2], [29.4, 90.9], [7.5, 83.8],
    ],
    start: { x: 50, y: 89 },
    tint: "cool",
  },
  5: {
    src: "/hq/v1/floors/floor-5.webp",
    width: 1600,
    height: 300,
    walkArea: [
      [8.1, 79.3], [19.4, 79.3], [29.4, 88], [55.6, 88], [68.1, 80], [77.5, 80],
      [77.5, 88], [64.4, 90], [51.9, 96], [34.4, 95.3], [19.4, 88], [8.1, 86],
    ],
    start: { x: 42, y: 91.5 },
    tint: "cool",
  },
};
