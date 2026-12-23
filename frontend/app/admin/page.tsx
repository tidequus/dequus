"use client";

import { useRouter } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { SessionGate, useSignOut } from "@/components/session-gate";
import { useAppStore } from "@/store/app-store";

export default function AdminPage() {
  const router = useRouter();
  const userEmail = useAppStore((state) => state.userEmail);
  const signOut = useSignOut();

  // 공통 로그인 세션으로 서버에 관리자 권한(오너·관리자 배정)을 확인한 뒤에만 대시보드를 보여 준다.
  return (
    <SessionGate require="admin" next="/admin" signOutBar={false}>
      {(me) => (
        <AdminDashboard
          userEmail={userEmail || me.display_name || ""}
          onOpenChat={() => router.push("/chat")}
          onGoMain={() => router.push("/")}
          onLogout={() => void signOut()}
        />
      )}
    </SessionGate>
  );
}
