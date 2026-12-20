"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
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

/** 캐릭터 클릭 영역 (그림 대비 %). 얼굴(position_percent) 기준으로 가로 w, 세로 h, 가운데를 오른쪽 dx·아래 dy만큼 옮긴다.
 * 흰말은 머리~책상, 용은 왕관~꼬리, 서버실은 서버 랙을 덮는다. 그림과 같은 % 단위라 화면 크기가 바뀌어도 어긋나지 않는다.
 * 새 사무실 그림(office-2d.webp)에서 이웃 캐릭터 영역과 겹치지 않게 재서 정한 값. */
const HOTSPOT: Record<AgentKind, { w: number; h: number; dx: number; dy: number }> = {
  agent: { w: 7, h: 8.8, dx: 0, dy: 0.9 },
  orchestrator: { w: 11.5, h: 15, dx: 1.8, dy: 2.3 },
  infra: { w: 22, h: 14, dx: 2, dy: 0 },
};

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

/** 빛 구슬이 지나가는 길: office-2d.webp 바닥에 그려진 점선 길 (그림 기준 % 좌표).
 * 점선을 크게 확대해 점 하나하나의 중심을 따라 좌표를 땄고, 그림에 그려진 동그란 빛 점(갈림길·중간 점)도 지나가게 했다.
 * 선은 그리지 않고 빛 구슬만 움직인다. 명패가 덮는 구간(총괄 에이전트·사주 풀이·프론트엔드 명패 아래)과
 * 용 뿔에 닿는 구간은 뺐다. dur: 길이에 맞춘 한 바퀴 시간(초, 같은 속도로 흐르게). */
const FLOW_ROUTES: readonly { key: string; department: DepartmentName; path: string; dur: number }[] = [
  { key: "operations-left", department: "운영실", path: "M50.68 28.44 L50.68 21.55 L46.24 19.22", dur: 2.5 },
  { key: "operations-right", department: "운영실", path: "M50.68 28.44 L50.68 21.55 L54.97 19.37", dur: 2.5 },
  { key: "west", department: "영업실", path: "M42.55 38 L36.01 34.5", dur: 1.5 },
  { key: "east", department: "데이터실", path: "M59.74 37.06 L65.47 34.03", dur: 1.3 },
  { key: "creative", department: "크리에이티브실", path: "M43.13 56.72 L41.16 57.73 L36.58 55.63", dur: 1.5 },
  { key: "development", department: "개발실", path: "M57.69 56.49 L60.78 57.89 L65.71 55.17", dur: 1.9 },
  { key: "development-low", department: "개발실", path: "M60.78 57.89 L62.41 59.18 L62.41 66.05 L81.42 76.92", dur: 6.4 },
];

/** 강조(마우스 올림·선택) 때 명패 둘레: 확대하지 않고 부서 색 테두리와 그림자만 더한다 (글자가 흐려지지 않게). */
function plateHighlight(color: string): CSSProperties {
  return { boxShadow: `0 0 0 1.5px ${color}, 0 4px 12px rgb(20 12 40 / 0.22)` };
}

