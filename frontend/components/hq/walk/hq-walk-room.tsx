"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookUser } from "lucide-react";
import type { HqCharacter } from "@/lib/hq-api";
import { cn } from "@/lib/utils";
import { HqNameTag } from "../hq-common";
import { CHARACTER_IMAGE_SIZE, OfficialCharacter, type OfficialArt } from "../official-character";
import type { FloorArt, WalkDirection, WalkPoint } from "./floor-plan";
import { ARROW_KEYS, distancePx, findWalkRoute, keyStep, moveDirection } from "./walk-path";
import { walkSprite } from "./walk-sprite";

// 걷는 방: 층 그림을 배경으로, 걷는 영역(다각형) 안에서만 움직인다.
// 바닥을 누르면(터치 포함) 그곳까지 걸어가고, PC에서는 방향키로도 움직인다. 위치는 이 화면 안에서만 기억한다.

/** 걷는 속도 (그림 픽셀/초) */
const SPEED_PX = 260;
const KEY_MS = 120;
/** 캐릭터 키 = 그림 높이의 35% */
const FIGURE_HEIGHT = 0.35;
/** 캐릭터 그림 아래쪽 빈 공간 (그림 너비 대비 %). 발끝을 좌표에 맞추려고 그만큼 내린다 */
const SPRITE_FOOT_GAP = "-3.1%";

export type WalkSpotFigure = { kind: "official"; art: OfficialArt } | { kind: "address_book" };

/** 방 안에 놓인 자리 하나 (걷는 영역 안). href가 있으면 누르면 그 화면으로 간다. */
export type WalkSpot = {
  key: string;
  point: WalkPoint;
  name: string;
  tagColor: string;
  figure: WalkSpotFigure;
  href: string;
  note: string;
};

type HqWalkRoomProps = {
  label: string;
  art: FloorArt;
  character: HqCharacter | null;
  isOwner: boolean;
  nameTag: string;
  tagColor: string;
  spots?: WalkSpot[];
};

function figureStyle(art: FloorArt, point: WalkPoint): React.CSSProperties {
  return {
    left: `${point.x}%`,
    top: `${point.y}%`,
    width: `${((FIGURE_HEIGHT * art.height) / art.width) * 100}%`,
    zIndex: 10 + Math.round(point.y),
  };
}

export function HqWalkRoom({ label, art, character, isOwner, nameTag, tagColor, spots = [] }: HqWalkRoomProps) {
  const roomRef = useRef<HTMLDivElement>(null);
  const lastKeyMove = useRef(0);
  const [position, setPosition] = useState<WalkPoint>(art.start);
  const [direction, setDirection] = useState<WalkDirection>("down");
  const [path, setPath] = useState<WalkPoint[]>([]);
  const [moveMs, setMoveMs] = useState(0);
  const [walking, setWalking] = useState(false);

  // 한 구간을 다 걸으면 다음 구간으로 (구간마다 거리에 맞는 시간으로 부드럽게 이동)
  useEffect(() => {
    if (!walking) return;
    const timer = window.setTimeout(() => {
      if (path.length === 0) {
        setWalking(false);
        return;
      }
      const [next, ...rest] = path;
      setDirection(moveDirection(art, position, next));
      setMoveMs((distancePx(art, position, next) / SPEED_PX) * 1000);
      setPosition(next);
      setPath(rest);
    }, moveMs);
    return () => window.clearTimeout(timer);
  }, [art, position, path, moveMs, walking]);

  const walkTo = (event: React.MouseEvent<HTMLDivElement>) => {
    roomRef.current?.focus({ preventScroll: true });
    const rect = event.currentTarget.getBoundingClientRect();
    const target = { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
    const route = findWalkRoute(art, position, target);
    if (!route) return;
    // 첫 구간은 바로 출발하고 나머지는 위 효과가 이어 간다
    const [next, ...rest] = route;
    setDirection(moveDirection(art, position, next));
    setMoveMs((distancePx(art, position, next) / SPEED_PX) * 1000);
    setPosition(next);
    setPath(rest);
    setWalking(true);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const pressed = ARROW_KEYS[event.key];
    if (!pressed) return;
    event.preventDefault();
    const now = Date.now();
    if (now - lastKeyMove.current < KEY_MS) return;
    lastKeyMove.current = now;
    setDirection(pressed);
    const next = keyStep(art, position, pressed);
    if (!next) return;
    setPath([]);
    setMoveMs(KEY_MS);
    setPosition(next);
    setWalking(true);
  };

  const sprite = walkSprite(character, isOwner, direction);

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl">
        <div
          ref={roomRef}
          role="group"
          aria-label={`${label}: 바닥을 누르면 걸어가고, 방향키로도 움직입니다`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="relative min-w-[56rem] touch-manipulation overflow-hidden rounded-2xl border border-border outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/60"
          style={{ aspectRatio: `${art.width} / ${art.height}` }}
        >
          <Image src={art.src} alt="" width={art.width} height={art.height} priority className="pointer-events-none absolute inset-0 size-full" />
          {/* 바닥: 누른 곳으로 걸어간다 (걷는 영역 밖이면 움직이지 않는다) */}
          <div aria-hidden="true" className="absolute inset-0 cursor-pointer" onClick={walkTo} />

          {spots.map((spot) => (
            <Link
              key={spot.key}
              href={spot.href}
              aria-label={`${spot.name}: ${spot.note}`}
              className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 rounded-xl transition-transform hover:-translate-y-[104%] focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none motion-reduce:transition-none"
              style={figureStyle(art, spot.point)}
            >
              <HqNameTag name={spot.name} color={spot.tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
              {spot.figure.kind === "official" ? (
                <OfficialCharacter art={spot.figure.art} className="w-full" imageClassName="w-full" />
              ) : (
                <span className="flex aspect-square w-3/4 items-center justify-center rounded-xl border border-dashed border-ring/60 bg-card/90">
                  <BookUser className="size-2/3 text-primary" />
                </span>
              )}
            </Link>
          ))}

          {/* 내 캐릭터: 발끝이 위치 좌표에 오도록 아래 가운데를 맞춘다 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 transition-[left,top] ease-linear motion-reduce:transition-none"
            style={{ ...figureStyle(art, position), transitionDuration: `${moveMs}ms` }}
          >
            <HqNameTag name={nameTag} color={tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
            <Image
              src={sprite.src}
              alt=""
              width={CHARACTER_IMAGE_SIZE}
              height={CHARACTER_IMAGE_SIZE}
              className={cn("w-full object-contain", sprite.flip && "-scale-x-100")}
              style={{ marginBottom: SPRITE_FOOT_GAP }}
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground break-keep">바닥을 누르면 그곳으로 걸어가요. PC에서는 그림을 누른 뒤 방향키로도 움직일 수 있어요. 휴대폰에서는 그림을 좌우로 넘겨 보세요.</p>
    </div>
  );
}
