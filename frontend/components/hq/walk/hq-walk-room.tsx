"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookUser, Sprout } from "lucide-react";
import type { HqCharacter } from "@/lib/hq-api";
import { cn } from "@/lib/utils";
import { HqCharacterView, HqNameTag } from "../hq-common";
import { CHARACTER_IMAGE_SIZE, OfficialCharacter, type OfficialArt } from "../official-character";
import { TILE_KINDS, type FloorPlan, type TileKind, type WalkCell, type WalkDirection } from "./floor-plan";
import { ARROW_KEYS, DIRECTION_STEPS, blockedCells, findPath, isWalkable, stepDirection } from "./walk-path";
import { walkSprite } from "./walk-sprite";

// 걷는 방: 바닥을 누르면(터치 포함) 그 칸까지 걸어가고, PC에서는 방향키로 한 칸씩 움직인다.
// 벽·가구·자리는 지나가지 못한다. 위치는 이 화면 안에서만 기억한다 (서버 저장·실시간 공유 없음).

const STEP_MS = 170;

export type WalkSpotFigure =
  | { kind: "official"; art: OfficialArt }
  | { kind: "member"; character: HqCharacter | null }
  | { kind: "address_book" };

/** 방 안에 놓인 자리 하나. href가 있으면 누르면 그 화면으로 간다. */
export type WalkSpot = {
  key: string;
  cell: WalkCell;
  name: string;
  tagColor: string;
  figure: WalkSpotFigure;
  href?: string;
  note?: string;
};

type HqWalkRoomProps = {
  label: string;
  plan: FloorPlan;
  character: HqCharacter | null;
  isOwner: boolean;
  nameTag: string;
  tagColor: string;
  spots?: WalkSpot[];
};

const TILE_CLASS: Record<TileKind, string> = {
  wall: "bg-slate-400/80 dark:bg-slate-600/80",
  desk: "rounded-md border border-amber-400/80 bg-amber-200 dark:border-amber-700 dark:bg-amber-900/70",
  plant: "flex items-center justify-center",
  shelf: "rounded-sm border border-indigo-300 bg-indigo-200 dark:border-indigo-700 dark:bg-indigo-900/70",
  sofa: "rounded-lg border border-rose-300 bg-rose-200 dark:border-rose-700 dark:bg-rose-900/70",
};

function cellBox(plan: FloorPlan, cell: WalkCell): React.CSSProperties {
  return {
    left: `${(cell.x / plan.cols) * 100}%`,
    top: `${(cell.y / plan.rows) * 100}%`,
    width: `${100 / plan.cols}%`,
    height: `${100 / plan.rows}%`,
  };
}

/** 캐릭터·자리 위치: 칸 가운데 아래에 발을 맞춘다 */
function figureBox(plan: FloorPlan, cell: WalkCell): React.CSSProperties {
  return {
    left: `${((cell.x + 0.5) / plan.cols) * 100}%`,
    top: `${((cell.y + 1) / plan.rows) * 100}%`,
    width: `${(1.7 / plan.cols) * 100}%`,
    zIndex: 10 + cell.y,
  };
}

