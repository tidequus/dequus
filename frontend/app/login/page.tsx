"use client";

import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { useApp } from "../app-shell";

export default function LoginPage() {
  const router = useRouter();
  const { setUserEmail } = useApp();

  return (
    <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm space-y-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push("/")}
          className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          ← 메인으로
        </Button>
        <LoginForm
          onLogin={(user) => {
            setUserEmail(user.email ?? "");
            router.push("/admin");
          }}
        />
      </div>
    </div>
  );
}
