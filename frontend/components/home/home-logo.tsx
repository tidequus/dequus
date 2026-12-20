import Image from "next/image";
import Link from "next/link";

// 휴대폰 폭(375px)에서도 오른쪽 버튼과 겹치지 않도록 작은 화면은 한 단계 작게 둔다.
const LOGO_CLASS = "h-8 w-auto sm:h-10 md:h-16";

/** 상단 네비게이션 가운데에 놓는 홈 버튼. */
export function HomeLogo() {
  return (
    <Link
      href="/"
      className="col-start-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-xl font-black tracking-tight whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-2 sm:text-2xl md:gap-4 md:text-5xl"
    >
      {/* 공식 2D 로고(TIDEQUUS_logo_2D)의 용·흰말 심볼. 원본 아래의 TIDEQUUS 그림 글자는 로고로 쓰지 않고, 옆에 HTML 글자로 쓴다 */}
      <Image src="/brand/tidequus-symbol-2d.webp" alt="" width={498} height={384} priority className={LOGO_CLASS} />
      <span className="font-[family-name:var(--font-wordmark)] tracking-[-0.01em] text-[#1c2a6b] [text-shadow:0_2px_0_#fff,0_6px_14px_rgba(28,42,107,0.16)] dark:text-foreground dark:[text-shadow:0_4px_14px_rgba(0,0,0,0.3)]">
        TIDEQUUS
      </span>
    </Link>
  );
}
