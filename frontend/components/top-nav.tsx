"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, KeyRound, ShieldCheck, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DragonIcon, HorseIcon } from "@/components/home/brand-icons";
import { HomeLogo } from "@/components/home/home-logo";
import { cn } from "@/lib/utils";
import { hqGet, startGoogleLogin, type HqMe } from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";

// 홈 시안처럼 둥근 흰 버튼에 은은한 그림자 (다크 모드는 반투명 흰색).
const ICON_BUTTON_CLASS =
  "size-10 rounded-full border-white/80 bg-white/70 text-[#4a4970] shadow-[0_6px_16px_rgba(90,70,160,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white hover:text-[#22203f] dark:border-white/20 dark:bg-white/10 dark:text-foreground dark:shadow-[0_6px_16px_rgba(0,20,20,0.35)] dark:hover:bg-white/15";

type IconProps = { className: string };

// DEQUUS = Dragon + Equus, 용마(龍馬). 용마가 강에서 지고 나왔다는 하도(河圖)의 점 배열을
// 런처 아이콘으로 쓴다. 채운 점(양)과 빈 점(음)이 섞인 3×3 배열이다.
function HadoIcon({ className }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="4.5" r="2" />
      <circle cx="12" cy="19.5" r="2" />
      <circle cx="4.5" cy="12" r="2" />
      <circle cx="19.5" cy="12" r="2" />
      <g fill="currentColor" stroke="none">
        <circle cx="5.5" cy="5.5" r="1.3" />
        <circle cx="18.5" cy="5.5" r="1.3" />
        <circle cx="5.5" cy="18.5" r="1.3" />
        <circle cx="18.5" cy="18.5" r="1.3" />
      </g>
    </svg>
  );
}

// 밤은 용의 시간: 몸을 둥글게 만 용이 초승달이 된다. 등에는 가시, 끝에는 눈.
function DragonMoonIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M15.5 3.2A9 9 0 1 0 20.8 15.6A7 7 0 0 1 15.5 3.2Z" />
      <path
        d="M5.4 6.3L2.6 5.4L4.2 8.1M3.6 10.6L1.4 11.6L3.6 12.8M4.1 15.2L2.4 17.4L4.9 17.2"
        fill="currentColor"
      />
      <circle cx="16.4" cy="17.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

// 낮은 말의 시간(午, 한낮): 햇살이 말갈기처럼 한 방향으로 휘날린다.
function ManeSunIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5C14 4 14.2 5.6 13.4 7.2M19.6 6.2C19.3 8.6 18 9.6 16.3 9.8M20.8 15C18.8 16.2 17.2 16 15.9 14.8M14.9 21.1C13.6 19 13.8 17.4 15 16.2M7.1 20.6C7.1 18.3 8.2 17 9.9 16.6M3 13.6C5 12.6 6.6 12.9 7.7 14.2M4.6 5.5C6.9 5.6 8 6.9 8.3 8.6" />
    </svg>
  );
}

// 파비콘(TIDEQUUS 심볼)의 용·말 머리로 만든 런처 아이콘 틀. 오른쪽 아래 작은 배지로 기능을 알린다.
const LAUNCHER_TILE_CLASS = "relative flex size-11 items-end justify-center rounded-xl";
const LAUNCHER_BADGE_CLASS =
  "absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-popover bg-primary text-primary-foreground";

