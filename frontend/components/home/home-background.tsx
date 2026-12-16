import Image from "next/image";
import { cn } from "cn";

const ART_CLASS = "absolute bottom-0 h-[min(26svh,32vw)] w-auto max-w-none";

const ARTS = [
  { src: "/dequus/bg-dragon-light.svg", width: 960, className: "left-0 dark:hidden" },
  { src: "/dequus/bg-dragon-dark.svg", width: 960, className: "left-0 hidden dark:block" },
  { src: "/dequus/bg-horse-light.svg", width: 940, className: "right-0 dark:hidden" },
  { src: "/dequus/bg-horse-dark.svg", width: 940, className: "right-0 hidden dark:block" },
];

/** 홈 화면 양쪽 아래의 용·말 배경. 하단 리모컨(4rem) 바로 위에 놓인다. */
export function HomeBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 bottom-16 -z-10 overflow-hidden opacity-35"
    >
      {ARTS.map((art) => (
        <Image
          key={art.src}
          src={art.src}
          alt=""
          width={art.width}
          height={1000}
          className={cn(ART_CLASS, art.className)}
        />
      ))}
    </div>
  );
}
