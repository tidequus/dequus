"use client";

import { useRouter } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { useAppStore } from "@/store/app-store";

export default function AdminPage() {
  const router = useRouter();
  const userEmail = useAppStore((state) => state.userEmail);
  const setUserEmail = useAppStore((state) => state.setUserEmail);
  const setAccessToken = useAppStore((state) => state.setAccessToken);

  return (
    <AdminDashboard
      userEmail={userEmail}
      onOpenChat={() => router.push("/chat")}
      onGoMain={() => router.push("/")}
      onLogout={() => {
        setUserEmail("");
        setAccessToken("");
        router.push("/");
      }}
    />
  );
}
