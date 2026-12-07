import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Home, Search } from "lucide-react";
import "./index.css";
import { Chat } from "./Chat";
import { AdminDashboard } from "@/components/admin-dashboard";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Page = "main" | "login" | "admin" | "chat";

function App() {
  const [page, setPage] = useState<Page>("main");
  const [userEmail, setUserEmail] = useState("");

  if (page === "login") {
    return (
      <div className="flex min-h-svh w-full flex-col items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm space-y-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPage("main")}
            className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
          >
            ← 메인으로
          </Button>
          <LoginForm
            onLogin={(user) => {
              setUserEmail(user.email ?? "");
              setPage("admin");
            }}
          />
        </div>
      </div>
    );
  }

  if (page === "admin") {
    return (
      <AdminDashboard
        userEmail={userEmail}
        onOpenChat={() => setPage("chat")}
        onGoMain={() => setPage("main")}
        onLogout={() => {
          setUserEmail("");
          setPage("main");
        }}
      />
    );
  }

  if (page === "chat") {
    return (
      <main style={{ display: "flex", flexDirection: "column", height: "calc(100dvh - 16px)", maxWidth: 760, marginInline: "auto", paddingInline: 12, boxSizing: "border-box", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ paddingTop: 8 }}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPage(userEmail ? "admin" : "main")}
            className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
          >
            {userEmail ? "← 관리자 화면으로" : "← 메인으로"}
          </Button>
        </div>
        <h1>드래곤케이</h1>
        <Chat />
      </main>
    );
  }

  return (
    <div className="min-h-svh w-full bg-background px-6 py-8 md:px-10 md:py-10">
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-5 md:grid-cols-[minmax(max-content,1fr)_minmax(0,56rem)_minmax(max-content,1fr)]">
        <div className="col-span-2 flex items-center gap-2 justify-self-start md:col-span-1 md:col-start-1 md:mr-4">
          <Home aria-hidden="true" className="size-5" />
          <span className="text-base font-semibold tracking-tight">데쿠스</span>
        </div>

        <div className="relative col-start-1 md:col-start-2">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            placeholder="search"
            aria-label="search"
            className="h-11 rounded-full border-foreground/60 pl-10 text-sm"
          />
        </div>

        <div className="col-start-2 justify-self-start md:col-start-3 md:ml-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPage(userEmail ? "admin" : "login")}
            className="h-9 rounded-none border-foreground/60 px-5"
          >
            {userEmail ? "관리자 화면" : "로그인"}
          </Button>
        </div>

        <section
          aria-label="배너 영역"
          className="col-span-2 h-28 w-full border border-foreground/60 bg-muted/20 md:col-span-1 md:col-start-2 md:h-32"
        />

        <div className="col-span-2 grid grid-cols-1 gap-6 md:col-span-1 md:col-start-2 md:grid-cols-[1.55fr_1fr]">
          <section
            aria-label="메인 콘텐츠 영역"
            className="min-h-[340px] border border-foreground/60 bg-background md:min-h-[420px]"
          />
          <aside
            aria-label="보조 콘텐츠 영역"
            className="min-h-[340px] border border-foreground/60 bg-background md:min-h-[420px]"
          />
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
