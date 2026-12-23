"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ApiError, verifyGoogleSession } from "@/lib/api";
import { startHqSession, takeLoginNext } from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";

// Supabase가 #access_token=... 또는 (취소·실패 시) error=... 를 붙여 돌려보낸다.
function readCallbackParams() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const query = new URLSearchParams(window.location.search);
  return {
    accessToken: hash.get("access_token"),
    hasError: hash.has("error") || query.has("error"),
  };
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const setUserEmail = useAppStore((state) => state.setUserEmail);
  const setAccessToken = useAppStore((state) => state.setAccessToken);
  const [error, setError] = useState<string | null>(null);
  // 개발 모드(StrictMode)에서 effect가 두 번 실행되어도 한 번만 처리한다.
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const { accessToken, hasError } = readCallbackParams();
    // 토큰이 주소창·방문 기록에 남지 않도록 즉시 지운다.
    window.history.replaceState(null, "", window.location.pathname);

    async function finishLogin() {
      if (hasError || !accessToken) {
        throw new Error(
          hasError
            ? "Google 로그인이 취소되었거나 실패했습니다."
            : "로그인 정보를 찾을 수 없습니다."
        );
      }
      const data = await verifyGoogleSession(accessToken);
      if (!data.ok || !data.user.email) {
        throw new Error("Google 로그인 확인에 실패했습니다.");
      }
      // 가상 본사 세션 쿠키. 실패해도 기존 관리자 로그인은 그대로 진행하고, /hq 화면이 다시 로그인을 안내한다.
      await startHqSession(accessToken).catch(() => undefined);
      return { email: data.user.email, accessToken };
    }

    finishLogin()
      .then(({ email, accessToken: token }) => {
        setUserEmail(email);
        setAccessToken(token);
        router.replace(takeLoginNext() ?? "/admin");
      })
      .catch((caught: unknown) => {
        if (caught instanceof ApiError) {
          setError(caught.detail ?? "Google 로그인 확인에 실패했습니다.");
        } else if (caught instanceof TypeError) {
          setError("백엔드에 연결할 수 없습니다.");
        } else {
          setError(caught instanceof Error ? caught.message : "Google 로그인 확인에 실패했습니다.");
        }
      });
  }, [router, setUserEmail, setAccessToken]);

  return (
    <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm space-y-4 text-center">
        {error ? (
          <>
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button asChild variant="outline">
              <Link href="/login">로그인 화면으로 돌아가기</Link>
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Google 로그인 확인 중…</p>
        )}
      </div>
    </div>
  );
}
