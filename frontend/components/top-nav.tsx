"use client";

import Link from "next/link";
import { KeyRound, LayoutGrid, Moon, ShieldCheck, Sun, Wrench } from "lucide-react";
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
import { useAppStore } from "@/store/app-store";

const ICON_BUTTON_CLASS =
  "size-9 rounded-xl border-border/80 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground";

// 파비콘(데쿠스 심볼)의 용·말 머리로 만든 런처 아이콘 틀. 오른쪽 아래 작은 배지로 기능을 알린다.
const LAUNCHER_TILE_CLASS = "relative flex size-11 items-end justify-center rounded-xl";
const LAUNCHER_BADGE_CLASS =
  "absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-popover bg-primary text-primary-foreground";

export function TopNav() {
  const isLoggedIn = useAppStore((state) => Boolean(state.userEmail));
  const isDark = useAppStore((state) => state.theme !== "light");
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  return (
    <header className="sticky top-0 z-30 w-full bg-background/95 px-6 py-4 backdrop-blur-sm md:px-10">
      {/* 상단 바와 본문을 나누는 얇은 선. 양 끝은 흐려진다. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-ring/50 to-transparent"
      />
      <nav
        aria-label="상단 네비게이션"
        className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center"
      >
        <HomeLogo />

        <div className="flex items-center justify-end gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="런처"
                title="런처"
                className={ICON_BUTTON_CLASS}
              >
                <LayoutGrid aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-56 rounded-2xl p-2">
              <DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                런처
              </DropdownMenuLabel>
              <div className="grid grid-cols-2 gap-1">
                <DropdownMenuItem asChild className="flex-col gap-2 rounded-xl py-3 text-xs font-medium">
                  <Link href={isLoggedIn ? "/admin" : "/login"}>
                    <span className={`${LAUNCHER_TILE_CLASS} bg-[#e4ebff] dark:bg-[#24407a]`}>
                      <span className="flex size-full items-end justify-center overflow-hidden rounded-xl">
                        <DragonIcon className="size-[94%]" />
                      </span>
                      <span className={LAUNCHER_BADGE_CLASS}>
                        {isLoggedIn ? <ShieldCheck aria-hidden="true" className="size-3 stroke-primary-foreground" /> : <KeyRound aria-hidden="true" className="size-3 stroke-primary-foreground" />}
                      </span>
                    </span>
                    <span>{isLoggedIn ? "관리자 화면" : "로그인"}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="flex-col gap-2 rounded-xl py-3 text-xs font-medium">
                  <Link href="/features">
                    <span className={`${LAUNCHER_TILE_CLASS} bg-violet-100 dark:bg-[#3b3560]`}>
                      <span className="flex size-full items-end justify-center overflow-hidden rounded-xl">
                        <HorseIcon className="size-[88%]" maneClassName="fill-violet-400 stroke-violet-400" />
                      </span>
                      <span className={LAUNCHER_BADGE_CLASS}>
                        <Wrench aria-hidden="true" className="size-3 stroke-primary-foreground" />
                      </span>
                    </span>
                    <span>피처작업</span>
                  </Link>
                </DropdownMenuItem>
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
              <Sun aria-hidden="true" className="size-4" />
            ) : (
              <Moon aria-hidden="true" className="size-4" />
            )}
          </Button>
        </div>
      </nav>
    </header>
  );
}
