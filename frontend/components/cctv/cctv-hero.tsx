import Image from "next/image";

const STATS = [
  { value: "25", label: "자치구" },
  { value: "4종", label: "공공 데이터" },
  { value: "9단계", label: "분석 과정" },
];

// 서울 25개 자치구를 뜻하는 점. 실제 위치가 아닌 장식용 배치다.
const DISTRICT_DOTS: [number, number][] = [
  [149, 198],
  [142, 109],
  [100, 136],
  [265, 175],
  [239, 172],
  [82, 189],
  [99, 85],
  [242, 143],
  [229, 103],
  [221, 191],
  [141, 229],
  [220, 217],
  [105, 168],
  [208, 74],
  [184, 224],
  [69, 136],
  [170, 90],
  [148, 80],
  [243, 73],
  [81, 163],
  [105, 201],
  [116, 119],
  [265, 152],
  [277, 127],
  [266, 101],
];

// 렌즈 안을 도는 감시 빛줄기 (중심 180,150 기준 부채꼴)
const SWEEP_PATH = "M180 150L180 20A130 130 0 0 1 279.6 66.4Z";
// 렌즈 안으로 흐르는 한강
const RIVER_PATH = "M0 196C50 176 90 214 140 196S230 170 280 192S340 206 360 196";

/** 서울 CCTV 분석 페이지 맨 위의 소개 영역. TIDEQUUS 로고가 렌즈 가운데에서 서울을 지켜본다. */
export function CctvHero() {
  return (
    <section
      aria-labelledby="cctv-hero-title"
      className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-3xl border border-border bg-card px-6 py-8 md:grid-cols-[1.1fr_1fr] md:px-10 md:py-10"
    >
      <div className="space-y-5">
        <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
          <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
          TIDEQUUS 데이터 프로젝트
        </p>
        <div className="space-y-2">
          <h1 id="cctv-hero-title" className="text-2xl font-extrabold tracking-tight break-keep sm:text-3xl md:text-4xl">
            서울시 CCTV · 범죄 분석
          </h1>
          <p className="max-w-md text-base break-keep text-muted-foreground">
            자치구마다 CCTV는 충분할까요? 설치 현황과 범죄·인구 데이터를 나란히 놓고, 서울의 안전 지도를 함께 그려 봅니다.
          </p>
        </div>
        <dl className="grid max-w-md grid-cols-3 gap-2">
          {STATS.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse rounded-2xl bg-muted px-3 py-3">
              <dt className="mt-0.5 text-xs break-keep text-muted-foreground">{stat.label}</dt>
              <dd className="text-xl font-extrabold tracking-tight text-primary">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div aria-hidden="true" className="relative order-first mx-auto w-full max-w-[220px] md:order-last md:max-w-sm">
        <svg viewBox="0 0 360 300" className="w-full">
          <defs>
            <linearGradient id="cctv-hero-sweep" x1="180" y1="20" x2="250" y2="150" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.5" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
            <clipPath id="cctv-hero-lens">
              <circle cx="180" cy="150" r="130" />
            </clipPath>
          </defs>
          <circle cx="180" cy="150" r="130" className="fill-muted" fillOpacity="0.5" />
          <path d={RIVER_PATH} fill="none" strokeWidth="12" clipPath="url(#cctv-hero-lens)" className="stroke-secondary" />
          <g fill="none" className="stroke-ring">
            <circle cx="180" cy="150" r="130" strokeOpacity="0.5" />
            <circle cx="180" cy="150" r="96" strokeOpacity="0.3" strokeDasharray="3 6" />
            <circle cx="180" cy="150" r="62" strokeOpacity="0.4" />
          </g>
          <g className="text-primary motion-safe:animate-[spin_9s_linear_infinite] [transform-origin:180px_150px]">
            <path d={SWEEP_PATH} fill="url(#cctv-hero-sweep)" />
          </g>
          <g className="fill-primary">
            {DISTRICT_DOTS.map(([x, y], index) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r={index % 5 === 0 ? 4.5 : 3}
                fillOpacity={index % 5 === 0 ? 0.9 : 0.45}
                className={index % 5 === 0 ? "motion-safe:animate-pulse" : undefined}
              />
            ))}
          </g>
        </svg>
        <div className="absolute top-1/2 left-1/2 flex aspect-square w-[30%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background">
          <Image src="/dequus/dequus-symbol-light.svg" alt="" width={76} height={64} className="w-[68%] dark:hidden" />
          <Image src="/dequus/dequus-symbol-dark.svg" alt="" width={76} height={64} className="hidden w-[68%] dark:block" />
        </div>
      </div>
    </section>
  );
}
