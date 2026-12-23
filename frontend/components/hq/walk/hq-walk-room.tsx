"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookUser } from "lucide-react";
import type { HqCharacter } from "@/lib/hq-api";
import { cn } from "@/lib/utils";
import { HqNameTag } from "../hq-common";
import { CHARACTER_IMAGE_SIZE, officialCharacterSrc, type OfficialArt } from "../official-character";
import { TINT_COLORS, type FloorArt, type WalkDirection, type WalkPoint } from "./floor-plan";
import { ARROW_KEYS, distancePx, findWalkRoute, keyStep, moveDirection, randomNearbyPoint } from "./walk-path";
import { walkSprite, type WalkSprite } from "./walk-sprite";

// 걷는 방: 층 그림을 배경으로, 걷는 영역(다각형) 안에서만 움직인다.
// 그림은 화면보다 크게(약 1.7배) 그리고 넘치는 좌우는 가린 채, 화면이 내 캐릭터를 부드럽게 따라간다.
// 바닥을 누르면(터치 포함) 그곳까지 걸어가고, PC에서는 방향키로도 움직인다. 위치는 이 화면 안에서만 기억한다.
// 움직임 효과(숨쉬기·통통 걷기·돌아다니기)는 기기의 "동작 줄이기"가 켜져 있으면 쓰지 않는다.

/** 배경 확대: 보이는 폭의 1.7배, 휴대폰에서도 높이가 충분하도록 최소 폭(px) */
const ROOM_SCALE = 1.7;
const ROOM_MIN_WIDTH_PX = 1520;
/** 걷는 속도 (그림 픽셀/초): 나, 돌아다니는 에이전트 */
const SPEED_PX = 260;
const WANDER_SPEED_PX = 70;
const KEY_MS = 120;
/** 캐릭터 키 = 그림 높이의 28% */
const FIGURE_HEIGHT = 0.28;
/** 캐릭터 그림 아래쪽 빈 공간 (그림 폭 대비 %). 발끝을 좌표에 맞추려고 그만큼 내린다 */
const SPRITE_FOOT_GAP = 3.1;
/** 돌아다니는 에이전트: 쉬는 시간(ms)과 한 번에 가는 최대 거리(그림 픽셀) */
const WANDER_REST_MS = [3000, 6500] as const;
const WANDER_MAX_PX = 220;

export type WalkSpotFigure = { kind: "official"; art: OfficialArt } | { kind: "address_book" };

/** 방 안에 놓인 자리 하나 (걷는 영역 안). 누르면 그 화면으로 간다. wander면 영역 안을 천천히 돌아다닌다. */
export type WalkSpot = {
  key: string;
  point: WalkPoint;
  name: string;
  tagColor: string;
  figure: WalkSpotFigure;
  href: string;
  note: string;
  wander?: boolean;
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

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 한 캐릭터의 위치·방향과 구간별 이동. 구간마다 거리에 맞는 시간으로 CSS 전환을 써서 부드럽게 옮긴다. */
function useWalker(art: FloorArt, start: WalkPoint, speed: number) {
  const [position, setPosition] = useState<WalkPoint>(start);
  const [direction, setDirection] = useState<WalkDirection>("down");
  const [path, setPath] = useState<WalkPoint[]>([]);
  const [moveMs, setMoveMs] = useState(0);
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    if (!walking) return;
    const timer = window.setTimeout(() => {
      if (path.length === 0) {
        setWalking(false);
        return;
      }
      const [next, ...rest] = path;
      setDirection(moveDirection(art, position, next));
      setMoveMs((distancePx(art, position, next) / speed) * 1000);
      setPosition(next);
      setPath(rest);
    }, moveMs);
    return () => window.clearTimeout(timer);
  }, [art, position, path, moveMs, walking, speed]);

  const follow = useCallback(
    (route: WalkPoint[]) => {
      const [next, ...rest] = route;
      if (!next) return;
      setDirection(moveDirection(art, position, next));
      setMoveMs((distancePx(art, position, next) / speed) * 1000);
      setPosition(next);
      setPath(rest);
      setWalking(true);
    },
    [art, position, speed],
  );

  const step = useCallback((next: WalkPoint, facing: WalkDirection) => {
    setPath([]);
    setDirection(facing);
    setMoveMs(KEY_MS);
    setPosition(next);
    setWalking(true);
  }, []);

  /** 지금 보이는 자리에서 바로 멈춘다 */
  const stop = useCallback((at: WalkPoint) => {
    setPath([]);
    setMoveMs(0);
    setPosition(at);
    setWalking(false);
  }, []);

  return { position, direction, setDirection, moveMs, walking, follow, step, stop };
}

