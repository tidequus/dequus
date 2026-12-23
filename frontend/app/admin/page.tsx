"use client";

import { useRouter } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { useAdminMe, useSignOut } from "@/components/session-gate";
import { useAppStore } from "@/store/app-store";

export default function AdminPage() {
  const router = useRouter();
  const userEmail = useAppStore((state) => state.userEmail);
  const signOut = useSignOut();
  const me = useAdminMe();

  // 오너 확인은 app/admin/layout.tsx가 끝낸 뒤에만 이 화면을 그린다.
  return (
    <AdminDashboard
      userEmail={userEmail || me?.display_name || ""}
      onOpenChat={() => router.push("/chat")}
      onGoMain={() => router.push("/")}
      onLogout={() => void signOut()}
    />
  );
}
