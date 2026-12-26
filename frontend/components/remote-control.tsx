"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Mail } from "lucide-react";
import { MailDialog } from "@/components/mail-dialog";
import { RemoteToolMenus } from "@/components/remote-tool-menus";

// 메뉴가 열린 탭(그리고 지금 화면인 홈 탭)은 data-state="open"으로 진하게 표시한다.
// 선택 색(secondary 바탕, primary 글자)과 키보드 초점 고리(ring-3 ring/50)는 상단 바의 버튼·런처와 같게 맞춘다.
const REMOTE_TAB_CLASS =
  "group flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:font-bold data-[state=open]:text-primary";
const REMOTE_PILL_CLASS =
  "flex h-8 w-14 items-center justify-center rounded-2xl transition-colors group-hover:bg-muted group-data-[state=open]:bg-secondary";
// 갈기처럼 물결치는 리모컨 윗선
const MANE_PATH = "M0 8C30 2 50 12 80 7S130 2 160 8S210 13 240 7S290 2 320 8S360 11 380 6";

export function RemoteControl() {
  const [mailOpen, setMailOpen] = useState(false);
  // 일반 페이지: 홈 · 개발 도구 · SNS · 문의 / 관리자 페이지(/admin…): AI 도구 · 개발 도구 · SNS · 문의
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isHome = pathname === "/";

  return (
    <>
      {/* 홈에서는 광장 위에 떠 있도록 자리를 차지하지 않고(fixed), 바탕을 반투명 유리로 그려 광장이 비쳐 보이게 한다. */}
      <footer aria-label="리모컨" className={`${isHome ? "fixed inset-x-0" : "sticky"} bottom-0 z-30 w-full`}>
        <svg
          aria-hidden="true"
          viewBox="0 0 380 14"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -top-[13px] h-3.5 w-full"
        >
          <path d={`${MANE_PATH}V14H0Z`} className={isHome ? "fill-card/80 dark:fill-[#151b45]/80" : "fill-card"} />
          <path d={MANE_PATH} fill="none" strokeWidth="1.5" className="stroke-ring" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className={`${isHome ? "bg-card/80 backdrop-blur-md dark:bg-[#151b45]/80" : "bg-card"} px-4 pt-0.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]`}>
          <nav aria-label="리모컨 메뉴" className="mx-auto grid max-w-md grid-cols-4">
            {!isAdmin && (
              <Link
                href="/"
                aria-current={isHome ? "page" : undefined}
                data-state={isHome ? "open" : "closed"}
                className={REMOTE_TAB_CLASS}
              >
                <span className={REMOTE_PILL_CLASS}>
                  <House aria-hidden="true" className="size-5" />
                </span>
                <span>홈</span>
              </Link>
            )}
            <RemoteToolMenus
              tabClass={REMOTE_TAB_CLASS}
              pillClass={REMOTE_PILL_CLASS}
              menus={isAdmin ? ["ai", "dev", "sns"] : ["dev", "sns"]}
            />
            <button
              type="button"
              data-state={mailOpen ? "open" : "closed"}
              onClick={() => setMailOpen(true)}
              className={REMOTE_TAB_CLASS}
            >
              <span className={REMOTE_PILL_CLASS}>
                <Mail aria-hidden="true" className="size-5" />
              </span>
              <span>문의</span>
            </button>
          </nav>
        </div>
      </footer>

      <MailDialog open={mailOpen} onOpenChange={setMailOpen} />
    </>
  );
}
