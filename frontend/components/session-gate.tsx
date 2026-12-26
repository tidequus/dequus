"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, RotateCw } from "lucide-react";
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

/** 어디서나 같은 로그아웃 버튼: 기존 useSignOut을 그대로 쓴다 (세션 쿠키 삭제 → 로그인 화면) */
export function SignOutButton({ className }: { className?: string }) {
  const signOut = useSignOut();
  const [signingOut, setSigningOut] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={signingOut}
      onClick={() => {
        setSigningOut(true);
        void signOut();
      }}
    >
      <LogOut aria-hidden="true" />
      {signingOut ? "로그아웃 중…" : "로그아웃"}
    </Button>
  );
}

/** /admin 레이아웃에서 확인한 내 정보. 하위 화면이 /hq/me를 다시 부르지 않고 쓴다. */
const AdminMeContext = createContext<HqMe | null>(null);

export function useAdminMe(): HqMe | null {
  return useContext(AdminMeContext);
}

/** 오너 여부: 서버(/hq/me)가 준 역할 목록에 owner가 있는가 */
function isOwner(me: HqMe): boolean {
  return me.roles.some((role) => role.role_key === "owner");
}

/**
 * /admin과 모든 하위 화면의 입구 (app/admin/layout.tsx), 그리고 오너 전용 피처작업(app/features/page.tsx)의 입구. 공통 세션 쿠키로 서버(/hq/me)에 묻는다.
 * 확인 전에는 "확인 중"만, 로그인하지 않았으면 /login, 오너가 아니면 /hq로 보낸다. 요청이 실패하면 열지 않고 다시 시도를 보여 준다.
 * 화면을 숨기는 것은 편의일 뿐이며, 실제 데이터 API는 서버가 다시 권한을 확인한다.
 */
export function AdminOwnerGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useHqData<HqMe>("/me");
  const owner = me.data ? isOwner(me.data) : false;

  useEffect(() => {
    if (me.unauthorized) router.replace("/login");
    else if (me.data && !owner) router.replace("/hq");
  }, [me.unauthorized, me.data, owner, router]);

  const status = (() => {
    if (me.unauthorized) return <GateMessage>로그인 화면으로 이동합니다…</GateMessage>;
    if (me.error) {
      return (
        <div className="flex flex-col items-start gap-3">
          <GateMessage tone="error">{me.error}</GateMessage>
          <Button type="button" variant="outline" size="sm" onClick={me.reload}>
            <RotateCw aria-hidden="true" />
            다시 시도
          </Button>
        </div>
      );
    }
    if (!me.data) return <GateMessage>권한을 확인하는 중입니다…</GateMessage>;
    if (!owner) return <GateMessage>오너 전용 화면입니다. 본사로 이동합니다…</GateMessage>;
    return null;
  })();
  if (status || !me.data) return <div className="mx-auto max-w-6xl px-6 py-8 md:px-10">{status}</div>;

  return (
    <AdminMeContext.Provider value={me.data}>
      {/* /admin 대시보드는 화면 안에 로그아웃 버튼이 있어 위쪽 줄을 빼고, 하위 화면에는 로그아웃 줄을 둔다 */}
      {pathname !== "/admin" && (
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2 px-6 pt-6 md:px-10">
          <span className="truncate text-sm text-muted-foreground">{me.data.display_name ?? "로그인됨"}</span>
          <SignOutButton />
        </div>
      )}
      {children}
    </AdminMeContext.Provider>
  );
}

function GateMessage({ tone = "muted", children }: { tone?: "muted" | "error"; children: React.ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={tone === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
      {children}
    </p>
  );
}
