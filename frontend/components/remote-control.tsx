"use client";

import { useState } from "react";
import { AtSign, Mail } from "lucide-react";
import { MailDialog } from "@/components/mail-dialog";
import { RemoteToolMenus } from "@/components/remote-tool-menus";

const YOUTUBE_URL = "https://www.youtube.com/@tidequus";
const INSTAGRAM_URL = "https://www.instagram.com/tidequus";
const THREADS_URL = "https://www.threads.com/@tidequus_";
const X_URL = "https://x.com/tidequus";

const REMOTE_ICON_CLASS =
  "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function RemoteControl() {
  const [mailOpen, setMailOpen] = useState(false);

  return (
    <>
      <aside
        aria-label="리모컨"
        className="fixed top-4 bottom-4 left-4 z-40 flex w-14 flex-col items-center gap-2 rounded-full border border-border bg-background/95 py-4 shadow-sm backdrop-blur-sm"
      >
        <RemoteToolMenus iconClass={REMOTE_ICON_CLASS} />

        <a
          href={YOUTUBE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="YouTube"
          title="YouTube"
          className={`${REMOTE_ICON_CLASS} mt-auto`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
          >
            <rect x="2.5" y="5" width="19" height="14" rx="4" />
            <polygon points="10 9 15.5 12 10 15 10 9" />
          </svg>
        </a>

        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram"
          title="Instagram"
          className={REMOTE_ICON_CLASS}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
          >
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
          </svg>
        </a>

        <a
          href={THREADS_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Threads"
          title="Threads"
          className={REMOTE_ICON_CLASS}
        >
          <AtSign aria-hidden="true" className="size-5" />
        </a>

        <a
          href={X_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="X"
          title="X"
          className={REMOTE_ICON_CLASS}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
          >
            <path d="M4 4h4.2l11.8 16h-4.2L4 4Z" />
            <path d="M19 4 13 10.8M11 13.2 5 20" />
          </svg>
        </a>

        <button
          type="button"
          aria-label="메일 보내기"
          title="메일 보내기"
          onClick={() => setMailOpen(true)}
          className={REMOTE_ICON_CLASS}
        >
          <Mail aria-hidden="true" className="size-5" />
        </button>
      </aside>

      <MailDialog open={mailOpen} onOpenChange={setMailOpen} />
    </>
  );
}
