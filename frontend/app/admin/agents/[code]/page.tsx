import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Construction } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SessionGate } from "@/components/session-gate";
import { AGENTS, agentLabel, findAgent } from "@/components/admin-office/agents";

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

export default async function AgentPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const agent = findAgent(code);
  if (!agent) notFound();

  const label = agentLabel(agent);
  const existingPage = EXISTING_PAGES[agent.code];

  return (
    <SessionGate require="admin" next={`/admin/agents/${agent.code}`}>
      <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
        <div className="mx-auto max-w-2xl space-y-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin">
              <ArrowLeft aria-hidden="true" />
              사무실로 돌아가기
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
        </div>
      </div>
    </SessionGate>
  );
}