export function TopNav() {
  const isLoggedIn = useAppStore((state) => Boolean(state.userEmail));
  // 가상 본사 로그인 상태(httpOnly 세션 쿠키). 런처를 열 때 서버에 한 번 물어본다.
  const [hqSignedIn, setHqSignedIn] = useState<boolean | null>(null);
  const checkHqSession = (open: boolean) => {
    if (!open || hqSignedIn !== null) return;
    hqGet<HqMe>("/me")
      .then(() => setHqSignedIn(true))
      .catch(() => setHqSignedIn(false));
  };
  const canEnterHq = isLoggedIn || hqSignedIn === true;
  const isDark = useAppStore((state) => state.theme !== "light");
  const toggleTheme = useAppStore((state) => state.toggleTheme);
  // 홈 화면은 시안처럼 상단 바와 본문 배경이 이어지게 구분선과 바탕을 그리지 않는다.
  const isHome = usePathname() === "/";

  return (
    <header
      className={cn(
        "sticky top-0 z-30 w-full px-4 py-4 sm:px-6 md:px-10",
        isHome ? "bg-[#f3effe] dark:bg-background" : "bg-background/95 backdrop-blur-sm",
      )}
    >
      {/* 상단 바와 본문을 나누는 얇은 선. 양 끝은 흐려진다. */}
      {!isHome && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-ring/50 to-transparent"
        />
      )}
      <nav
        aria-label="상단 네비게이션"
        className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center"
      >
        <HomeLogo />

        <div className="flex items-center justify-end gap-2">
          <DropdownMenu onOpenChange={checkHqSession}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="런처"
                title="런처"
                className={ICON_BUTTON_CLASS}
              >
                <HadoIcon className="size-[18px]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-56 rounded-2xl p-2">
              <DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                런처
              </DropdownMenuLabel>
              <div className="grid grid-cols-2 gap-1">
                <DropdownMenuItem asChild className="flex-col gap-2 rounded-xl py-3 text-xs font-medium">
                  <Link href={canEnterHq ? "/admin" : "/login?next=/hq"}>
                    <span className={`${LAUNCHER_TILE_CLASS} bg-[#e4ebff] dark:bg-[#24407a]`}>
                      <span className="flex size-full items-end justify-center overflow-hidden rounded-xl">
                        <DragonIcon className="size-[94%]" />
                      </span>
                      <span className={LAUNCHER_BADGE_CLASS}>
                        {canEnterHq ? <ShieldCheck aria-hidden="true" className="size-3 stroke-primary-foreground" /> : <KeyRound aria-hidden="true" className="size-3 stroke-primary-foreground" />}
                      </span>
                    </span>
                    <span>{canEnterHq ? "관리자 화면" : "로그인"}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="flex-col gap-2 rounded-xl py-3 text-xs font-medium">
                  <Link href="/features">
                    <span className={`${LAUNCHER_TILE_CLASS} bg-slate-100 dark:bg-[#3a4458]`}>
                      <span className="flex size-full items-end justify-center overflow-hidden rounded-xl">
                        <HorseIcon className="size-[92%]" variant="navy" />
                      </span>
                      <span className={LAUNCHER_BADGE_CLASS}>
                        <Wrench aria-hidden="true" className="size-3 stroke-primary-foreground" />
                      </span>
                    </span>
                    <span>피처작업</span>
                  </Link>
                </DropdownMenuItem>
                {/* 로그인했으면 바로 본사 첫 화면으로, 아니면 기존 Google 로그인 후 본사 첫 화면으로 돌아온다 */}
                {canEnterHq || hqSignedIn === null ? (
                  <DropdownMenuItem asChild className="flex-col gap-2 rounded-xl py-3 text-xs font-medium">
                    <Link href="/hq">
                      <span className={`relative flex size-11 items-center justify-center rounded-xl bg-[#fff1df] text-[#b57a1f] dark:bg-[#4a3d26] dark:text-[#f3c969]`}>
                        <Building2 aria-hidden="true" className="size-6" />
                      </span>
                      <span>가상 본사</span>
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    className="flex-col gap-2 rounded-xl py-3 text-xs font-medium"
                    onSelect={() => startGoogleLogin("/hq")}
                  >
                    <span className={`relative flex size-11 items-center justify-center rounded-xl bg-[#fff1df] text-[#b57a1f] dark:bg-[#4a3d26] dark:text-[#f3c969]`}>
                      <Building2 aria-hidden="true" className="size-6" />
                      <span className={LAUNCHER_BADGE_CLASS}>
                        <KeyRound aria-hidden="true" className="size-3 stroke-primary-foreground" />
                      </span>
                    </span>
                    <span>가상 본사 로그인</span>
                  </DropdownMenuItem>
                )}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
            title={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
            className={ICON_BUTTON_CLASS}
          >
            {isDark ? (
              <ManeSunIcon className="size-[18px]" />
            ) : (
              <DragonMoonIcon className="size-[18px]" />
            )}
          </Button>
        </div>
      </nav>
    </header>
  );
}
