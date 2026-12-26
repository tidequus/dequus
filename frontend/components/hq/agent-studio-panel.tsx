"use client";

import Link from "next/link";
import { ArrowRight, Bot, ClipboardCheck, Clock, Plug, ScrollText, ShieldCheck, TriangleAlert, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HqAuditLog } from "@/lib/hq-api";
import { AGENTS, agentLabel } from "@/components/admin-office/agents";
import { STUDIO_ADMIN, STUDIO_ZONE_LABELS, studioRoster, type StudioZone } from "./agent-studio-layout";
import { HqMessage } from "./hq-common";
import { useHqData } from "./use-hq-data";

/** 아직 서버에 데이터가 없는 영역. 상태를 지어내지 않고 "준비 중" 또는 "승인 필요"로만 보여 준다 */
const PENDING_AREAS: { title: string; icon: typeof Bot; state: "준비 중" | "승인 필요"; note: string }[] = [
  { title: "에이전트 실행 상태", icon: Bot, state: "준비 중", note: "실행 상태를 보고하는 서버 API가 아직 없습니다. 연결 전까지 상태를 표시하지 않습니다." },
  { title: "작업 대기열", icon: Clock, state: "준비 중", note: "작업 대기열 저장소와 API가 없습니다." },
  { title: "워크플로 모니터링", icon: Workflow, state: "준비 중", note: "실행 중인 워크플로를 보고하는 경로가 없습니다." },
  { title: "실행 기록", icon: ScrollText, state: "준비 중", note: "에이전트 실행 기록 테이블이 없습니다. 만들려면 DB 스키마 승인이 필요합니다." },
  { title: "오류 모니터링", icon: TriangleAlert, state: "준비 중", note: "에이전트 오류를 모으는 경로가 없습니다." },
  { title: "도구 · 서비스 연결", icon: Plug, state: "승인 필요", note: "외부 API·서비스 연결 활성화는 오너 승인 후에만 진행합니다. 지금 활성화된 연결은 없습니다." },
  { title: "에이전트 실행 권한", icon: ClipboardCheck, state: "승인 필요", note: "에이전트가 실제 작업을 실행하게 하려면 실행 권한 설계와 오너 승인이 필요합니다." },
];

/** 에이전트 보안 원칙과 지금 코드의 상태 (사실만 적는다) */
const SECURITY_FACTS: { rule: string; now: string }[] = [
  { rule: "서버가 확인한 신원", now: "에이전트 권한은 서버의 역할 배정(principal_type = agent)으로만 판정합니다." },
  { rule: "범위가 정해진 자원만", now: "에이전트 배정은 층·사무실 범위로 제한됩니다. 층 출입은 서버가 요청마다 다시 확인합니다." },
  { rule: "오너 PC 접근 없음", now: "로컬 파일 탐색·임의 경로 읽기·원격 명령 실행 API는 만들지 않았습니다." },
];

