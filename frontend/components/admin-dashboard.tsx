import Link from "next/link";
import { Building2, LogOut, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AdminOffice } from "@/components/admin-office/admin-office";

type AdminDashboardProps = {
  userEmail: string;
  onOpenChat: () => void;
  onGoMain: () => void;
  onLogout: () => void;
};

export function AdminDashboard({
  userEmail,
  onOpenChat,
  onGoMain,
  onLogout,
}: AdminDashboardProps) {
  return (
    <div className="min-h-svh w-full bg-background px-6 py-8 md:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">관리자 화면</h1>
            <p className="text-sm text-muted-foreground">
              로그인 계정: {userEmail || "인증된 사용자"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={onGoMain}>
              메인으로
            </Button>
            <Button type="button" variant="outline" onClick={onOpenChat}>
              <MessageSquare />
              챗봇 열기
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/hq">
                <Building2 />
                가상 본사 관리
              </Link>
            </Button>
            <Button type="button" variant="destructive" onClick={onLogout}>
              <LogOut />
              로그아웃
            </Button>
          </div>
        </header>

        <Separator />

        <AdminOffice />
      </div>
    </div>
  );
}