/** 관리자 AI 사무실 2D 화면: 사무실 그림 위에 말풍선 자리 명패, 캐릭터 클릭 영역, 빛 구슬을 얹는다. */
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

  // 패럴랙스: 액자 바깥 배경(구름·빛 입자)만 움직인다. 그림 카드와 명패는 고정해 항상 선명하게 둔다.
  // CSS 변수만 바꾸므로 React가 다시 그리지 않는다.
  const applyShift = (x: number, y: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--shift-x", x.toFixed(3));
    stage.style.setProperty("--shift-y", y.toFixed(3));
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    // 터치는 탭·스크롤과 헷갈리지 않게 움직이지 않는다.
    if (reduceMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1)),
      y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1)),
    };
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      applyShift(pointerRef.current.x, pointerRef.current.y);
    });
  };

  const handlePointerLeave = () => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    applyShift(0, 0);
  };

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      const stage = stageRef.current;
      for (const name of ["--shift-x", "--shift-y"]) stage?.style.removeProperty(name);
    }
    return () => cancelAnimationFrame(frameRef.current);
  }, [reduceMotion]);

  const focusCode = hoveredCode ?? selectedCode;
  const focus = focusCode ? agents.find((agent) => agent.code === focusCode)?.position_percent : null;

  const select = (code: string) => (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    onSelect(code);
  };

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
      {/* 액자 바깥: 흐린 파스텔 구름 2개와 떠다니는 빛 입자. 마우스 반대쪽으로 살짝 움직여 입체감을 준다. */}
      <div aria-hidden="true" className={cn(styles.backdropLayer, "pointer-events-none absolute inset-0")}>
        <div
          className={cn(
            styles.cloud,
            "absolute -top-10 -left-16 h-48 w-72 rounded-full bg-[#f6c9de]/50 blur-3xl dark:bg-[#7bc2b8]/25",
          )}
        />
        <div
          className={cn(
            styles.cloud,
            styles.cloudSlow,
            "absolute -right-20 -bottom-12 h-56 w-80 rounded-full bg-[#c9e9df]/55 blur-3xl dark:bg-[#a78bfa]/20",
          )}
        />
        {PARTICLES.map(([left, top, size, duration, delay]) => (
          <span
            key={`${left}-${top}`}
            className={cn(styles.particle, "absolute rounded-full bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.9)] dark:bg-[#d8f3ea]/60")}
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
      </div>

      {/* 그림 카드: 기울이거나 확대하지 않는다 (글씨·그림이 흐려지지 않게). */}
      {/* @container: 명패 글자 크기를 그림 너비에 맞춰(cqw) 바꾸기 위해 카드를 기준 상자로 둔다. 비율은 그림(1222×1287) 그대로 */}
      <div className="@container relative mx-auto aspect-[1222/1287] w-full max-w-[680px] overflow-hidden rounded-[28px] bg-[#f3eefc] shadow-xl ring-1 ring-border dark:bg-[#2d5e5c]">
        <Image
          src="/dequus/office-2d.webp"
          alt="TIDEQUUS AI 사무실 그림: 구름 위 3×3 사무실, 가운데 원탁의 파란 용 총괄과 둘레 방의 흰말 직원들"
          fill
          sizes="(min-width: 768px) 680px, 100vw"
          className="object-cover dark:[filter:brightness(0.84)_contrast(1.06)_saturate(0.92)]"
          priority
        />

        {/* 그림 바닥의 점선 길을 따라 흐르는 빛 구슬 (선 자체는 그림에 이미 있어 그리지 않는다) */}
        {!reduceMotion && (
          // preserveAspectRatio="none": 그림이 정사각형이 아니므로(1222×1287) % 좌표가 그림과 정확히 겹치게 늘인다.
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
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

        {/* 스포트라이트: 마우스를 올리거나 고른 캐릭터 주변만 밝게 */}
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

        {/* 캐릭터 클릭 영역: 캐릭터 위에 마우스를 올리면 강조되고, 누르면 명패를 누른 것과 같은 정보 창이 뜬다.
            키보드는 명패로 고르므로 Tab 순서에서는 뺀다. */}
        <div className="absolute inset-0">
          {agents.map((agent) => {
            if (!agent.position_percent) return null;
            const box = HOTSPOT[agent.kind];
            const isActive = hoveredCode === agent.code || selectedCode === agent.code;
            return (
              <button
                key={agent.code}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={select(agent.code)}
                onMouseEnter={() => onHover(agent.code)}
                onMouseLeave={() => onHover(null)}
                className={cn(
                  "absolute cursor-pointer rounded-[45%] transition-[box-shadow,background-color] duration-200 outline-none",
                  isActive ? "bg-white/15" : "bg-transparent",
                )}
                style={{
                  left: `${agent.position_percent.x + box.dx - box.w / 2}%`,
                  top: `${agent.position_percent.y + box.dy - box.h / 2}%`,
                  width: `${box.w}%`,
                  height: `${box.h}%`,
                  boxShadow: isActive ? `0 0 0 2px ${agent.color}, 0 0 18px 2px ${agent.color}` : undefined,
                }}
              />
            );
          })}
        </div>

        {showNameplates && (
          // 명패 층 전체는 마우스를 통과시키고(아래 캐릭터 클릭 영역이 받도록) 명패 버튼만 받는다.
          <div className="pointer-events-none absolute inset-0">
            {agents.map((agent) => {
              if (!agent.label_box) return null;
              const box = agent.label_box;
              const isSelected = selectedCode === agent.code;
              const isHovered = hoveredCode === agent.code;
              return (
                // 그림에 그려진 말풍선 자리(label_box)에 올바른 이름의 명패를 정확히 겹친다 (그림 속 오타 가리기).
                // 위치·크기를 그림 대비 %로 주고 가운데 맞춤도 flex로 해서 transform 없이 선명하게 그린다.
                <div
                  key={agent.code}
                  className="absolute flex items-center justify-center"
                  style={{
                    left: `${box.x}%`,
                    top: `${box.y}%`,
                    width: `${box.w}%`,
                    height: `${box.h}%`,
                    zIndex: isSelected ? 30 : isHovered ? 20 : 10,
                  }}
                >
                  {isHovered && (
                    // 휴대폰에서는 탭하면 명패가 펼쳐지고 아래 패널에 같은 정보가 나오므로 말풍선은 640px 이상에서만
                    <div className="pointer-events-none absolute inset-x-0 bottom-full mb-1 hidden justify-center sm:flex">
                      <div className="animate-in rounded-lg bg-primary px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-primary-foreground shadow-md fade-in">
                        {agentIdentity(agent)}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={select(agent.code)}
                    onMouseEnter={() => onHover(agent.code)}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => onHover(agent.code)}
                    onBlur={() => onHover(null)}
                    aria-pressed={isSelected}
                    aria-label={`${agent.role} (${agentIdentity(agent)})`}
                    className={cn(
                      // 말풍선을 완전히 덮도록 불투명 바탕 + 최소 크기 = 말풍선 크기. 글자가 더 길면 양옆으로 넓어진다.
                      "pointer-events-auto flex h-full min-w-full items-center justify-center gap-[0.5cqw] rounded-full border-[1.5px] px-[0.8cqw] leading-none font-bold whitespace-nowrap outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50",
                      "text-[10px] sm:text-[length:1.45cqw]",
                      isSelected ? "text-[#1b1433]" : "text-[#1c2a6b] dark:text-foreground",
                      !isSelected && (isHovered ? "bg-white dark:bg-[#2d5e5c]" : "bg-[#fdfcff] dark:bg-[#2d5e5c]"),
                    )}
                    style={{
                      borderColor: agent.color,
                      backgroundColor: isSelected ? agent.color : undefined,
                      ...(isHovered || isSelected ? plateHighlight(agent.color) : null),
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("size-[5px] shrink-0 rounded-full sm:size-[1.2cqw]", !isSelected && styles.pulse)}
                      style={{ backgroundColor: isSelected ? "#ffffff" : agent.color }}
                    />
                    {/* 640px 미만: 고른 명패만 하는 일을 펼치고, 나머지는 부서 색 점만 (말풍선 자리는 그대로 덮는다) */}
                    <span className={isSelected ? undefined : "hidden sm:inline"}>{agent.role}</span>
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
