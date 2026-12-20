"use client";

import { useId, useState, type ReactNode } from "react";
import { AtSign, Bot, CodeXml, Share2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type MenuId = "ai" | "dev" | "sns";

type ToolLink = {
  name: string;
  href: string;
  icon: ReactNode;
};

type ToolCategory = {
  id: MenuId;
  label: string;
  triggerIcon: ReactNode;
  items: ToolLink[];
};

function ChatGptIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
      <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07Zm-9.02 12.61a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 0 0 .4-.68v-6.74l2.02 1.17c.02.01.03.03.03.05v5.58a4.5 4.5 0 0 1-4.49 4.5Zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.65ZM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.89Zm16.6 3.85-5.84-3.38 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.4-.68Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.03-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.79.79 0 0 0-.4.68Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5Z" />
    </svg>
  );
}

function ClaudeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <g stroke="#D97757" strokeWidth="2.1" strokeLinecap="round">
        <line x1="12" y1="2.5" x2="12" y2="8" />
        <line x1="12" y1="16" x2="12" y2="21.5" />
        <line x1="2.5" y1="12" x2="8" y2="12" />
        <line x1="16" y1="12" x2="21.5" y2="12" />
        <line x1="5.3" y1="5.3" x2="9.2" y2="9.2" />
        <line x1="14.8" y1="14.8" x2="18.7" y2="18.7" />
        <line x1="18.7" y1="5.3" x2="14.8" y2="9.2" />
        <line x1="9.2" y1="14.8" x2="5.3" y2="18.7" />
        <line x1="7.5" y1="3.4" x2="10.2" y2="8.4" />
        <line x1="13.8" y1="15.6" x2="16.5" y2="20.6" />
        <line x1="20.6" y1="7.5" x2="15.6" y2="10.2" />
        <line x1="8.4" y1="13.8" x2="3.4" y2="16.5" />
      </g>
      <circle cx="12" cy="12" r="2.2" fill="#D97757" />
    </svg>
  );
}

function GeminiIcon() {
  const gradId = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <defs>
        <linearGradient id={gradId} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA4335" />
          <stop offset="35%" stopColor="#FBBC04" />
          <stop offset="68%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#4285F4" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.7 7.2 16.8 11.3 22 12C16.8 12.7 12.7 16.8 12 22C11.3 16.8 7.2 12.7 2 12C7.2 11.3 11.3 7.2 12 2Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

function GrokIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M4.2 19.8 19.8 4.2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HuggingFaceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <circle cx="12" cy="11.5" r="8.5" fill="#FFD21E" stroke="#F59E0B" strokeWidth="1.2" />
      <circle cx="9.2" cy="10" r="1.15" fill="#1F2937" />
      <circle cx="14.8" cy="10" r="1.15" fill="#1F2937" />
      <circle cx="7.4" cy="12.2" r="1.1" fill="#FB7185" opacity="0.7" />
      <circle cx="16.6" cy="12.2" r="1.1" fill="#FB7185" opacity="0.7" />
      <path
        d="M8.8 13.4c.8 1.5 2 2.2 3.2 2.2s2.4-.7 3.2-2.2"
        stroke="#1F2937"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M4.5 16.5c-.6-1.3.1-2.6 1.3-2.8.8-.1 1.6.5 2.1 1.5l.6 1.5c.4 1-.2 2.1-1.3 2.3-1.2.2-2.2-.8-2.7-2.5Z"
        fill="#FFD21E"
        stroke="#F59E0B"
        strokeWidth="1.1"
      />
      <path
        d="M19.5 16.5c.6-1.3-.1-2.6-1.3-2.8-.8-.1-1.6.5-2.1 1.5l-.6 1.5c-.4 1 .2 2.1 1.3 2.3 1.2.2 2.2-.8 2.7-2.5Z"
        fill="#FFD21E"
        stroke="#F59E0B"
        strokeWidth="1.1"
      />
    </svg>
  );
}

function HiggsfieldIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#C4FF00" />
      <path
        d="M7.2 14.8c0-3.2 2.1-5.8 3.6-5.8 1.3 0 .8 4.4-.5 5.4-1.2.9-2.8.1-2.3-1.2.6-1.4 3.7-2.8 5.4-2.8 1.6 0 2.6 1.4 2.4 2.9-.2 1.3-1.4 2.1-2.5 1.8"
        stroke="#111111"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function OllamaIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path
        d="M7.5 8.5 6.8 3.8c-.1-.8.7-1.3 1.4-.9l2.4 1.6c.9-.2 1.9-.2 2.8 0l2.4-1.6c.7-.4 1.5.1 1.4.9l-.7 4.7c1.2 1.2 1.8 2.9 1.8 4.9 0 3.7-2.6 6.6-6.3 6.6s-6.3-2.9-6.3-6.6c0-2 .6-3.7 1.8-4.9Z"
        fill="currentColor"
        fillOpacity="0.06"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="9.6" cy="11.2" r="1" fill="currentColor" />
      <circle cx="14.4" cy="11.2" r="1" fill="currentColor" />
      <ellipse cx="12" cy="14.5" rx="2.6" ry="1.9" stroke="currentColor" strokeWidth="1.4" />
      <path d="M12 13.9v1.1m-1 .4c.4.4 1.6.4 2 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.4 9.4 0 0 1 12 6.84c.85 0 1.71.12 2.5.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"
      />
    </svg>
  );
}

function CloudflareIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path
        d="M17.2 17.2H5.6a3.1 3.1 0 0 1-.4-6.17 4.4 4.4 0 0 1 8.46-1.14 3.4 3.4 0 0 1 3.54 7.31Z"
        fill="#F38020"
      />
      <path
        d="M17.8 11.4a3.1 3.1 0 0 1 3.7 3.04 2.76 2.76 0 0 1-2.75 2.76H16.3a3.6 3.6 0 0 0 1.5-5.8Z"
        fill="#FAAE40"
      />
    </svg>
  );
}

function VercelIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
      <path d="M12 3.5 22 20.5H2L12 3.5Z" />
    </svg>
  );
}

function NeonIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path
        d="M4.5 5.8C4.5 4.8 5.3 4 6.3 4h11.4c1 0 1.8.8 1.8 1.8v12.8c0 .8-.9 1.2-1.5.7l-4.2-3.9v3.1c0 .8-.7 1.5-1.5 1.5H6.3c-1 0-1.8-.8-1.8-1.8V5.8Z"
        stroke="#00E599"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M8.5 16V8.5l7 7V8" stroke="#00E599" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DockerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="#1D63ED" className="size-5">
      <path d="M13.5 6.5h2.2v2.2h-2.2V6.5Zm-3 0h2.2v2.2h-2.2V6.5Zm0 2.8h2.2v2.2h-2.2V9.3Zm-3 0h2.2v2.2H7.5V9.3Zm-3 0h2.2v2.2H4.5V9.3Zm9 0h2.2v2.2h-2.2V9.3Z" />
      <path d="M21.6 11.4c-.6-.4-1.7-.5-2.6-.3-.2-1-.9-1.9-1.8-2.4l-.4-.2-.2.4c-.4.8-.5 1.8-.2 2.7.2.5.5.9.9 1.2H3.1l-.1.6c-.2 1.6.1 3.3.9 4.6 1 1.6 2.6 2.4 4.8 2.4 4.5 0 8.1-2.1 9.9-6.2.7 0 2.1.1 2.9-1.2.1-.1.4-.7.4-.9l-.3-.7Z" />
    </svg>
  );
}

function KubernetesIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <path
        d="M12 2.2 19.6 5.8 21.5 14 16.2 20.6H7.8L2.5 14 4.4 5.8 12 2.2Z"
        fill="#326CE5"
      />
      <circle cx="12" cy="12" r="4.1" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="1.4" fill="#FFFFFF" />
      <g stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round">
        <line x1="12" y1="6.3" x2="12" y2="10.6" />
        <line x1="16.5" y1="8.4" x2="13.2" y2="11" />
        <line x1="17.5" y1="13.3" x2="13.4" y2="12.3" />
        <line x1="14.5" y1="17.1" x2="12.6" y2="13.3" />
        <line x1="9.5" y1="17.1" x2="11.4" y2="13.3" />
        <line x1="6.5" y1="13.3" x2="10.6" y2="12.3" />
        <line x1="7.5" y1="8.4" x2="10.8" y2="11" />
      </g>
    </svg>
  );
}

function AwsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <text
        x="12"
        y="12.5"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        aws
      </text>
      <path
        d="M4.2 16.3c4.4 2.7 10.6 2.8 15.2.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M17.8 15.3l2.2.8-.6 2.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function YouTubeIcon() {
  return (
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
  );
}

function InstagramIcon() {
  return (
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
  );
}

function XIcon() {
  return (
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
  );
}

