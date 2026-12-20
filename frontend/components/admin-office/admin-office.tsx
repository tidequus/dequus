"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AgentPanel } from "./agent-panel";
import { DEPARTMENT_COLORS, SEATED_AGENTS, findAgent, type DepartmentName, type OfficeAgent } from "./agents";
import { Office2D } from "./office-2d";

// 관리자 AI 사무실은 2D 사무실 그림만 제공한다 (3D 보기·전환은 이번 범위에서 뺐다. office-scene.tsx는 복구용으로 남겨 둔다).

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

const DEPARTMENTS = Object.entries(DEPARTMENT_COLORS) as [DepartmentName, string][];

export function AdminOffice() {
  const router = useRouter();
  const systemReduceMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);

  const [userReduceMotion, setUserReduceMotion] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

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
          {/* "명패 숨기기"는 잠시 뺐다: 사무실 그림에 말풍선(일부 오타)이 그려져 있어 명패를 숨기면 그대로 드러난다.
              말풍선 없는 깨끗한 그림을 받으면 다시 넣는다. */}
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
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-3xl border border-border bg-background shadow-sm">
        <Office2D
          agents={SEATED_AGENTS}
          selectedCode={selectedCode}
          hoveredCode={hoveredCode}
          showNameplates
          reduceMotion={reduceMotion}
          onHover={setHoveredCode}
          onSelect={setSelectedCode}
          onClearSelection={closePanel}
        />

        {/* 640px 이상: 그림 오른쪽 위에 겹쳐 띄운다. */}
        {panel && <div className="absolute top-4 right-4 z-40 hidden w-80 sm:block">{panel}</div>}
      </div>

      {/* 휴대폰: 그림 아래에 띄운다. */}
      {panel && <div className="sm:hidden">{panel}</div>}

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
