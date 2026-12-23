"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/app-store";
import { rememberLoginNext, startHqSession, takeLoginNext } from "@/lib/hq-api";

export default function LoginPage() {
  const router = useRouter();
  const setUserEmail = useAppStore((state) => state.setUserEmail);
  const setAccessToken = useAppStore((state) => state.setAccessToken);

  // /login?next=/hq/1 처럼 가상 본사에서 왔으면 로그인(Google 포함) 뒤 그곳으로 돌아간다.
  useEffect(() => {
    rememberLoginNext(new URLSearchParams(window.location.search).get("next"));
  }, []);

  return (
    <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm space-y-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          <Link href="/">← 메인으로</Link>
        </Button>
        <LoginForm
          onLogin={async (user, accessToken) => {
            setUserEmail(user.email ?? "");
            setAccessToken(accessToken);
            await startHqSession(accessToken).catch(() => undefined);
            router.push(takeLoginNext() ?? "/admin");
          }}
        />
      </div>
    </div>
  );
}
