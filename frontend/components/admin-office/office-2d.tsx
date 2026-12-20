"use client";

import { useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { DEPARTMENT_COLORS, agentIdentity, type AgentKind, type DepartmentName, type OfficeAgent } from "./agents";
import styles from "./office-2d.module.css";

type Office2DProps = {
  agents: OfficeAgent[];
  selectedCode: string | null;
  hoveredCode: string | null;
  showNameplates: boolean;
  reduceMotion: boolean;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
  /** 배경 빈 곳을 누르면 선택 해제 */
  onClearSelection: () => void;
};

/** 명패를 얼굴(position_percent)에서 머리 위로 띄우는 높이 (그림 높이 대비 %, 꼬리 끝 기준).
 * 그림에서 얼굴 점부터 머리 끝까지가 말 약 2~3%, 용은 왕관까지 약 4%, 서버실은 랙 위쪽 기준. */
const PLATE_LIFT: Record<AgentKind, number> = { agent: 3.6, orchestrator: 5.4, infra: 6 };

/** 옆 캐릭터 머리를 가리는 명패만 몸통을 옆으로 민다 (명패 너비 대비 비율). 꼬리는 제자리에서 캐릭터를 가리킨다.
 * 데스크톱 화면 측정으로 정한 값. */
const PLATE_NUDGE: Partial<Record<string, number>> = {
  patent_checker: 0.3,
  data_cleaner: -0.1,
  saju_reader: 0.3,
};

/** 카드가 마우스 쪽으로 기우는 최대 각도 */
const MAX_TILT_DEG = 5.5;

/** 떠다니는 빛 입자: [left %, top %, 지름 px, 주기 s, 지연 s] */
const PARTICLES: readonly (readonly [number, number, number, number, number])[] = [
  [6, 18, 6, 6.5, 0],
  [14, 72, 4, 7.5, 1.2],
  [24, 8, 5, 5.8, 2.1],
  [48, 4, 4, 8.2, 0.6],
  [76, 10, 6, 6.9, 1.8],
  [90, 34, 4, 7.2, 0.3],
  [88, 80, 5, 6.1, 2.6],
  [60, 94, 4, 7.8, 1.4],
];

/** 빛 구슬이 지나가는 길: office-2d-clouds.jpg 바닥에 그려진 점선 길의 꺾이는 지점 (그림 기준 % 좌표).
 * 그림에서 바닥 점선(따뜻한 크림색) 픽셀만 골라 좌표를 땄다. 선은 그리지 않고 빛 구슬만 이 길을 따라 움직인다.
 * 인프라실은 바닥 점선 길이 없어 빼고, 운영실은 위에서 두 갈래(Y자)라 갈래마다 하나씩 둔다.
 * 점선 길 중 명패가 덮는 구간(용마·카피라이터·사주 풀이·프론트엔드 명패 아래)은 빼고 보이는 구간만 지나간다.
 * dur: 길이에 맞춘 한 바퀴 시간(초). */
const FLOW_ROUTES: readonly { key: string; department: DepartmentName; path: string; dur: number }[] = [
  { key: "operations-left", department: "운영실", path: "M50 32.6 L50 24.1 L46.6 22.1", dur: 2.4 },
  { key: "operations-right", department: "운영실", path: "M50 32.6 L50 24.1 L54.5 21.2", dur: 2.4 },
  { key: "research", department: "리서치실", path: "M40.7 39.7 L37.3 37.9", dur: 1.6 },
  { key: "engineering", department: "공학실", path: "M61.2 38.5 L63.4 37.5", dur: 1.2 },
  { key: "sales", department: "영업실", path: "M42.6 60.2 L37.6 58.4", dur: 1.6 },
  { key: "creative", department: "크리에이티브실", path: "M43.2 59.9 L40.9 61.1", dur: 1.2 },
  { key: "data", department: "데이터실", path: "M57.3 60.2 L60.2 60.9 L63.4 59.0", dur: 1.8 },
  { key: "development", department: "개발실", path: "M57.3 60.2 L61.5 62.5 L61.65 69.3 L78.8 78.4", dur: 4.2 },
];

/** 3D를 띄울 수 없거나 2D 보기를 골랐을 때: 구름 사무실 그림 위 position_percent 자리에 명패를 놓는다. */
export function Office2D({
  agents,
  selectedCode,
  hoveredCode,
  showNameplates,
  reduceMotion,
  onHover,
  onSelect,
  onClearSelection,
}: Office2DProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });

  // 패럴랙스: CSS 변수만 바꾼다. React 상태를 거치지 않으므로 화면 전체가 다시 그려지지 않는다.
  const applyTilt = (x: number, y: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--tilt-x", `${(-y * MAX_TILT_DEG).toFixed(2)}deg`);
    stage.style.setProperty("--tilt-y", `${(x * MAX_TILT_DEG).toFixed(2)}deg`);
    stage.style.setProperty("--shift-x", x.toFixed(3));
    stage.style.setProperty("--shift-y", y.toFixed(3));
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    // 터치는 탭·스크롤과 헷갈리지 않게 기울이지 않는다.
    if (reduceMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1)),
      y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1)),
    };
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      applyTilt(pointerRef.current.x, pointerRef.current.y);
    });
  };

  const handlePointerLeave = () => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    applyTilt(0, 0);
  };

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      const stage = stageRef.current;
      for (const name of ["--tilt-x", "--tilt-y", "--shift-x", "--shift-y"]) stage?.style.removeProperty(name);
    }
    return () => cancelAnimationFrame(frameRef.current);
  }, [reduceMotion]);

  const focusCode = hoveredCode ?? selectedCode;
  const focus = focusCode ? agents.find((agent) => agent.code === focusCode)?.position_percent : null;

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClearSelection}
      className={cn(styles.stage, reduceMotion && styles.still, "relative overflow-hidden px-1.5 py-3 sm:px-10 sm:py-10")}
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% 38%, var(--card) 0%, var(--background) 55%, color-mix(in oklch, var(--secondary) 85%, var(--primary)) 100%)",
      }}
    >
      {/* 액자 바깥: 흐린 파스텔 구름 2개와 떠다니는 빛 입자 */}
      <div
        aria-hidden="true"
        className={cn(
          styles.cloud,
          "pointer-events-none absolute -top-10 -left-16 h-48 w-72 rounded-full bg-[#f6c9de]/50 blur-3xl dark:bg-[#7bc2b8]/25",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          styles.cloud,
          styles.cloudSlow,
          "pointer-events-none absolute -right-20 -bottom-12 h-56 w-80 rounded-full bg-[#c9e9df]/55 blur-3xl dark:bg-[#a78bfa]/20",
        )}
      />
      {PARTICLES.map(([left, top, size, duration, delay]) => (
        <span
          key={`${left}-${top}`}
          aria-hidden="true"
          className={cn(styles.particle, "pointer-events-none absolute rounded-full bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.9)] dark:bg-[#d8f3ea]/60")}
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: size,
            height: size,
            animationDuration: `${duration}s`,
            animationDelay: `${delay}s`,
          }}
        />
      ))}

      <div
        className={cn(
          styles.card,
          "relative mx-auto aspect-square w-full max-w-[680px] overflow-hidden rounded-[28px] bg-[#f3eefc] shadow-xl ring-1 ring-border dark:bg-[#2d5e5c]",
        )}
      >
        <div className={cn(styles.imageLayer, "absolute inset-0")}>
          <Image
            src="/dequus/office-2d-clouds.jpg"
            alt="TIDEQUUS 용마 사무실 그림: 구름 위에 떠 있는 3×3 사무실, 가운데 총괄 용과 둘레 여덟 방의 말 에이전트"
            fill
            sizes="(min-width: 768px) 680px, 100vw"
            className="object-cover dark:[filter:brightness(0.84)_contrast(1.06)_saturate(0.92)]"
            priority
          />
        </div>

        {/* 그림 바닥의 점선 길을 따라 흐르는 빛 구슬 (선 자체는 그림에 이미 있어 그리지 않는다) */}
        {!reduceMotion && (
          <svg aria-hidden="true" viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full">
            {FLOW_ROUTES.map((route, index) => {
              const color = DEPARTMENT_COLORS[route.department];
              return (
                <g key={route.key}>
                  <circle r={1} fill={color} opacity={0.4} />
                  <circle r={0.55} fill="#ffffff" />
                  {/* begin을 음수로 줘서 처음부터 길 위에서 움직이게 한다 (시작 전 왼쪽 위 (0,0)에 머무르지 않게). */}
                  <animateMotion dur={`${route.dur}s`} begin={`-${index * 0.4}s`} repeatCount="indefinite" path={route.path} />
                </g>
              );
            })}
          </svg>
        )}

        {/* 스포트라이트: 마우스를 올리거나 고른 명패 주변만 밝게 */}
        <div
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-0 transition-opacity duration-300", focus ? "opacity-100" : "opacity-0")}
          style={
            focus
              ? {
                  backgroundImage: `radial-gradient(circle at ${focus.x}% ${focus.y}%, transparent 0%, transparent 10%, rgb(20 12 40 / 0.3) 34%)`,
                }
              : undefined
          }
        />

        {showNameplates && (
          <div className={cn(styles.plateLayer, "absolute inset-0")}>
            {agents.map((agent) => {
              if (!agent.position_percent) return null;
              const isSelected = selectedCode === agent.code;
              const isHovered = hoveredCode === agent.code;
              const nudge = PLATE_NUDGE[agent.code];
              return (
                // 명패는 캐릭터 얼굴(position_percent)에서 머리 위로 띄우고, 꼬리(▼)가 캐릭터를 가리킨다.
                <div
                  key={agent.code}
                  className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
                  style={{
                    left: `${agent.position_percent.x}%`,
                    top: `${agent.position_percent.y - PLATE_LIFT[agent.kind]}%`,
                    zIndex: isSelected ? 30 : isHovered ? 20 : 10,
                  }}
                >
                  {isHovered && (
                    // 휴대폰에서는 탭하면 명패가 펼쳐지고 아래 패널에 같은 정보가 나오므로 말풍선은 640px 이상에서만
                    <div className="pointer-events-none absolute bottom-full mb-1 hidden animate-in rounded-lg bg-primary px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-primary-foreground shadow-md fade-in zoom-in-95 sm:block">
                      {agentIdentity(agent)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(agent.code);
                    }}
                    onMouseEnter={() => onHover(agent.code)}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => onHover(agent.code)}
                    onBlur={() => onHover(null)}
                    aria-pressed={isSelected}
                    aria-label={`${agent.role} (${agentIdentity(agent)})`}
                    className={cn(
                      // 휴대폰에서는 작은 핀이라 보이지 않는 여백으로 누를 자리를 넓힌다.
                      "group -m-2 flex origin-bottom flex-col items-center p-2 outline-none transition-transform sm:m-0 sm:p-0",
                      (isHovered || isSelected) && "scale-110",
                    )}
                  >
                    <span
                      className={cn(
                        "flex items-center rounded-full border text-[9px] leading-tight font-bold whitespace-nowrap shadow-sm backdrop-blur-md group-focus-visible:ring-3 group-focus-visible:ring-ring/50 sm:gap-1 sm:px-2 sm:py-0.5 sm:text-[10px]",
                        // 640px 미만: 고른 명패만 하는 일을 펼치고, 나머지는 부서 색 점 핀
                        isSelected ? "gap-1 px-1.5 py-px text-[#1b1433]" : "p-[2px] bg-card/90 text-foreground",
                      )}
                      style={{
                        borderColor: agent.color,
                        backgroundColor: isSelected ? agent.color : undefined,
                        transform: nudge ? `translateX(${nudge * 100}%)` : undefined,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className={cn("size-1.5 shrink-0 rounded-full sm:size-2", !isSelected && styles.pulse)}
                        style={{ backgroundColor: isSelected ? "#ffffff" : agent.color }}
                      />
                      <span className={isSelected ? undefined : "hidden sm:inline"}>{agent.role}</span>
                    </span>
                    {/* 꼬리: 명패와 같은 색의 작은 마름모 아래 절반 */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "-mt-[3px] size-1.5 rotate-45 border-r border-b sm:-mt-1 sm:size-2",
                        isSelected ? "" : "bg-card/90 backdrop-blur-md",
                      )}
                      style={{ borderColor: agent.color, backgroundColor: isSelected ? agent.color : undefined }}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
