import { LogOut, MessageSquare, ShieldCheck, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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
      <div className="mx-auto max-w-5xl space-y-6">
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
            <Button type="button" variant="destructive" onClick={onLogout}>
              <LogOut />
              로그아웃
            </Button>
          </div>
        </header>

        <Separator />

        <section
          aria-label="관리자 요약"
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="size-4 text-muted-foreground" />
                로그인 계정
              </CardTitle>
              <CardDescription>현재 접속 중인 관리자 정보</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="truncate text-sm font-medium">
                {userEmail || "이메일 정보 없음"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-muted-foreground" />
                인증 상태
              </CardTitle>
              <CardDescription>백엔드 인증 세션 상태</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-medium">로그인 승인됨</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="size-4 text-muted-foreground" />
                서비스 바로가기
              </CardTitle>
              <CardDescription>드래곤케이 챗봇 화면으로 이동</CardDescription>
            </CardHeader>
            <CardContent>
              <Button type="button" size="sm" onClick={onOpenChat}>
                챗봇으로 이동
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