const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: "ai",
    label: "AI 도구",
    triggerIcon: <Bot aria-hidden="true" className="size-5" />,
    items: [
      { name: "ChatGPT", href: "https://chatgpt.com", icon: <ChatGptIcon /> },
      { name: "Claude", href: "https://claude.ai", icon: <ClaudeIcon /> },
      { name: "Gemini", href: "https://gemini.google.com", icon: <GeminiIcon /> },
      { name: "Grok", href: "https://grok.com", icon: <GrokIcon /> },
      { name: "Hugging Face", href: "https://huggingface.co", icon: <HuggingFaceIcon /> },
      { name: "Higgsfield", href: "https://higgsfield.ai", icon: <HiggsfieldIcon /> },
      { name: "Ollama", href: "https://ollama.com", icon: <OllamaIcon /> },
    ],
  },
  {
    id: "dev",
    label: "개발 도구",
    triggerIcon: <CodeXml aria-hidden="true" className="size-5" />,
    items: [
      { name: "GitHub", href: "https://github.com", icon: <GitHubIcon /> },
      { name: "Cloudflare", href: "https://www.cloudflare.com", icon: <CloudflareIcon /> },
      { name: "Vercel", href: "https://vercel.com", icon: <VercelIcon /> },
      { name: "Neon", href: "https://neon.tech", icon: <NeonIcon /> },
      { name: "Docker", href: "https://www.docker.com", icon: <DockerIcon /> },
      { name: "Kubernetes", href: "https://kubernetes.io", icon: <KubernetesIcon /> },
      { name: "AWS", href: "https://aws.amazon.com", icon: <AwsIcon /> },
    ],
  },
  {
    id: "sns",
    label: "SNS",
    triggerIcon: <Share2 aria-hidden="true" className="size-5" />,
    items: [
      { name: "YouTube", href: "https://www.youtube.com/@tidequus", icon: <YouTubeIcon /> },
      { name: "Instagram", href: "https://www.instagram.com/tidequus", icon: <InstagramIcon /> },
      { name: "Threads", href: "https://www.threads.com/@tidequus_", icon: <AtSign aria-hidden="true" className="size-5" /> },
      { name: "X", href: "https://x.com/tidequus", icon: <XIcon /> },
    ],
  },
];

/** menus: 보여 줄 메뉴와 순서 (일반 페이지는 개발 도구·SNS, 관리자 페이지는 AI 도구까지) */
export function RemoteToolMenus({ tabClass, pillClass, menus }: { tabClass: string; pillClass: string; menus: MenuId[] }) {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);

  return (
    <>
      {TOOL_CATEGORIES.filter((category) => menus.includes(category.id)).map((category) => {
        const isOpen = openMenu === category.id;
        return (
          <DropdownMenu
            key={category.id}
            modal={false}
            open={isOpen}
            onOpenChange={(open) => setOpenMenu(open ? category.id : null)}
          >
            <DropdownMenuTrigger
              // 마우스는 올리면 열리고, 이미 열린 상태의 클릭으로 다시 닫히지 않게 한다. 터치는 기본 탭 동작을 쓴다.
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setOpenMenu(category.id);
              }}
              onPointerDown={(event) => {
                if (event.pointerType === "mouse" && isOpen) event.preventDefault();
              }}
              data-menu-id={category.id}
              className={tabClass}
            >
              <span className={pillClass}>{category.triggerIcon}</span>
              <span>{category.label}</span>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              side="top"
              align="center"
              sideOffset={14}
              onPointerDownOutside={(event) => {
                // 자기 탭을 누른 경우는 바깥 클릭으로 보지 않는다. 열고 닫기는 탭이 처리한다.
                const target = event.target;
                if (target instanceof Element && target.closest(`[data-menu-id="${category.id}"]`)) {
                  event.preventDefault();
                }
              }}
              onPointerLeave={() => setOpenMenu(null)}
              className="w-52 rounded-2xl p-2"
            >
              <DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                {category.label}
              </DropdownMenuLabel>
              {category.items.map((item) => (
                <DropdownMenuItem
                  key={item.name}
                  asChild
                  className="gap-3 rounded-xl px-2.5 py-2 font-medium"
                >
                  <a href={item.href} target="_blank" rel="noopener noreferrer">
                    <span className="flex size-5 shrink-0 items-center justify-center">
                      {item.icon}
                    </span>
                    <span>{item.name}</span>
                  </a>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
    </>
  );
}
