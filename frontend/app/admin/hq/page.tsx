import type { Metadata } from "next";
import { HqAdmin, HqAdminBackLink } from "@/components/hq/hq-admin";
import { SessionGate } from "@/components/session-gate";

export const metadata: Metadata = { title: "가상 본사 관리 · TIDEQUUS" };

// 가상 본사 관리 화면. 데이터와 권한 판정은 모두 백엔드 /hq API가 한다.
export default function AdminHqPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="space-y-2">
          <HqAdminBackLink />
          <h1 className="text-3xl font-black">가상 본사 관리</h1>
          <p className="text-sm text-muted-foreground">
            층별 사무실·부서·팀, 구성원 배정, 캐릭터, 초대를 관리합니다. 모든 변경은 서버가 권한을 확인하고 감사 로그에 남깁니다.
          </p>
        </header>
        {/* 오너만 연다 (서버 판정). 세션이 만료되면 로그인 화면으로 보낸다. 층·사무실별 권한은 각 API가 다시 판정한다. */}
        <SessionGate require="admin" next="/admin/hq">
          <HqAdmin />
        </SessionGate>
      </div>
    </div>
  );
}
