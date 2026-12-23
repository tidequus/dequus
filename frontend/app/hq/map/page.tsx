import type { Metadata } from "next";
import { HqMap } from "@/components/hq/hq-map";

export const metadata: Metadata = { title: "본사 건물 · TIDEQUUS" };

// 본사 건물 단면도. 층 잠금·내 정보는 클라이언트에서 백엔드 /hq API 응답으로 그린다.
export default function HqMapPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-linear-to-b from-[#e8f1ff] via-[#f3effe] to-[#fff6ea] px-4 py-6 sm:px-6 md:px-10 dark:from-background dark:via-background dark:to-background">
      <div className="mx-auto max-w-7xl">
        <HqMap />
      </div>
    </div>
  );
}
