"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/app-store";

export default function LoginPage() {
  const router = useRouter();
  const setUserEmail = useAppStore((state) => state.setUserEmail);
  const setAccessToken = useAppStore((state) => state.setAccessToken);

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
          onLogin={(user, accessToken) => {
            setUserEmail(user.email ?? "");
            setAccessToken(accessToken);
            router.push("/admin");
          }}
        />
      </div>
    </div>
  );
}
