import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Nunito } from "next/font/google";
import "./globals.css";
import { RemoteControl } from "@/components/remote-control";
import { ThemeSync } from "@/components/theme-sync";
import { TopNav } from "@/components/top-nav";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
// TIDEQUUS 글자(워드마크)용 둥글고 굵은 글꼴. 원본 로고의 짙은 네이비·둥근 글자를 참고했다.
const nunito = Nunito({ subsets: ["latin"], weight: ["900"], variable: "--font-wordmark" });

const SITE_NAME = "TIDEQUUS";
const SITE_DESCRIPTION = "기술영업을 돕는 AI 에이전트 데쿠스가 있는 TIDEQUUS";

export const metadata: Metadata = {
  // og 이미지 같은 상대 주소를 실제 사이트 주소로 바꿀 기준
  metadataBase: new URL("https://tidequus.com"),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: "https://tidequus.com",
    siteName: SITE_NAME,
    // 공식 3D 로고(심볼 + TIDEQUUS 글자)를 라벤더 배경에 넣은 공유용 그림
    images: [{ url: "/brand/og-image-2d.png", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ["/brand/og-image-2d.png"],
  },
  // 파비콘: 공식 로고의 용·흰말 심볼만 써서 작은 크기에서도 알아보게 만든 그림
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/favicon-2d-32.png", type: "image/png", sizes: "32x32" },
      { url: "/brand/favicon-2d-16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/brand/apple-touch-icon-2d.png", sizes: "180x180" }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`dark ${geist.variable} ${nunito.variable}`} suppressHydrationWarning>
      <body>
        <ThemeSync />
        <div className="flex min-h-svh flex-col">
          <TopNav />
          {/* 본문 칸은 세로 flex: 페이지가 flex-1로 상단 바와 리모컨 사이를 정확히 채울 수 있다 */}
          <div className="flex flex-1 flex-col">{children}</div>
          <RemoteControl />
        </div>
      </body>
    </html>
  );
}
