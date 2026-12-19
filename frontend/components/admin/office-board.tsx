"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ApiError, getOffice } from "@/lib/api";
import type { OfficeColor, OfficeDepartment, OfficeResponse } from "@/lib/api";

// 부서 색. 테마 카드색과 섞어 라이트/다크 모두에 맞춘다.
const COLORS: Record<OfficeColor, string> = {
  orange: "#f2a65a",
  violet: "#a78bfa",
  emerald: "#5ec8a8",
  blue: "#7aa6e0",
  coral: "#f0958a",
  pink: "#f4a6c8",
  amber: "#f0c463",
};

// 부서 카드 배치 (lg 이상 3×3, 가운데는 총괄, 아래 가운데는 인프라실). API의 부서 순서와 같다.
const POSITIONS = [
  "lg:col-start-1 lg:row-start-1",
  "lg:col-start-2 lg:row-start-1",
  "lg:col-start-3 lg:row-start-1",
  "lg:col-start-1 lg:row-start-2",
  "lg:col-start-3 lg:row-start-2",
  "lg:col-start-1 lg:row-start-3",
  "lg:col-start-3 lg:row-start-3",
];

// 총괄(가운데)에서 각 칸 가운데로 잇는 점선 (0~100 좌표)
const CONNECTOR_TARGETS = [
  [16.7, 16.7],
  [50, 16.7],
  [83.3, 16.7],
  [16.7, 50],
  [83.3, 50],
  [16.7, 83.3],
  [50, 83.3],
  [83.3, 83.3],
];

// 페이지가 있는 에이전트: 누르면 해당 페이지로 이동한다.
const AGENT_LINKS: Record<string, string> = {
  mail_manager: "/admin/mail",
};

function tint(color: string, percent: number) {
  return `color-mix(in oklch, ${color} ${percent}%, var(--card))`;
}

type OfficeState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: OfficeResponse };

function DepartmentCard({ department, className }: { department: OfficeDepartment; className: string }) {
  const color = COLORS[department.color];
  return (
    <section
      aria-label={department.name}
      className={cn("relative z-10 flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <span aria-hidden="true" className="size-3 rounded-full" style={{ backgroundColor: color }} />
          {department.name}
        </h3>
        <span className="rounded-full px-3 py-0.5 text-xs font-semibold" style={{ backgroundColor: tint(color, 25) }}>
          {department.agents.length}명
        </span>
      </div>
      <ul className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-4">
        {department.agents.map((agent) => {
          const href = AGENT_LINKS[agent.key];
          const content = (
            <>
              {/* 캐릭터 자리 (캐릭터는 나중에 추가) */}
              <span
                aria-hidden="true"
                className="size-12 rounded-full transition-transform group-hover:-translate-y-0.5"
                style={{ backgroundColor: tint(color, 22), boxShadow: `inset 0 0 0 2px ${tint(color, 55)}` }}
              />
              <span className="text-center text-xs font-semibold break-keep">{agent.name}</span>
            </>
          );
          return (
            <li key={agent.key} className="w-16">
              {href ? (
                <Link
                  href={href}
                  className="group flex flex-col items-center gap-2 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:[&>span:last-child]:underline"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex flex-col items-center gap-2">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-auto pt-6">
        <div aria-hidden="true" className="h-1.5 rounded-full" style={{ backgroundColor: tint(color, 35) }} />
      </div>
    </section>
  );
}

export function OfficeBoard() {
  const [state, setState] = useState<OfficeState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getOffice()
      .then((data) => {
        if (active) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message =
          error instanceof ApiError
            ? (error.detail ?? error.message)
            : "백엔드에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.";
        setState({ status: "error", message });
      });
    return () => {
      active = false;
    };
  }, []);

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">사무실 정보를 불러오는 중입니다…</p>;
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-destructive">
        사무실 정보를 불러오지 못했습니다. {state.message}
      </p>
    );
  }

  const { data } = state;
  const { summary } = data;

  return (
    <section aria-labelledby="office-title" className="space-y-6">
      <div className="text-center">
        <h2 id="office-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {data.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          총괄 {summary.commander_count} · 부서 {summary.department_count} · 에이전트 {summary.agent_count}명 · 인프라{" "}
          {summary.infrastructure_count}
        </p>
      </div>

      <div
        className="relative grid gap-4 rounded-3xl bg-secondary/50 p-4 sm:p-6 lg:grid-cols-3 lg:grid-rows-3 lg:gap-6 lg:p-8"
        style={{
          backgroundImage: "radial-gradient(color-mix(in oklch, var(--ring) 35%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden size-full lg:block"
        >
          {CONNECTOR_TARGETS.map(([x, y]) => (
            <line
              key={`${x}-${y}`}
              x1={50}
              y1={50}
              x2={x}
              y2={y}
              strokeWidth={2}
              strokeDasharray="3 7"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-ring"
            />
          ))}
        </svg>

        {/* 가운데: 용마·총괄 */}
        <div className="relative z-10 flex items-center justify-center py-2 lg:col-start-2 lg:row-start-2">
          <div className="flex size-52 flex-col items-center justify-center rounded-full border-2 border-ring bg-card shadow-sm sm:size-56">
            <Image src="/dequus/dequus-symbol-light.svg" alt="" width={76} height={64} className="w-24 dark:hidden" />
            <Image src="/dequus/dequus-symbol-dark.svg" alt="" width={76} height={64} className="hidden w-24 dark:block" />
            <p className="mt-2 text-lg font-extrabold">{data.commander.name}</p>
            <p className="text-xs text-muted-foreground">{data.commander.description}</p>
          </div>
        </div>

        {data.departments.map((department, index) => (
          <DepartmentCard key={department.key} department={department} className={POSITIONS[index] ?? ""} />
        ))}

        {/* 아래 가운데: 인프라실 */}
        <section
          aria-label="인프라실"
          className="relative z-10 flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-start-2 lg:row-start-3"
        >
          <h3 className="text-base font-bold">인프라실</h3>
          <p className="text-xs text-muted-foreground">에이전트가 쓰는 기반 시설</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.infrastructure.map((item) => (
              <li key={item.key} className="flex flex-col items-center gap-2 rounded-xl bg-secondary/70 px-2 py-3 text-center">
                <span aria-hidden="true" className="flex w-full max-w-16 flex-col gap-1">
                  {[0, 1, 2].map((rack) => (
                    <span key={rack} className="flex h-2.5 items-center justify-end rounded-sm bg-foreground/85 pr-1">
                      <span className="size-1 rounded-full bg-emerald-400" />
                    </span>
                  ))}
                </span>
                <span className="text-xs font-bold">{item.name}</span>
                <span className="text-[11px] text-muted-foreground">{item.technology}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="text-center text-sm font-bold text-primary">{data.motto}</p>
    </section>
  );
}