/** 캐릭터 한 명: 이름표 + 그림(숨쉬기/통통 걷기) + 발밑 그림자 + 층 조명 색감 */
function WalkFigure({ sprite, walking, tint, name, tagColor }: { sprite: WalkSprite; walking: boolean; tint: string; name: string; tagColor: string }) {
  const mask = `url(${sprite.src})`;
  return (
    <>
      <HqNameTag name={name} color={tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
      <span className="relative block w-full" style={{ marginBottom: `-${SPRITE_FOOT_GAP}%` }}>
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 mx-auto block aspect-[3/1] w-3/5 translate-y-1/2 rounded-full bg-black/30 blur-[3px] dark:bg-black/45",
            walking ? "motion-safe:animate-[hq-shadow-hop_0.48s_ease-in-out_infinite]" : "motion-safe:animate-[hq-shadow-breathe_3.2s_ease-in-out_infinite]",
          )}
          style={{ bottom: `${SPRITE_FOOT_GAP}%` }}
        />
        <span
          className={cn(
            "relative block origin-bottom",
            walking ? "motion-safe:animate-[hq-hop_0.48s_ease-in-out_infinite]" : "motion-safe:animate-[hq-breathe_3.2s_ease-in-out_infinite]",
          )}
        >
          <span className={cn("relative block", sprite.flip && "-scale-x-100")}>
            <Image src={sprite.src} alt="" width={CHARACTER_IMAGE_SIZE} height={CHARACTER_IMAGE_SIZE} className="block w-full object-contain" />
            {/* 층 조명: 그림 모양대로만 아주 옅은 색을 겹친다 (원본 그림은 그대로) */}
            <span
              aria-hidden="true"
              className="absolute inset-0"
              style={{ backgroundColor: tint, maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }}
            />
          </span>
        </span>
      </span>
    </>
  );
}

