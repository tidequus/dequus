import Image from "next/image";
import { cn } from "cn";

const MIST_CLASS = "h-[min(32svh,38vw)]";

const ART_CLASS = "h-[min(26svh,32vw)] opacity-60 dark:opacity-75";

// 안개구름을 먼저, 용·말을 그 위에 그린다.
const ARTS = [
  { src: "/dequus/mist-dragon-light.svg", width: 1000, height: 760, className: cn(MIST_CLASS, "left-0 dark:hidden") },
  { src: "/dequus/mist-dragon-dark.svg", width: 1000, height: 760, className: cn(MIST_CLASS, "left-0 hidden dark:block") },
  { src: "/dequus/mist-horse-light.svg", width: 1000, height: 760, className: cn(MIST_CLASS, "right-0 dark:hidden") },
  { src: "/dequus/mist-horse-dark.svg", width: 1000, height: 760, className: cn(MIST_CLASS, "right-0 hidden dark:block") },
  { src: "/dequus/bg-dragon-light.svg", width: 960, height: 1000, className: cn(ART_CLASS, "left-0 dark:hidden") },
  { src: "/dequus/bg-dragon-dark.svg", width: 960, height: 1000, className: cn(ART_CLASS, "left-0 hidden dark:block") },
  { src: "/dequus/bg-horse-light.svg", width: 940, height: 1000, className: cn(ART_CLASS, "right-0 dark:hidden") },
  { src: "/dequus/bg-horse-dark.svg", width: 940, height: 1000, className: cn(ART_CLASS, "right-0 hidden dark:block") },
];

/** 홈 화면 양쪽 아래의 용·말 배경과 안개구름. 하단 리모컨(4rem) 바로 위에 놓인다. */
export function HomeBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 bottom-16 -z-10 overflow-hidden"
    >
      {ARTS.map((art) => (
        <Image
          key={art.src}
          src={art.src}
          alt=""
          width={art.width}
          height={art.height}
          className={cn("absolute bottom-0 w-auto max-w-none", art.className)}
        />
      ))}
    </div>
  );
}
