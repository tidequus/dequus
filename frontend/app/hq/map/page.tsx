import type { Metadata } from "next";
import { HqMap } from "@/components/hq/hq-map";

export const metadata: Metadata = { title: "본사 건물 · TIDEQUUS" };

// 본사 건물 단면도. 층 잠금·내 정보는 클라이언트에서 백엔드 /hq API 응답으로 그린다.
export default function HqMapPage() {
  return (
    <div className="flex-1 w-full px-4 py-6 sm:px-6 md:px-10">
      <div className="mx-auto max-w-7xl">
        <HqMap />
      </div>
    </div>
  );
}