export function HqWalkRoom({ label, art, character, isOwner, nameTag, tagColor, spots = [] }: HqWalkRoomProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const lastKeyMove = useRef(0);
  const [viewWidth, setViewWidth] = useState(0);
  const me = useWalker(art, art.start, SPEED_PX);

  // 보이는 폭을 재서 그림 크기와 화면 따라가기 위치를 계산한다
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setViewWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const roomWidth = Math.max(viewWidth * ROOM_SCALE, ROOM_MIN_WIDTH_PX);
  const roomHeight = (roomWidth * art.height) / art.width;
  const cameraX = Math.min(Math.max((me.position.x / 100) * roomWidth - viewWidth / 2, 0), Math.max(roomWidth - viewWidth, 0));

  const walkTo = (event: React.MouseEvent<HTMLDivElement>) => {
    roomRef.current?.focus({ preventScroll: true });
    const rect = event.currentTarget.getBoundingClientRect();
    const target = { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
    const route = findWalkRoute(art, me.position, target);
    if (route) me.follow(route);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const pressed = ARROW_KEYS[event.key];
    if (!pressed) return;
    event.preventDefault();
    const now = Date.now();
    if (now - lastKeyMove.current < KEY_MS) return;
    lastKeyMove.current = now;
    const next = keyStep(art, me.position, pressed);
    if (next) me.step(next, pressed);
    else me.setDirection(pressed);
  };

  const tint = TINT_COLORS[art.tint];

  return (
    <div className="space-y-2">
      <div
        ref={viewportRef}
        role="group"
        aria-label={`${label}: 바닥을 누르면 걸어가고, 방향키로도 움직입니다`}
        className="relative overflow-hidden rounded-2xl border border-border"
        style={{ height: roomHeight }}
      >
        <div
          ref={roomRef}
          tabIndex={0}
          aria-label="걷는 방 (방향키로 움직이기)"
          onKeyDown={onKeyDown}
          className="absolute top-0 left-0 touch-manipulation outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset motion-safe:transition-transform motion-safe:ease-out"
          style={{ width: roomWidth, height: roomHeight, transform: `translateX(${-cameraX}px)`, transitionDuration: `${Math.max(me.moveMs, 500)}ms` }}
        >
          <Image src={art.src} alt="" width={art.width} height={art.height} priority className="pointer-events-none absolute inset-0 size-full" />
          {/* 바닥: 누른 곳으로 걸어간다 (걷는 영역 밖이면 움직이지 않는다) */}
          <div aria-hidden="true" className="absolute inset-0 cursor-pointer" onClick={walkTo} />

          {spots.map((spot) =>
            spot.wander ? (
              <WanderingSpot key={spot.key} art={art} spot={spot} tint={tint} roomRef={roomRef} />
            ) : (
              <SpotLink key={spot.key} spot={spot} style={figureStyle(art, spot.point)}>
                {spot.figure.kind === "official" ? (
                  <WalkFigure sprite={{ src: officialCharacterSrc(spot.figure.art), flip: false }} walking={false} tint={tint} name={spot.name} tagColor={spot.tagColor} />
                ) : (
                  <>
                    <HqNameTag name={spot.name} color={spot.tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
                    <span className="flex aspect-square w-3/4 items-center justify-center rounded-xl border border-dashed border-ring/60 bg-card/90">
                      <BookUser className="size-2/3 text-primary" />
                    </span>
                  </>
                )}
              </SpotLink>
            ),
          )}

          {/* 내 캐릭터: 발끝이 위치 좌표에 오도록 아래 가운데를 맞춘다 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 transition-[left,top] ease-linear motion-reduce:transition-none"
            style={{ ...figureStyle(art, me.position), transitionDuration: `${me.moveMs}ms` }}
          >
            <WalkFigure sprite={walkSprite(character, isOwner, me.direction)} walking={me.walking} tint={tint} name={nameTag} tagColor={tagColor} />
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground break-keep">바닥을 누르면 그곳으로 걸어가고 화면이 따라와요. PC에서는 그림을 누른 뒤 방향키로도 움직일 수 있어요.</p>
    </div>
  );
}

const SPOT_LINK_CLASS =
  "absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none";

function SpotLink({ spot, style, className, children, ...handlers }: { spot: WalkSpot; style: React.CSSProperties; children: React.ReactNode } & React.ComponentProps<"a">) {
  return (
    <Link {...handlers} href={spot.href} aria-label={`${spot.name}: ${spot.note}`} className={cn(SPOT_LINK_CLASS, className)} style={style}>
      {children}
    </Link>
  );
}

const MARI: HqCharacter = { line: "official", base_key: "mari", layers: {} };

/** 걷는 영역 안을 몇 초마다 천천히 돌아다니는 에이전트. 마우스·키보드 초점이 오면 그 자리에서 멈춘다. 누르면 그 화면으로 간다. */
function WanderingSpot({ art, spot, tint, roomRef }: { art: FloorArt; spot: WalkSpot; tint: string; roomRef: React.RefObject<HTMLDivElement | null> }) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [paused, setPaused] = useState(false);
  const walker = useWalker(art, spot.point, WANDER_SPEED_PX);
  const { walking, position, follow } = walker;

  useEffect(() => {
    if (paused || walking) return;
    const rest = WANDER_REST_MS[0] + Math.random() * (WANDER_REST_MS[1] - WANDER_REST_MS[0]);
    const timer = window.setTimeout(() => {
      if (prefersReducedMotion()) return;
      const target = randomNearbyPoint(art, position, WANDER_MAX_PX);
      const route = target ? findWalkRoute(art, position, target) : null;
      if (route) follow(route);
    }, rest);
    return () => window.clearTimeout(timer);
  }, [art, paused, walking, position, follow]);

  /** 지금 화면에 보이는 위치에서 멈춘다 (진행 중인 이동 전환을 그 자리에서 끊는다) */
  const pause = () => {
    setPaused(true);
    const link = linkRef.current;
    const room = roomRef.current;
    if (link && room && walking) {
      const style = window.getComputedStyle(link);
      walker.stop({ x: (parseFloat(style.left) / room.clientWidth) * 100, y: (parseFloat(style.top) / room.clientHeight) * 100 });
    }
  };

  const idleSprite = spot.figure.kind === "official" ? { src: officialCharacterSrc(spot.figure.art), flip: false } : walkSprite(MARI, false, "down");

  return (
    <SpotLink
      ref={linkRef}
      spot={spot}
      className="transition-[left,top] ease-linear motion-reduce:transition-none"
      style={{ ...figureStyle(art, walker.position), transitionDuration: `${walker.moveMs}ms` }}
      onMouseEnter={pause}
      onMouseLeave={() => setPaused(false)}
      onFocus={pause}
      onBlur={() => setPaused(false)}
    >
      <WalkFigure sprite={walker.walking ? walkSprite(MARI, false, walker.direction) : idleSprite} walking={walker.walking} tint={tint} name={spot.name} tagColor={spot.tagColor} />
    </SpotLink>
  );
}
