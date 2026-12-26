"use client";

import { useEffect, useRef } from "react";
import { drawCrown, type CrownFit } from "./office/crown-art";
import { drawMedal, type MedalFit } from "./office/medal-art";

/** 공식 캐릭터 카드 그림(public/characters/official/{yongi,mari}/v1/front.webp)의 크기 */
const CARD_SIZE = 512;

/**
 * 카드 그림 위 자리. 3D 층의 캐릭터 그림(public/hq/v1/office/*-front.webp)과 같은 원화를 약 1.18배로 키운 그림이라
 * 3D 자리(CROWN_FITS.yongi, MARI_MEDAL)를 그 비율로 옮겼다: x' = 60 + 1.18x, y' = 16 + 1.18y.
 */
const CARD_CROWN: CrownFit = { kind: "king", w: 132, front: [255, 92], back: [255, 92], side: [255, 92] };
const CARD_MEDAL: MedalFit = {
  front: { at: [228, 340], rx: 21, ry: 21, ends: [[192, 297], [264, 297]], sag: 323 },
  side: { at: [228, 340], rx: 13, ry: 21, ends: [[264, 297], [264, 297]], sag: 316 },
};

/**
 * 공식 캐릭터 카드의 장식: 왕관(오너 용이 전용) 또는 금메달 목걸이(4층 에이전트·1층 NPC 마리 전용). 3D 층과 같은 그림 함수로 그린다.
 * 부모는 정사각형이고 position: relative여야 한다 (그림과 같은 자리에 겹친다).
 */
export function OfficialDecoration({ kind }: { kind: "crown" | "medal" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, CARD_SIZE, CARD_SIZE);
    if (kind === "crown") drawCrown(g, CARD_CROWN, "front");
    else drawMedal(g, CARD_MEDAL, "front");
  }, [kind]);
  return <canvas ref={ref} width={CARD_SIZE} height={CARD_SIZE} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />;
}
