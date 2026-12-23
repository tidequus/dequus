import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PERSONA_ITEMS } from "@/components/persona/persona-data";
import { PersonaVisualArt } from "@/components/persona/persona-visual";
import { SessionGate } from "@/components/session-gate";

// 관리자 사무실의 페르소나 캐릭터(파수)가 여는 화면: /persona 서비스 현황판 (서버 컴포넌트).
// 서비스 목록과 상태는 /persona와 같은 persona-data.ts를 읽으므로 두 화면이 항상 같다.

export const metadata: Metadata = {
  title: "페르소나 관리",
  description: "Persona 서비스 현황",
};

export default function PersonaAdminPage() {
  const readyCount = PERSONA_ITEMS.filter((item) => item.href).length;

  return (
    <SessionGate require="admin" next="/admin/persona">
      <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
        <div className="mx-auto max-w-5xl space-y-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin">
              <ArrowLeft aria-hidden="true" />
              사무실로 돌아가기
            </Link>
          </Button>

          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight">페르소나 관리</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                서비스 {PERSONA_ITEMS.length}개 · 운영 중 {readyCount}개 · 준비 중 {PERSONA_ITEMS.length - readyCount}개
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/persona">
                Persona 페이지 열기
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </header>

          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {PERSONA_ITEMS.map((item) => (
              <li key={item.id} className="flex items-center gap-4 p-4">
                <div className="h-12 w-18 shrink-0 overflow-hidden rounded-lg border border-border">
                  <PersonaVisualArt visual={item.visual} label={`${item.title} 그림`} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.description}</p>
                </div>
                {item.href ? (
                  <span className="shrink-0 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-semibold text-background">운영 중</span>
                ) : (
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">준비 중</span>
                )}
                <Button asChild variant="ghost" size="sm" className="shrink-0">
                  <Link href={item.href ?? "/persona"}>
                    보기
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </SessionGate>
  );
}
