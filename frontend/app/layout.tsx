import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../index.css";
import { AppShell } from "./app-shell";

export const metadata: Metadata = {
  title: "데쿠스",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className="dark" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
