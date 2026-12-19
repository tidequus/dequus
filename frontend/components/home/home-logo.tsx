import Image from "next/image";
import Link from "next/link";

// 휴대폰 폭(375px)에서도 오른쪽 버튼과 겹치지 않도록 작은 화면은 한 단계 작게 둔다.
const LOGO_CLASS = "h-8 w-auto sm:h-10 md:h-16";

/** 상단 네비게이션 가운데에 놓는 홈 버튼. */
export function HomeLogo() {
  return (
    <Link
      href="/"
      className="col-start-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-xl font-extrabold tracking-tight whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-2 sm:text-2xl md:gap-4 md:text-5xl"
    >
      <Image src="/dequus/dequus-symbol-light.svg" alt="" width={76} height={64} className={`${LOGO_CLASS} dark:hidden`} />
      <Image src="/dequus/dequus-symbol-dark.svg" alt="" width={76} height={64} className={`${LOGO_CLASS} hidden dark:block`} />
      <span>TIDEQUUS</span>
    </Link>
  );
}
