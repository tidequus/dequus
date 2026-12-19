import Image from "next/image";

const STATS = [
  { value: "891명", label: "학습 승객" },
  { value: "6개", label: "비교 모델" },
  { value: "82.6%", label: "최고 정확도" },
];

// 현창(배 둥근 창) 밖 밤하늘의 별
const STARS: [number, number, number][] = [
  [92, 70, 1.6], [128, 52, 1.1], [150, 96, 1.3], [200, 44, 1.8], [236, 78, 1.1],
  [262, 56, 1.4], [292, 92, 1.2], [110, 112, 1], [176, 70, 1], [248, 112, 1],
];

// 수평선 위를 지나는 여객선 실루엣 (직접 그린 단순 도형)
const LINER_HULL = "M62 166H196L186 180H76Z";
const LINER_DECK = "M78 158H184V166H78Z";
const LINER_FUNNELS = [96, 118, 140, 162];
const WAVE_PATHS = [
  "M40 188C70 180 90 196 120 188S170 180 200 188S250 196 280 188S320 182 340 188",
  "M40 212C70 204 90 220 120 212S170 204 200 212S250 220 280 212S320 206 340 212",
];
const RIVETS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2;
  return [180 + 142 * Math.cos(angle), 150 + 142 * Math.sin(angle)];
});

/** 타이타닉 페이지 맨 위의 소개 영역. 현창 너머 밤바다에 TIDEQUUS 구명튜브가 떠 있다. */
export function TitanicHero() {
  return (
    <section
      aria-labelledby="titanic-hero-title"
      className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-3xl border border-border bg-card px-6 py-8 md:grid-cols-[1.1fr_1fr] md:px-10 md:py-10"
    >
      <div className="space-y-5">
        <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
          <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
          TIDEQUUS 실습 프로젝트 01
        </p>
        <div className="space-y-2">
          <h1 id="titanic-hero-title" className="text-2xl font-extrabold tracking-tight break-keep sm:text-3xl md:text-4xl">
            타이타닉 생존자 예측
          </h1>
          <p className="max-w-md text-base break-keep text-muted-foreground">
            1912년 4월, 대서양의 밤. 나이·성별·객실 등급 같은 기록만으로 누가 살아남았는지 머신러닝으로 예측해 봅니다.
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
            <clipPath id="titanic-hero-window">
              <circle cx="180" cy="150" r="128" />
            </clipPath>
          </defs>
          <g clipPath="url(#titanic-hero-window)">
            <rect x="40" y="10" width="280" height="170" className="fill-secondary" />
            <rect x="40" y="176" width="280" height="120" className="fill-primary" fillOpacity="0.28" />
            <g className="fill-card dark:fill-foreground">
              {STARS.map(([x, y, r], index) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className={index % 3 === 0 ? "motion-safe:animate-pulse" : undefined} />
              ))}
              <circle cx="262" cy="64" r="14" />
            </g>
            <circle cx="268" cy="58" r="12" className="fill-secondary" />
            <path d="M246 178L262 148L272 156L284 140L300 178Z" className="fill-card dark:fill-foreground" fillOpacity="0.9" />
            <path d="M262 148L272 156L270 178L246 178Z" className="fill-ring" fillOpacity="0.35" />
            <g className="fill-foreground" fillOpacity="0.55">
              <path d={LINER_HULL} />
              <path d={LINER_DECK} />
              {LINER_FUNNELS.map((x) => (
                <rect key={x} x={x} y="142" width="10" height="16" rx="1.5" />
              ))}
            </g>
            <g className="fill-[#ffd89a]">
              {[86, 98, 110, 122, 134, 146, 158, 170].map((x) => (
                <circle key={x} cx={x} cy="171" r="1.3" />
              ))}
            </g>
            <g fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-ring" strokeOpacity="0.6">
              {WAVE_PATHS.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </g>
          <circle cx="180" cy="150" r="136" fill="none" strokeWidth="14" className="stroke-muted" />
          <circle cx="180" cy="150" r="128" fill="none" strokeWidth="1.5" className="stroke-border" />
          <circle cx="180" cy="150" r="143" fill="none" strokeWidth="1.5" className="stroke-border" />
          <g className="fill-ring" fillOpacity="0.7">
            {RIVETS.map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" />
            ))}
          </g>
        </svg>
        <div className="absolute top-[71%] left-[56%] aspect-square w-[28%] -translate-x-1/2 -translate-y-1/2">
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
            <circle cx="50" cy="50" r="40" fill="none" strokeWidth="18" className="stroke-[#fdfbff]" />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              strokeWidth="18"
              strokeDasharray="31.4 31.4"
              className="stroke-[#f19a8f]"
            />
            <circle cx="50" cy="50" r="31" className="fill-background" />
            <circle cx="50" cy="50" r="49" fill="none" strokeWidth="1.2" className="stroke-border" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <Image src="/dequus/dequus-symbol-light.svg" alt="" width={76} height={64} className="w-[50%] dark:hidden" />
            <Image src="/dequus/dequus-symbol-dark.svg" alt="" width={76} height={64} className="hidden w-[50%] dark:block" />
          </div>
        </div>
      </div>
    </section>
  );
}
