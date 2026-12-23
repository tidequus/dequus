import type { Metadata } from "next";
import { HqExterior } from "@/components/hq/hq-exterior";

export const metadata: Metadata = { title: "가상 본사 · TIDEQUUS" };

// 가상 본사 외관(공개). 로그인 상태와 층 잠금은 백엔드 /hq API 응답으로 그린다.
export default function HqPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-linear-to-b from-[#e8f1ff] via-[#f3effe] to-[#fff6ea] px-4 py-6 sm:px-6 md:px-10 dark:from-background dark:via-background dark:to-background">
      <div className="mx-auto max-w-7xl">
        <HqExterior />
      </div>
    </div>
  );
}
