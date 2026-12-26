import type { CSSProperties } from "react";

// 본사 그림(/hq/v1/entrance.webp, /hq/v1/building.webp) 위에 겹칠 자리. 값은 그림 크기 대비 %.
// 출처: design/hq/phase5/layout.json (위치 확인용 layout_check.png와 함께 사이트에는 올리지 않는다).

/** 그림 대비 % 상자: 왼쪽 위 x·y, 너비 w, 높이 h */
export type PercentBox = { x: number; y: number; w: number; h: number };

// entrance-v3: 원본(entrance.webp)에서 흰말 뒤로 삐져나온 용의 날개와, 두 석상 사이의 파란 손·얼룩을 지운 사본
// (원본은 그대로 둔다. 이미지 캐시가 옛 그림을 내지 않도록 고칠 때마다 새 이름을 쓴다)
export const ENTRANCE_ART = { src: "/hq/v1/entrance-v3.webp", width: 1536, height: 1024 } as const;

/** 그림 속 "지금 시작하기" 버튼 자리 */
export const ENTRANCE_START_BUTTON: PercentBox = { x: 77.47, y: 87.5, w: 20.7, h: 8.2 };

export const BUILDING_ART = { src: "/hq/v1/building.webp", width: 1312, height: 1199 } as const;

type BuildingFloorBoxes = {
  /** 그림 왼쪽 옛 층 이름표 자리 (새 이름표로 완전히 가린다) */
  label_box: PercentBox;
  /** 그림 오른쪽 영어 표지판 자리 (1F는 없음) */
  sign_box: PercentBox | null;
  /** 층을 누르는 영역 */
  click_box: PercentBox;
};

export const BUILDING_FLOORS: Record<number, BuildingFloorBoxes> = {
  5: {
    label_box: { x: 3.96, y: 16.01, w: 15.24, h: 10.84 },
    sign_box: { x: 72.41, y: 18.52, w: 10.06, h: 7.34 },
    click_box: { x: 14.48, y: 13.34, w: 71.27, h: 13.76 },
  },
  4: {
    label_box: { x: 4.12, y: 29.69, w: 15.09, h: 9.01 },
    sign_box: { x: 72.41, y: 31.53, w: 9.6, h: 6.84 },
    click_box: { x: 14.48, y: 27.52, w: 71.27, h: 12.51 },
  },
  3: {
    label_box: { x: 3.81, y: 41.2, w: 15.4, h: 9.17 },
    sign_box: { x: 72.41, y: 44.54, w: 9.6, h: 6.34 },
    click_box: { x: 14.48, y: 40.45, w: 71.27, h: 12.26 },
  },
  2: {
    label_box: { x: 3.96, y: 52.63, w: 15.24, h: 9.92 },
    sign_box: { x: 72.41, y: 57.38, w: 9.3, h: 6.17 },
    click_box: { x: 14.48, y: 53.21, w: 71.27, h: 12.68 },
  },
  1: {
    label_box: { x: 3.96, y: 65.39, w: 15.24, h: 11.01 },
    sign_box: null,
    click_box: { x: 14.48, y: 66.31, w: 80.03, h: 30.44 },
  },
};

/**
 * 상자를 CSS 위치로. grow(%)만큼 사방으로 넓혀 그림 글자의 가장자리까지 덮는다.
 * 넓힌 값은 그림 밖으로 나가지 않게 0~100 안으로 자른다.
 */
export function boxStyle(box: PercentBox, grow = 0): CSSProperties {
  const left = Math.max(0, box.x - grow);
  const top = Math.max(0, box.y - grow);
  const right = Math.min(100, box.x + box.w + grow);
  const bottom = Math.min(100, box.y + box.h + grow);
  return { left: `${left}%`, top: `${top}%`, width: `${right - left}%`, height: `${bottom - top}%` };
}
