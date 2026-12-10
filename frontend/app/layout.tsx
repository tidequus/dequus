import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist } from "next/font/google";
import "./globals.css";
import { RemoteControl } from "@/components/remote-control";
import { ThemeSync } from "@/components/theme-sync";
import { TopNav } from "@/components/top-nav";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "데쿠스",
  icons: { icon: "/logo/favicon.ico" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`dark ${geist.variable}`} suppressHydrationWarning>
      <body>
        <ThemeSync />
        <RemoteControl />
        <div className="flex min-h-svh flex-col pl-20 md:pl-24">
          <TopNav />
          <div className="flex-1">{children}</div>
        </div>
      </body>
    </html>
  );
}
