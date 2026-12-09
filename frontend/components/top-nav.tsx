import { Home, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

type TopNavProps = {
  isLoggedIn: boolean;
  isDark: boolean;
  onGoMain: () => void;
  onGoTitanic: () => void;
  onGoAuth: () => void;
  onToggleTheme: () => void;
};

export function TopNav({
  isLoggedIn,
  isDark,
  onGoMain,
  onGoTitanic,
  onGoAuth,
  onToggleTheme,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 w-full bg-background/95 px-6 py-4 backdrop-blur-sm md:px-10">
      <nav
        aria-label="상단 네비게이션"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onGoMain}
            className="h-auto gap-2 px-2 py-1 text-base font-semibold tracking-tight"
          >
            <Home aria-hidden="true" className="size-5" />
            <span>데쿠스</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onGoTitanic}
            className="h-auto gap-2 px-2 py-1 text-base font-semibold tracking-tight"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              <path d="M7 7.5V3.5" />
              <path d="M9.5 7.5V4.5" />
              <path d="M4.5 13.5V7.5h7v6" />
              <path d="M11.5 10.5H15v3" />
              <path d="M2.5 13.5H15l1.5-1.3h5l-3.5 5.3H5L2.5 13.5Z" />
              <path d="M2.5 19.5Q4.1 20.8 5.7 19.5T8.9 19.5T12.1 19.5T15.3 19.5T18.5 19.5T21.5 19.5" />
            </svg>
            <span>타이타닉</span>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onGoAuth}
            className="h-auto gap-2 px-2 py-1 text-base font-semibold tracking-tight"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="size-5"
            >
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="12" cy="9.2" r="3" fill="currentColor" />
              <path
                d="M5.6 15.9C7.2 14.2 9.4 13.7 12 13.7C14.6 13.7 16.8 14.2 18.4 15.9A7.5 7.5 0 0 1 5.6 15.9Z"
                fill="currentColor"
              />
            </svg>
            <span>{isLoggedIn ? "관리자 화면" : "로그인"}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            aria-label={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
            title={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
            className="size-9 rounded-xl border-border/80 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {isDark ? (
              <Sun aria-hidden="true" className="size-4" />
            ) : (
              <Moon aria-hidden="true" className="size-4" />
            )}
          </Button>
        </div>
      </nav>
    </header>
  );
}
