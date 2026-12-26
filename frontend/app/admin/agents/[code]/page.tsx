import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Construction } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AGENTS, agentLabel, findAgent } from "@/components/admin-office/agents";
import { STUDIO_ZONE_LABELS, studioRoster, type StudioZone } from "@/components/hq/agent-studio-layout";

// agents.ts에 있는 code만 미리 만든다. 그 밖의 code는 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return AGENTS.map((agent) => ({ code: agent.code }));
}

// 이미 만들어진 화면이 있는 에이전트는 그 화면으로 가는 링크를 함께 보여 준다.
const EXISTING_PAGES: Record<string, { href: string; label: string }> = {
  mail_manager: { href: "/admin/mail", label: "메일 관리 열기" },
  persona_manager: { href: "/admin/persona", label: "페르소나 관리 열기" },
};

/** 오케스트레이션 허브 명단: 4층 배치(studioRoster)와 같은 출처라 4층의 허브 연결선과 어긋나지 않는다. 총괄 자신은 뺀다 */
function HubRoster() {
  const roster = studioRoster().filter(({ agent }) => agent.kind !== "orchestrator");
  const zones = (Object.keys(STUDIO_ZONE_LABELS) as StudioZone[])
    .map((zone) => ({ zone, items: roster.filter((item) => item.zone === zone) }))
    .filter(({ items }) => items.length > 0);

  return (
    <section aria-label="허브에 연결된 에이전트" className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-extrabold tracking-tight">허브에 연결된 에이전트</h2>
      <p className="mt-1 text-sm text-muted-foreground break-keep">
        4층 AI Agent Studio의 구역별 배치입니다. 연결은 배치를 나타낼 뿐이며 실행 중이라는 뜻이 아닙니다.
      </p>
      <div className="mt-6 space-y-5">
        {zones.map(({ zone, items }) => (
          <div key={zone}>
            <h3 className="text-sm font-bold text-muted-foreground">
              {STUDIO_ZONE_LABELS[zone]} <span className="font-normal">· {items.length}명</span>
            </h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {items.map(({ agent }) => (
                <li key={agent.code}>
                  <Link
                    href={agent.route}
                    className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm transition-colors hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
                  >
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: agent.color }} />
                    <span className="font-semibold">{agentLabel(agent)}</span>
                    <span className="truncate text-muted-foreground">
                      {agent.role} · {agent.department}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function AgentPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const agent = findAgent(code);
  if (!agent) notFound();

  const label = agentLabel(agent);
  const existingPage = EXISTING_PAGES[agent.code];

  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Button asChild variant="ghost" size="sm">
          {/* 옛 독립 사무실 대신 통합된 4층 AI Agent Studio로 돌아간다 (4층 출입은 서버가 다시 확인한다) */}
          <Link href="/hq/4">
            <ArrowLeft aria-hidden="true" />
            4층 AI Agent Studio로 돌아가기
          </Link>
        </Button>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
            <span aria-hidden="true" className="size-3 rounded-full" style={{ backgroundColor: agent.color }} />
            {agent.department}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{label}</h1>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex gap-4">
              <dt className="w-20 shrink-0 text-muted-foreground">하는 일</dt>
              <dd className="font-semibold">{agent.role}</dd>
            </div>
            <div className="flex gap-4">
              <dt className="w-20 shrink-0 text-muted-foreground">부서</dt>
              <dd className="font-semibold">{agent.department}</dd>
            </div>
            <div className="flex gap-4">
              <dt className="w-20 shrink-0 text-muted-foreground">코드 이름</dt>
              <dd>
                <code className="font-mono">{agent.code}</code>
              </dd>
            </div>
          </dl>

          <p className="mt-8 flex items-center gap-2 rounded-2xl bg-secondary/70 px-4 py-3 text-sm">
            <Construction aria-hidden="true" className="size-4 shrink-0 text-primary" />
            {label} 화면은 준비 중입니다.
          </p>

          {existingPage && (
            <Button asChild className="mt-4">
              <Link href={existingPage.href}>
                {existingPage.label}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )}
        </section>

        {agent.kind === "orchestrator" && <HubRoster />}
      </div>
    </div>
  );
}
