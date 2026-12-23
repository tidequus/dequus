"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHqData } from "@/components/hq/use-hq-data";
import { endHqSession, type HqMe } from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";

/** 어느 화면에서 누르든 같은 로그아웃: 세션 쿠키 삭제 → 메모리 로그인 정보 정리 → 로그인 화면 */
export function useSignOut() {
  const router = useRouter();
  const setUserEmail = useAppStore((state) => state.setUserEmail);
  const setAccessToken = useAppStore((state) => state.setAccessToken);
  return async () => {
    await endHqSession().catch(() => undefined);
    setUserEmail("");
    setAccessToken("");
    router.replace("/login");
  };
}

type SessionGateProps = {
  /** signed_in: 로그인만 확인 (세부 권한은 각 API가 판정), admin: 서버가 관리자 화면 권한(오너)을 준 경우만 */
  require: "signed_in" | "admin";
  /** 로그인 후 돌아올 주소 */
  next: string;
  /** 서버 컴포넌트 페이지는 요소를, 클라이언트 페이지는 내 정보를 받는 함수를 넘긴다 */
  children: React.ReactNode | ((me: HqMe) => React.ReactNode);
};

/**
 * 관리자 화면 입구. 공통 세션 쿠키로 서버(/hq/me)에 로그인 상태와 권한을 묻는다.
 * 로그인하지 않았거나 세션이 만료되면 로그인 화면으로 보낸다. 화면을 숨기는 것은 편의일 뿐이며,
 * 실제 데이터 API는 모두 서버가 다시 권한을 확인한다.
 */
export function SessionGate({ require, next, children }: SessionGateProps) {
  const router = useRouter();
  const me = useHqData<HqMe>("/me");

  useEffect(() => {
    if (me.unauthorized) router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [me.unauthorized, next, router]);

  if (me.unauthorized) return <GateMessage>로그인 화면으로 이동합니다…</GateMessage>;
  if (me.error) return <GateMessage tone="error">{me.error}</GateMessage>;
  if (!me.data) return <GateMessage>로그인 상태를 확인하는 중입니다…</GateMessage>;
  if (require === "admin" && !me.data.can_access_admin) {
    return (
      <section className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-border bg-card/80 px-6 py-14 text-center">
        <ShieldAlert aria-hidden="true" className="size-8 text-muted-foreground" />
        <h2 className="text-xl font-black">관리자 권한이 없습니다</h2>
        <p className="text-sm text-muted-foreground break-keep">이 화면은 오너만 쓸 수 있습니다. 관리자와 부서 책임자는 가상 본사 4층 관리 화면을 이용해 주세요.</p>
        <Button asChild variant="outline">
          <Link href="/hq">가상 본사로</Link>
        </Button>
      </section>
    );
  }
  return <>{typeof children === "function" ? children(me.data) : children}</>;
}

function GateMessage({ tone = "muted", children }: { tone?: "muted" | "error"; children: React.ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={tone === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
      {children}
    </p>
  );
}
