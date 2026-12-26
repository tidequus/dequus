"use client";

import Link from "next/link";
import { ArrowRight, Archive, DatabaseZap, KeyRound, Landmark, Server, ShieldAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HqAuditLog, HqMemberJobTitle } from "@/lib/hq-api";
import { HqMessage } from "./hq-common";
import { useHqData } from "./use-hq-data";

/** 서버 자료가 아직 없는 영역. 상태를 지어내지 않는다. 비밀정보는 값이 아니라 등록 여부 같은 메타데이터만 다룬다 */
const PENDING_AREAS: { title: string; icon: typeof Server; note: string }[] = [
  { title: "승인 관리", icon: Landmark, note: "승인 요청을 저장하는 테이블과 API가 없습니다. 지금은 작업 보고서의 승인 항목으로 관리합니다." },
  { title: "데이터 거버넌스", icon: DatabaseZap, note: "데이터 분류·보관 정책을 보여 줄 서버 자료가 없습니다." },
  { title: "비밀정보 관리 상태", icon: KeyRound, note: "연결하더라도 등록 여부·교체 날짜 같은 메타데이터만 보여 주며 값은 화면에 내려오지 않습니다." },
  { title: "인프라 상태", icon: Server, note: "호스팅·서버 상태를 읽는 경로가 없습니다." },
  { title: "백업 상태", icon: Archive, note: "데이터베이스 백업 설정은 확인이 필요합니다." },
];

function formatTime(value: string): string {
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * 5층 Executive & Data Security 기능 패널 (오너 전용 층). 내부 인테리어는 정하지 않고 기능 구역만 둔다.
 * 실제 데이터: 오너 전용 회원 목록(인원 수)과 감사 로그(최근 기록, 거부된 요청). 나머지는 미연결로 표시한다.
 */
export function ExecutiveSecurityPanel() {
  const members = useHqData<{ items: HqMemberJobTitle[] }>("/members");
  const logs = useHqData<{ items: HqAuditLog[] }>("/audit-logs?limit=30");
  const denied = logs.data?.items.filter((log) => log.result !== "allowed") ?? [];

  return (
    <section aria-label="Executive & Data Security" className="space-y-4 rounded-2xl border border-border bg-background/60 p-4">
      <div>
        <h3 className="text-lg font-black">Executive &amp; Data Security</h3>
        <p className="text-sm text-muted-foreground break-keep">오너만 들어오는 층입니다. 서버가 오너인지 확인한 자료만 보여 주고, 연결되지 않은 영역은 미연결로 둡니다.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <Users aria-hidden="true" className="size-3.5" />
            활동 중인 회원
          </p>
          <p className="text-2xl font-black">{members.error || members.unauthorized ? "—" : members.data ? members.data.items.length : "…"}</p>
        </div>
        <div className="rounded-xl border border-border p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <ShieldAlert aria-hidden="true" className="size-3.5" />
            최근 30건 중 거부된 요청
          </p>
          <p className="text-2xl font-black">{logs.error || logs.unauthorized ? "—" : logs.data ? denied.length : "…"}</p>
        </div>
        <Link
          href="/admin/hq"
          className="flex flex-col justify-center rounded-xl border border-dashed border-ring/60 p-3 text-sm font-bold transition-colors hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          접근 관리 (구성원 배정)
          <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
            관리 화면 열기 <ArrowRight aria-hidden="true" className="size-3.5" />
          </span>
        </Link>
      </div>

      <section aria-label="감사 · 보안 이벤트" className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-black">감사 · 보안 이벤트</h4>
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
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border text-sm">
            {logs.data.items.map((log) => (
              <li key={log.audit_id} className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2">
                <span className="text-xs text-muted-foreground">{formatTime(log.occurred_at)}</span>
                <span className="font-mono text-xs font-bold">{log.action}</span>
                <span className={log.result === "allowed" ? "text-xs" : "text-xs font-bold text-destructive"}>{log.result}</span>
                {log.floor_number !== null && <span className="text-xs text-muted-foreground">{log.floor_number}층</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {PENDING_AREAS.map(({ title, icon: Icon, note }) => (
          <li key={title} className="flex items-start gap-2 rounded-xl border border-border px-3 py-2">
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-bold">{title}</span> <span className="text-xs font-bold text-muted-foreground">미연결</span>
              <span className="block text-xs text-muted-foreground break-keep">{note}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
