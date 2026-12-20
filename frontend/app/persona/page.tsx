import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { PERSONA_ITEMS, type PersonaItem } from "@/components/persona/persona-data";
import { PersonaVisualArt } from "@/components/persona/persona-visual";

// Persona: 사주팔자로 시작하는 AI 자기 탐색 카드 목록 (서버 컴포넌트).
// 상단 메뉴·하단 메뉴는 app/layout.tsx 공통 구성을 그대로 쓴다.

export const metadata: Metadata = {
  title: "Persona",
  description: "사주팔자로 시작하는 AI 자기 탐색",
};

const CARD_CLASS =
  "flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_1px_2px_rgba(28,42,107,0.05),0_8px_20px_-12px_rgba(28,42,107,0.2)]";

function CardContent({ item }: { item: PersonaItem }) {
  return (
    <>
      <div className="aspect-[3/2] border-b border-border">
        <PersonaVisualArt visual={item.visual} label={`${item.title} 그림`} />
      </div>
      <div className="flex flex-1 items-start justify-between gap-3 p-4">
        <div>
          <h2 className="font-bold text-foreground">{item.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
        </div>
        {item.href ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-semibold text-background">
            시작하기 <ArrowUpRight aria-hidden="true" className="size-3" />
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">준비 중</span>
        )}
      </div>
    </>
  );
}

export default function PersonaPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-32 sm:px-6">
      <nav aria-label="현재 위치" className="text-xs text-muted-foreground">
        <ol className="flex items-center gap-1">
          <li>
            <Link href="/" className="rounded transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
              홈
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3" />
          </li>
          <li aria-current="page" className="font-semibold text-foreground">
            Persona
          </li>
        </ol>
      </nav>

      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground">Persona</h1>
      <p className="mt-1 text-sm text-muted-foreground">사주팔자로 시작하는 AI 자기 탐색</p>

      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PERSONA_ITEMS.map((item) => (
          <li key={item.id}>
            {item.href ? (
              <Link
                href={item.href}
                className={`${CARD_CLASS} transition-[transform,box-shadow] duration-200 outline-none hover:-translate-y-1 hover:shadow-[0_2px_4px_rgba(28,42,107,0.06),0_16px_32px_-16px_rgba(28,42,107,0.32)] focus-visible:ring-3 focus-visible:ring-ring/50`}
              >
                <CardContent item={item} />
              </Link>
            ) : (
              <article className={CARD_CLASS}>
                <CardContent item={item} />
              </article>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
