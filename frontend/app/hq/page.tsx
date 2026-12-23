import type { Metadata } from "next";
import { HqBuilding } from "@/components/hq/hq-building";

export const metadata: Metadata = { title: "가상 본사 · TIDEQUUS" };

// 가상 본사 전체 단면도. 층 잠금과 내 정보는 백엔드 /hq API 응답으로 그린다.
export default function HqPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-linear-to-b from-[#e8f1ff] via-[#f3effe] to-[#fff6ea] px-4 py-8 sm:px-6 md:px-10 dark:from-background dark:via-background dark:to-background">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="space-y-1">
          <p className="text-xs font-bold tracking-widest text-muted-foreground">TIDEQUUS HQ</p>
          <h1 className="text-3xl font-black sm:text-4xl">가상 본사</h1>
          <p className="text-sm text-muted-foreground">층을 눌러 이동합니다. 잠긴 층은 권한이 있을 때만 열립니다.</p>
        </header>
        <HqBuilding />
      </div>
    </div>
  );
}
