"use client";

import { useRouter } from "next/navigation";
import { Chat } from "@/Chat";
import { Button } from "@/components/ui/button";
import { useApp } from "../app-shell";

export default function ChatPage() {
  const router = useRouter();
  const { userEmail } = useApp();

  return (
    <main style={{ display: "flex", flexDirection: "column", height: "calc(100dvh - 88px)", maxWidth: 760, marginInline: "auto", paddingInline: 12, boxSizing: "border-box", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ paddingTop: 8 }}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push(userEmail ? "/admin" : "/")}
          className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          {userEmail ? "← 관리자 화면으로" : "← 메인으로"}
        </Button>
      </div>
      <h1>드래곤케이</h1>
      <Chat />
    </main>
  );
}
