"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { MailDialog } from "@/components/mail-dialog";
import { RemoteToolMenus } from "@/components/remote-tool-menus";

// 메뉴가 열린 탭은 data-state="open"으로 진하게 표시한다.
const REMOTE_TAB_CLASS =
  "group flex flex-col items-center gap-0.5 rounded-xl py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:text-primary";
const REMOTE_PILL_CLASS =
  "flex h-8 w-14 items-center justify-center rounded-2xl transition-colors group-hover:bg-muted group-data-[state=open]:bg-secondary";
// 갈기처럼 물결치는 리모컨 윗선
const MANE_PATH = "M0 8C30 2 50 12 80 7S130 2 160 8S210 13 240 7S290 2 320 8S360 11 380 6";

export function RemoteControl() {
  const [mailOpen, setMailOpen] = useState(false);

  return (
    <>
      <footer aria-label="리모컨" className="sticky bottom-0 z-30 w-full">
        <svg
          aria-hidden="true"
          viewBox="0 0 380 14"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -top-[13px] h-3.5 w-full"
        >
          <path d={`${MANE_PATH}V14H0Z`} className="fill-card" />
          <path d={MANE_PATH} fill="none" strokeWidth="1.5" className="stroke-ring" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="bg-card px-4 pt-0.5 pb-1.5">
          <div className="mx-auto grid max-w-md grid-cols-4">
            <RemoteToolMenus tabClass={REMOTE_TAB_CLASS} pillClass={REMOTE_PILL_CLASS} />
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
          </div>
        </div>
      </footer>

      <MailDialog open={mailOpen} onOpenChange={setMailOpen} />
    </>
  );
}