function formatTime(value: string): string {
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * 4층 Secure AI Agent Studio 패널 (오너 전용). 코드에 등록된 에이전트 목록과 서버 감사 로그만 실제 데이터로 보여 주고,
 * 데이터가 없는 영역은 "준비 중 / 승인 필요"로 표시한다. 실행·연결을 켜는 버튼은 두지 않는다.
 */
export function AgentStudioPanel({ isOwner }: { isOwner: boolean }) {
  const orchestrator = AGENTS.find((agent) => agent.kind === "orchestrator");
  // 3D 캐릭터와 같은 목록(studioRoster)에서 구역·캐릭터 여부를 읽는다
  const placement = new Map(studioRoster().map((item) => [item.agent.code, item]));
  return (
    <section aria-label="AI Agent Studio" className="space-y-4 rounded-2xl border border-border bg-background/60 p-4">
      <div>
        <h3 className="text-lg font-black">Secure AI Agent Studio</h3>
        <p className="text-sm text-muted-foreground break-keep">등록된 에이전트와 감사 기록은 실제 데이터입니다. 아직 연결되지 않은 영역은 상태를 지어내지 않고 준비 중으로 둡니다.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="에이전트 레지스트리" className="space-y-2">
          <h4 className="flex items-center justify-between font-black">
            에이전트 레지스트리 <span className="text-xs font-semibold text-muted-foreground">{AGENTS.length}개 등록 · 출처: 코드 목록</span>
          </h4>
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border text-sm">
            {AGENTS.map((agent) => (
              <li key={agent.code}>
                <Link href={agent.route} className="flex items-center gap-2 px-3 py-2 hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: agent.color }} />
                  <span className="font-bold">{agentLabel(agent)}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {agent.role} · {agent.department}
                  </span>
                  <StudioPlace zone={placement.get(agent.code)?.zone} character={Boolean(placement.get(agent.code)?.at)} />
                  <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">상태 미연결</span>
                </Link>
              </li>
            ))}
          </ul>
          {/* 관리자 화면 입구: 에이전트가 아니라 레지스트리 수에 넣지 않는다. 열 때 /admin이 서버(/hq/me)로 오너를 다시 확인한다 */}
          <Link
            href={STUDIO_ADMIN.route}
            className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: STUDIO_ADMIN.color }} />
            <span className="font-bold">관리자 화면</span>
            <span className="truncate text-xs text-muted-foreground">에이전트 아님 · 관리자 화면 입구</span>
            <StudioPlace zone="security" character />
            <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">오너 전용</span>
          </Link>
          {orchestrator && (
            <Link href={orchestrator.route} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              오케스트레이션 허브 열기 ({orchestrator.nickname ?? orchestrator.role})
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          )}
        </section>

        <section aria-label="준비 중인 영역" className="space-y-2">
          <h4 className="font-black">모니터링 · 승인 센터</h4>
          <ul className="space-y-1.5 text-sm">
            {PENDING_AREAS.map(({ title, icon: Icon, state, note }) => (
              <li key={title} className="flex items-start gap-2 rounded-xl border border-border px-3 py-2">
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="font-bold">{title}</span>{" "}
                  <span className={state === "승인 필요" ? "text-xs font-bold text-destructive" : "text-xs font-bold text-muted-foreground"}>{state}</span>
                  <span className="block text-xs text-muted-foreground break-keep">{note}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-label="에이전트 보안" className="space-y-1.5">
        <h4 className="flex items-center gap-2 font-black">
          <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
          에이전트 보안
        </h4>
        <ul className="grid gap-1.5 text-sm sm:grid-cols-3">
          {SECURITY_FACTS.map(({ rule, now }) => (
            <li key={rule} className="rounded-xl border border-border px-3 py-2">
              <span className="font-bold">{rule}</span>
              <span className="block text-xs text-muted-foreground break-keep">{now}</span>
            </li>
          ))}
        </ul>
      </section>

      {isOwner ? <StudioAuditLogs /> : <HqMessage>감사 로그는 오너만 볼 수 있습니다.</HqMessage>}
    </section>
  );
}

/** 목록의 4층 자리 표시: 구역 이름, 캐릭터가 없으면 그 사실 (서버실 kind "infra"는 캐릭터 없이 금고의 서버 랙을 누른다) */
function StudioPlace({ zone, character }: { zone: StudioZone | undefined; character: boolean }) {
  if (!zone) return <span className="ml-auto" />;
  return (
    <span className="ml-auto shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold">
      {STUDIO_ZONE_LABELS[zone]}
      {character ? "" : " · 캐릭터 없음 (서버 랙 선택)"}
    </span>
  );
}

function StudioAuditLogs() {
  const logs = useHqData<{ items: HqAuditLog[] }>("/audit-logs?limit=10");
  return (
    <section aria-label="최근 감사 로그" className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="font-black">최근 감사 로그</h4>
        <Button type="button" variant="ghost" size="sm" onClick={logs.reload}>
          새로고침
        </Button>
      </div>
      {logs.unauthorized ? (
        <HqMessage tone="error">로그인이 만료되었습니다. 다시 로그인해 주세요.</HqMessage>
      ) : logs.error ? (
        <HqMessage tone="error">{logs.error}</HqMessage>
      ) : !logs.data ? (
        <p className="text-sm text-muted-foreground">불러오는 중입니다…</p>
      ) : logs.data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">기록이 없습니다.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border text-sm">
          {logs.data.items.map((log) => (
            <li key={log.audit_id} className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2">
              <span className="text-xs text-muted-foreground">{formatTime(log.occurred_at)}</span>
              <span className="font-mono text-xs font-bold">{log.action}</span>
              <span className={log.result === "allowed" ? "text-xs" : "text-xs font-bold text-destructive"}>{log.result}</span>
              <span className="text-xs text-muted-foreground">{log.actor_type}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
