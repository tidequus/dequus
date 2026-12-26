import type { Metadata } from "next";
import { HqEntrance } from "@/components/hq/hq-entrance";
import { HqOwnerAdminLink } from "@/components/hq/hq-owner-admin-link";

export const metadata: Metadata = { title: "TIDEQUUS 본사" };

// 본사 첫 화면(공개): 입구 그림과 "지금 시작하기". 로그인 상태와 층 잠금은 /hq/map에서 백엔드 응답으로 그린다.
export default function HqPage() {
  return (
    // 상단 바와 리모컨 사이를 정확히 채우고(스크롤 시 아래 빈칸 없음) 입구 그림을 가운데에 둔다. 휴대폰은 좌우 여백을 줄여 그림을 넓게 보여 준다.
    <div className="flex w-full flex-1 flex-col justify-center px-2 py-4 sm:px-6 sm:py-6 md:px-10">
      <div className="mx-auto w-full max-w-7xl space-y-4">
        <HqOwnerAdminLink />
        <HqEntrance />
      </div>
    </div>
  );
}
