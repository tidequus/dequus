"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Box, EyeOff, Layers, MousePointer2, Move3d, Pause, Play, RotateCcw, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AgentPanel } from "./agent-panel";
import { DEPARTMENT_COLORS, SEATED_AGENTS, findAgent, type DepartmentName, type OfficeAgent } from "./agents";
import { Office2D } from "./office-2d";

// Three.js는 브라우저에서만 돌고 용량이 커서 /admin에서만 따로 불러온다.
const OfficeScene = dynamic(() => import("./office-scene").then((module) => module.OfficeScene), {
  ssr: false,
  loading: () => (
    <p className="flex size-full items-center justify-center text-sm text-muted-foreground">3D 사무실을 불러오는 중입니다…</p>
  ),
});

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// 기기의 "동작 줄이기" 설정. 켜고 끄는 순간에도 반영된다.
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

let webglSupported: boolean | null = null;

function detectWebgl() {
  if (webglSupported === null) {
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      webglSupported = context !== null;
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webglSupported = false;
    }
  }
  return webglSupported;
}

function subscribeNever() {
  return () => {};
}

const DEPARTMENTS = Object.entries(DEPARTMENT_COLORS) as [DepartmentName, string][];

export function AdminOffice() {
  const router = useRouter();
  const systemReduceMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const webgl = useSyncExternalStore(subscribeNever, detectWebgl, () => true);

  // 기본 보기는 2D(구름 사무실 그림). 3D는 버튼으로 전환한다.
  const [view, setView] = useState<"3d" | "2d">("2d");
  const [sceneFailed, setSceneFailed] = useState(false);
  const [userReduceMotion, setUserReduceMotion] = useState(false);
  const [showNameplates, setShowNameplates] = useState(true);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);

  const can3d = webgl && !sceneFailed;
  const mode = can3d ? view : "2d";
  const reduceMotion = systemReduceMotion || userReduceMotion;
  const selected = selectedCode ? (findAgent(selectedCode) ?? null) : null;

  const enter = (agent: OfficeAgent) => router.push(agent.route);
  const closePanel = () => setSelectedCode(null);
  const panel = selected ? <AgentPanel agent={selected} onClose={closePanel} onEnter={enter} /> : null;

  return (
    <section aria-labelledby="admin-office-title" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="admin-office-title" className="text-2xl font-extrabold tracking-tight">
            TIDEQUUS 용마 사무실
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">말이 달려 모으고, 용이 엮어 답한다</p>
        </div>
        <div role="toolbar" aria-label="사무실 보기 설정" className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowNameplates((value) => !value)}>
            {showNameplates ? <EyeOff aria-hidden="true" /> : <Tag aria-hidden="true" />}
            {showNameplates ? "명패 숨기기" : "명패 보기"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={systemReduceMotion}
            title={systemReduceMotion ? "기기 설정에서 동작 줄이기가 켜져 있습니다" : undefined}
            onClick={() => setUserReduceMotion((value) => !value)}
          >
            {reduceMotion ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            {systemReduceMotion ? "기기에서 동작 줄임" : reduceMotion ? "동작 켜기" : "동작 줄이기"}
          </Button>
          {can3d && (
            <Button type="button" variant="outline" size="sm" onClick={() => setView(mode === "3d" ? "2d" : "3d")}>
              {mode === "3d" ? <Layers aria-hidden="true" /> : <Box aria-hidden="true" />}
              {mode === "3d" ? "2D 보기" : "3D 보기"}
            </Button>
          )}
          {mode === "3d" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedCode(null);
                setResetToken((value) => value + 1);
              }}
            >
              <RotateCcw aria-hidden="true" />
              처음 시점으로
            </Button>
          )}
        </div>
      </div>

      <div
        className={cn(
          "relative overflow-hidden rounded-3xl border border-border shadow-sm",
          mode === "3d"
            ? "h-[60svh] min-h-[360px] bg-card sm:h-[70svh] sm:min-h-[520px]"
            : "w-full bg-background",
        )}
      >
        {mode === "3d" ? (
          <OfficeScene
            agents={SEATED_AGENTS}
            selectedCode={selectedCode}
            hoveredCode={hoveredCode}
            showNameplates={showNameplates}
            reduceMotion={reduceMotion}
            resetToken={resetToken}
            onHover={setHoveredCode}
            onSelect={setSelectedCode}
            onUnavailable={() => setSceneFailed(true)}
          />
        ) : (
          <Office2D
            agents={SEATED_AGENTS}
            selectedCode={selectedCode}
            hoveredCode={hoveredCode}
            showNameplates={showNameplates}
            reduceMotion={reduceMotion}
            onHover={setHoveredCode}
            onSelect={setSelectedCode}
            onClearSelection={closePanel}
          />
        )}

        {mode === "3d" && (
          <p className="pointer-events-none absolute bottom-3 left-3 z-20 hidden items-center gap-3 rounded-2xl border border-border bg-card/85 px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-md lg:flex">
            <span className="flex items-center gap-1">
              <Move3d aria-hidden="true" className="size-3.5" />
              드래그 회전 · 휠 확대/축소
            </span>
            <span aria-hidden="true" className="opacity-40">
              |
            </span>
            <span className="flex items-center gap-1">
              <MousePointer2 aria-hidden="true" className="size-3.5" />
              캐릭터·명패 클릭
            </span>
          </p>
        )}

        {/* 640px 이상: 그림 오른쪽 위에 겹쳐 띄운다. */}
        {panel && <div className="absolute top-4 right-4 z-40 hidden w-80 sm:block">{panel}</div>}
      </div>

      {/* 휴대폰: 그림 아래에 띄운다. */}
      {panel && <div className="sm:hidden">{panel}</div>}

      {mode === "3d" && (
        <p className="text-xs text-muted-foreground lg:hidden">한 손가락으로 돌리고, 두 손가락으로 확대하고, 캐릭터나 명패를 탭해 고릅니다.</p>
      )}

      <ul aria-label="부서 색" className="flex flex-wrap gap-x-3 gap-y-1.5">
        {DEPARTMENTS.map(([name, color]) => (
          <li key={name} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: color }} />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
