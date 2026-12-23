import type { Metadata } from "next";
import { HqEntrance } from "@/components/hq/hq-entrance";
import { HqOwnerAdminLink } from "@/components/hq/hq-owner-admin-link";

export const metadata: Metadata = { title: "TIDEQUUS 본사" };

// 본사 첫 화면(공개): 입구 그림과 "지금 시작하기". 로그인 상태와 층 잠금은 /hq/map에서 백엔드 응답으로 그린다.
export default function HqPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-linear-to-b from-[#e8f1ff] via-[#f3effe] to-[#fff6ea] px-4 py-6 sm:px-6 md:px-10 dark:from-background dark:via-background dark:to-background">
      <div className="mx-auto max-w-7xl space-y-4">
        <HqOwnerAdminLink />
        <HqEntrance />
      </div>
    </div>
  );
}
