import Link from "next/link";
import { ArrowLeft, Building2, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

type AdminDashboardProps = {
  userEmail: string;
  onOpenChat: () => void;
  onGoMain: () => void;
};

export function AdminDashboard({
  userEmail,
  onOpenChat,
  onGoMain,
}: AdminDashboardProps) {
  return (
    <div className="w-full flex-1 px-6 py-8 md:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* 바로가기 버튼은 제목 바로 오른쪽, 4층으로 돌아가는 버튼은 오른쪽 위에 둔다 */}
        <header className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">관리자 화면</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onGoMain}>
                메인으로
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onOpenChat}>
                <MessageSquare />
                챗봇 열기
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/hq">
                  <Building2 />
                  본사 관리
                </Link>
              </Button>
            </div>
            <Button asChild variant="outline" size="sm" className="ml-auto">
              {/* 4층 출입은 서버가 다시 확인한다 */}
              <Link href="/hq/4">
                <ArrowLeft aria-hidden="true" />
                4층 AI Agent Studio로
              </Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            로그인 계정: {userEmail || "인증된 사용자"}
          </p>
        </header>
      </div>
    </div>
  );
}
