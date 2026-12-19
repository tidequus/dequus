import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist } from "next/font/google";
import "./globals.css";
import { RemoteControl } from "@/components/remote-control";
import { ThemeSync } from "@/components/theme-sync";
import { TopNav } from "@/components/top-nav";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

const SITE_NAME = "TIDEQUUS";
const SITE_DESCRIPTION = "기술영업을 돕는 AI 에이전트 데쿠스가 있는 TIDEQUUS";

export const metadata: Metadata = {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: "https://tidequus.com",
    siteName: SITE_NAME,
    // og 이미지가 준비되면 추가: images: [{ url: "/og-image.png", width: 1200, height: 630, alt: SITE_NAME }],
  },
  icons: {
    icon: [
      { url: "/dequus/dequus-symbol-light.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/dequus/dequus-symbol-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`dark ${geist.variable}`} suppressHydrationWarning>
      <body>
        <ThemeSync />
        <div className="flex min-h-svh flex-col">
          <TopNav />
          <div className="flex-1">{children}</div>
          <RemoteControl />
        </div>
      </body>
    </html>
  );
}
