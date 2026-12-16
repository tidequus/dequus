import Image from "next/image";
import Link from "next/link";

const LOGO_CLASS = "h-10 w-auto md:h-16";

/** 상단 네비게이션 가운데에 놓는 홈 버튼. */
export function HomeLogo() {
  return (
    <Link
      href="/"
      className="col-start-2 flex items-center gap-2 rounded-lg px-2 py-1 text-2xl font-extrabold tracking-tight whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 md:gap-4 md:text-5xl"
    >
      <Image src="/dequus/dequus-symbol-light.svg" alt="" width={76} height={64} className={`${LOGO_CLASS} dark:hidden`} />
      <Image src="/dequus/dequus-symbol-dark.svg" alt="" width={76} height={64} className={`${LOGO_CLASS} hidden dark:block`} />
      <span>DEQUUS</span>
    </Link>
  );
}
