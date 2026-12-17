import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist } from "next/font/google";
import "./globals.css";
import { RemoteControl } from "@/components/remote-control";
import { ThemeSync } from "@/components/theme-sync";
import { TopNav } from "@/components/top-nav";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "DEQUUS",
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