export function HqWalkRoom({ label, plan, character, isOwner, nameTag, tagColor, spots = [] }: HqWalkRoomProps) {
  const roomRef = useRef<HTMLDivElement>(null);
  const lastKeyMove = useRef(0);
  const [position, setPosition] = useState<{ cell: WalkCell; direction: WalkDirection }>({ cell: plan.start, direction: "down" });
  const [path, setPath] = useState<WalkCell[]>([]);
  const [steps, setSteps] = useState(0);
  const blocked = useMemo(() => blockedCells(plan, spots.map((spot) => spot.cell)), [plan, spots]);

  useEffect(() => {
    if (path.length === 0) return;
    const timer = window.setTimeout(() => {
      const [next, ...rest] = path;
      setPosition((current) => ({ cell: next, direction: stepDirection(current.cell, next) }));
      setSteps((count) => count + 1);
      setPath(rest);
    }, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [path]);

  const walkTo = (event: React.MouseEvent<HTMLDivElement>) => {
    roomRef.current?.focus({ preventScroll: true });
    const rect = event.currentTarget.getBoundingClientRect();
    const target = {
      x: Math.floor(((event.clientX - rect.left) / rect.width) * plan.cols),
      y: Math.floor(((event.clientY - rect.top) / rect.height) * plan.rows),
    };
    const route = findPath(plan, blocked, position.cell, target);
    if (route) setPath(route);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const direction = ARROW_KEYS[event.key];
    if (!direction) return;
    event.preventDefault();
    const now = Date.now();
    if (now - lastKeyMove.current < STEP_MS) return;
    lastKeyMove.current = now;
    setPath([]);
    const step = DIRECTION_STEPS[direction];
    const next = { x: position.cell.x + step.x, y: position.cell.y + step.y };
    if (isWalkable(plan, blocked, next)) {
      setPosition({ cell: next, direction });
      setSteps((count) => count + 1);
    } else {
      setPosition((current) => ({ ...current, direction }));
    }
  };

  const sprite = walkSprite(character, isOwner, position.direction);

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl">
        <div
          ref={roomRef}
          role="group"
          aria-label={`${label}: 바닥을 누르면 걸어가고, 방향키로도 움직입니다`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="relative min-w-[30rem] touch-manipulation overflow-hidden rounded-2xl border border-border bg-secondary/40 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/60"
          style={{
            aspectRatio: `${plan.cols} / ${plan.rows}`,
            backgroundImage:
              "linear-gradient(to right, rgb(127 127 127 / 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgb(127 127 127 / 0.14) 1px, transparent 1px)",
            backgroundSize: `${100 / plan.cols}% ${100 / plan.rows}%`,
          }}
        >
          {/* 바닥: 누른 칸으로 걸어간다 */}
          <div aria-hidden="true" className="absolute inset-0 cursor-pointer" onClick={walkTo} />

          {plan.tiles.flatMap((row, y) =>
            [...row].map((tile, x) => {
              const kind = TILE_KINDS[tile];
              if (!kind) return null;
              return (
                <div key={`${x}-${y}`} aria-hidden="true" className={cn("pointer-events-none absolute", TILE_CLASS[kind])} style={cellBox(plan, { x, y })}>
                  {kind === "plant" && <Sprout className="size-3/4 text-emerald-600 dark:text-emerald-400" />}
                </div>
              );
            }),
          )}

          {spots.map((spot) => (
            <WalkSpotFigureView key={spot.key} plan={plan} spot={spot} />
          ))}

          {/* 내 캐릭터 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 transition-[left,top] ease-linear motion-reduce:transition-none"
            style={{ ...figureBox(plan, position.cell), zIndex: 10 + position.cell.y, transitionDuration: `${STEP_MS}ms` }}
          >
            <HqNameTag name={nameTag} color={tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
            <Image
              src={sprite.src}
              alt=""
              width={CHARACTER_IMAGE_SIZE}
              height={CHARACTER_IMAGE_SIZE}
              className={cn(
                "w-full object-contain transition-transform duration-150 motion-reduce:transition-none",
                sprite.flip && "-scale-x-100",
                steps % 2 === 1 && "-translate-y-[6%]",
              )}
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground break-keep">바닥을 누르면 그곳으로 걸어가요. PC에서는 방을 누른 뒤 방향키로도 움직일 수 있어요.</p>
    </div>
  );
}

function WalkSpotFigureView({ plan, spot }: { plan: FloorPlan; spot: WalkSpot }) {
  const body = (
    <>
      <HqNameTag name={spot.name} color={spot.tagColor} className="px-1.5 text-[10px] whitespace-nowrap" />
      {spot.figure.kind === "official" && <OfficialCharacter art={spot.figure.art} className="w-full" />}
      {spot.figure.kind === "member" && <HqCharacterView character={spot.figure.character} label="" className="aspect-square w-full" />}
      {spot.figure.kind === "address_book" && (
        <span className="flex aspect-square w-full items-center justify-center rounded-xl border border-dashed border-ring/60 bg-card">
          <BookUser className="size-2/3 text-primary" />
        </span>
      )}
    </>
  );
  const className = "absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5";
  if (!spot.href) {
    return (
      <div aria-hidden="true" className={cn("pointer-events-none", className)} style={figureBox(plan, spot.cell)}>
        {body}
      </div>
    );
  }
  return (
    <Link
      href={spot.href}
      aria-label={spot.note ? `${spot.name}: ${spot.note}` : spot.name}
      className={cn(className, "rounded-xl transition-transform hover:-translate-y-[105%] focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none motion-reduce:transition-none")}
      style={figureBox(plan, spot.cell)}
    >
      {body}
    </Link>
  );
}
