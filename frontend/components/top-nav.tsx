"use client";

import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppStore } from "@/store/app-store";

const NAV_BUTTON_CLASS = "h-auto gap-2 px-2 py-1 text-base font-semibold tracking-tight";

const ICON_BUTTON_CLASS =
  "size-9 rounded-xl border-border/80 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground";

function ShipIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M7 7.5V3.5" />
      <path d="M9.5 7.5V4.5" />
      <path d="M4.5 13.5V7.5h7v6" />
      <path d="M11.5 10.5H15v3" />
      <path d="M2.5 13.5H15l1.5-1.3h5l-3.5 5.3H5L2.5 13.5Z" />
      <path d="M2.5 19.5Q4.1 20.8 5.7 19.5T8.9 19.5T12.1 19.5T15.3 19.5T18.5 19.5T21.5 19.5" />
    </svg>
  );
}

function UserIcon({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="9.2" r="3" fill="currentColor" />
      <path
        d="M5.6 15.9C7.2 14.2 9.4 13.7 12 13.7C14.6 13.7 16.8 14.2 18.4 15.9A7.5 7.5 0 0 1 5.6 15.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function TopNav() {
  const isLoggedIn = useAppStore((state) => Boolean(state.userEmail));
  const isDark = useAppStore((state) => state.theme !== "light");
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  return (
    <header className="sticky top-0 z-30 w-full bg-background/95 px-6 py-4 backdrop-blur-sm md:px-10">
      <nav
        aria-label="상단 네비게이션"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className={NAV_BUTTON_CLASS}>
            <Link href="/">
              <Image
                src="/logo/dequus-symbol-light.svg"
                alt=""
                width={38}
                height={32}
                className="h-8 w-auto dark:hidden"
              />
              <Image
                src="/logo/dequus-symbol-dark.svg"
                alt=""
                width={38}
                height={32}
                className="hidden h-8 w-auto dark:block"
              />
              <span>데쿠스</span>
            </Link>
          </Button>
          <Button asChild variant="ghost" className={NAV_BUTTON_CLASS}>
            <Link href="/titanic">
              <ShipIcon className="size-5" />
              <span>타이타닉</span>
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-2">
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
                <DropdownMenuItem asChild className="flex-col gap-1.5 rounded-xl py-3 text-xs font-medium">
                  <Link href={isLoggedIn ? "/admin" : "/login"}>
                    <UserIcon className="size-6" />
                    <span>{isLoggedIn ? "관리자 화면" : "로그인"}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="flex-col gap-1.5 rounded-xl py-3 text-xs font-medium">
                  <Link href="/features">
                    <ShipIcon className="size-6" />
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
