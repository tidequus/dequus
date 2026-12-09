"use client";

import { useRouter } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { useApp } from "../app-shell";

export default function AdminPage() {
  const router = useRouter();
  const { userEmail, setUserEmail } = useApp();

  return (
    <AdminDashboard
      userEmail={userEmail}
      onOpenChat={() => router.push("/chat")}
      onGoMain={() => router.push("/")}
      onLogout={() => {
        setUserEmail("");
        router.push("/");
      }}
    />
  );
}
