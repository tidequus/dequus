"use client";

import Link from "next/link";
import { Chat } from "@/components/chat";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/app-store";

export default function ChatPage() {
  const userEmail = useAppStore((state) => state.userEmail);

  return (
    <main className="mx-auto flex h-[calc(100dvh-145px)] md:h-[calc(100dvh-169px)] max-w-[760px] flex-col px-3">
      <div className="pt-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          <Link href={userEmail ? "/admin" : "/"}>
            {userEmail ? "← 관리자 화면으로" : "← 메인으로"}
          </Link>
        </Button>
      </div>
      <h1 className="my-4 text-2xl font-bold">드래곤케이</h1>
      <Chat />
    </main>
  );
}
