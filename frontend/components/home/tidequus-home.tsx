"use client";

/**
 * TIDEQUUS 홈 화면 (tidequus.com)
 * - 사용자가 만든 홈 시안을 따른다: 위쪽은 사이트 상단 바(로고 + 런처·테마 버튼), 가운데 검색창과 앱 타일,
 *   양쪽 아래에 구름 위 용(왼쪽)과 말(오른쪽).
 * - 상단 바(로그인·관리자 화면·피처작업·테마)와 하단 리모컨은 app/layout.tsx가 그대로 보여 준다.
 * - 라이트/다크 색은 사이트 테마(<html>의 dark 클래스)를 따라 tidequus-home.module.css의 CSS 변수로 바뀐다.
 *
 * 교체 포인트
 *  1) STAGE_IMAGES : 양쪽 아래 용·말 그림 (public 기준, 투명 배경 WebP, 장식이라 lazy 로딩)
 *  2) APPS         : 앱 타일 목록
 *  3) handleSearch : 실제 검색 API 연결 위치
 */

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type FormEvent, type RefObject, useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./tidequus-home.module.css";

/* =========================================================
 * 1. 설정
 * ======================================================= */

/** 양쪽 아래 무대 그림: 승인된 홈 디자인(design/brand-source/home-reference.png)에서 잘라 낸 투명 배경 WebP */
export const STAGE_IMAGES = {
  dragon: { src: "/brand/home-dragon.webp", width: 665, height: 439 },
  horse: { src: "/brand/home-horse.webp", width: 656, height: 431 },
};

type AppEffect = "boat" | "radar" | "sparkle";

/** public/brand/horse-head-{종류}.webp */
type HorseVariant = "orange" | "mint" | "violet";

type AppItem = {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  description: string;
  tags: string[];
  /** 타일 안 흰말 머리 그림 (공식 2D 로고의 흰말, 갈기 색만 다름) */
  horse: HorseVariant;
  tileFrom: string;
  tileTo: string;
  glow: string;
  effect: AppEffect;
};

/** 앱 타일 목록. route는 실제로 있는 서비스 화면 주소 (/titanic, /cctv, /persona). */
export const APPS: AppItem[] = [
  {
    id: "titanic",
    title: "타이타닉",
    subtitle: "승객 생존 예측",
    route: "/titanic",
    description:
      "승객의 나이, 성별, 객실 등급, 동승 가족 정보를 바탕으로 생존 확률을 예측하는 머신러닝 분석 서비스예요.",
    tags: ["분류 모델", "데이터 전처리", "생존 예측"],
    horse: "orange",
    tileFrom: "#FFE69A",
    tileTo: "#F6C152",
    glow: "rgba(246, 170, 60, 0.4)",
    effect: "boat",
  },
  {
    id: "cctv",
    title: "CCTV 분석",
    subtitle: "서울 범죄 분석",
    route: "/cctv",
    description:
      "서울시 자치구별 CCTV 설치 현황과 범죄 발생 데이터를 함께 분석해 상관관계와 지역별 특징을 보여주는 서비스예요.",
    tags: ["공공 데이터", "상관 분석", "시각화"],
    horse: "mint",
    tileFrom: "#A8F3D8",
    tileTo: "#5CD8AC",
    glow: "rgba(62, 214, 168, 0.4)",
    effect: "radar",
  },
  {
    id: "persona",
    title: "Persona",
    subtitle: "AI 자기 탐색",
    route: "/persona",
    description:
      "사주팔자, 성격 유형, 타로, 궁합, 별자리 등 여러 방식으로 나를 알아보는 AI 자기 탐색 모음이에요. 항목들은 지금 준비 중이에요.",
    tags: ["사주팔자", "성격 유형", "자기 탐색"],
    horse: "violet",
    tileFrom: "#E2DAFF",
    tileTo: "#A894FF",
    glow: "rgba(139, 123, 255, 0.4)",
    effect: "sparkle",
  },
];

/* =========================================================
 * 2. 훅
 * ======================================================= */

/** 마우스 위치를 -1~1 로 부드럽게 보간해 CSS 변수(--mx, --my)로 넣습니다. 마우스가 멈추면 다시 그리기도 쉽니다. */
function usePointerParallax(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;

    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      el.style.setProperty("--mx", cx.toFixed(4));
      el.style.setProperty("--my", cy.toFixed(4));
      // 목표에 거의 닿으면 멈추고, 마우스가 다시 움직이면 이어서 그린다.
      raf = Math.abs(tx - cx) < 0.0005 && Math.abs(ty - cy) < 0.0005 ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      start();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      start();
    };

    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [ref]);
}

/** 깊이(px)만큼 마우스 방향으로 움직이는 transform */
const parallax = (x: number, y: number): CSSProperties => ({
  transform: `translate3d(calc(var(--mx, 0) * ${x}px), calc(var(--my, 0) * ${y}px), 0)`,
});

const safeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, "");

/* =========================================================
 * 3. 메인 컴포넌트
 * ======================================================= */

type Burst = { key: number; w: number; h: number };

export function TidequusHome() {
  const rootRef = useRef<HTMLDivElement>(null);
  usePointerParallax(rootRef);

  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const [active, setActive] = useState<AppItem | null>(null);

  /* 토스트 */
  const showToast = useCallback((msg: string) => {
    setToast({ id: Date.now(), msg });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* 에너지 궤적 자동 제거 */
  useEffect(() => {
    if (!burst) return;
    const t = window.setTimeout(() => setBurst(null), 1500);
    return () => window.clearTimeout(t);
  }, [burst]);

  /* ESC 로 모달 닫기 */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** 실제 검색 연결 위치 (예: api.tidequus.com 호출) */
  const handleSearch = (q: string) => {
    // TODO: 백엔드(FastAPI) 검색 API 연결. 지금은 토스트 + 빛 궤적만 보여 준다.
    showToast(`용이 "${q}"을(를) 엮는 중이에요 🐉`);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      showToast("검색어를 입력해 주세요");
      return;
    }
    setBurst({ key: Date.now(), w: window.innerWidth, h: window.innerHeight });
    handleSearch(q);
  };

  return (
    // 상단 바(휴대폰 약 4.5rem, 그 이상 6.5rem)와 하단 리모컨(약 4.1rem) 사이를 채워, 양쪽 아래 용·말이 리모컨에 가리지 않고 그 바로 위에 앉게 한다.
    // 상단 바는 홈에서 같은 배경색으로 그려져 위아래가 이어진다.
    <div ref={rootRef} className={cn(styles.root, "relative min-h-[calc(100svh-8.6rem)] w-full overflow-hidden transition-colors duration-500 sm:min-h-[calc(100svh-10.65rem)]")}>
      {/* ---------- 양쪽 아래 무대: 왼쪽 용 / 오른쪽 말 ---------- */}
      <div
        aria-hidden="true"
        className={cn(styles.stage, "pointer-events-none absolute bottom-0 left-0 z-0 w-[54vw] max-w-[760px] sm:w-[43vw]")}
        style={parallax(-10, -5)}
      >
        <Image
          src={STAGE_IMAGES.dragon.src}
          alt=""
          width={STAGE_IMAGES.dragon.width}
          height={STAGE_IMAGES.dragon.height}
          sizes="(min-width: 640px) 43vw, 54vw"
          draggable={false}
          className="h-auto w-full"
        />
      </div>
      <div
        aria-hidden="true"
        className={cn(styles.stage, "pointer-events-none absolute right-0 bottom-0 z-0 w-[54vw] max-w-[760px] sm:w-[43vw]")}
        style={parallax(10, -5)}
      >
        <Image
          src={STAGE_IMAGES.horse.src}
          alt=""
          width={STAGE_IMAGES.horse.width}
          height={STAGE_IMAGES.horse.height}
          sizes="(min-width: 640px) 43vw, 54vw"
          draggable={false}
          className="h-auto w-full"
        />
      </div>

      {/* ---------- 본문: 검색창 + 앱 타일 ---------- */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-6 pb-[34vh] sm:pt-10">
        {/* 검색 바: 라벤더 유리 테두리 안의 흰 캡슐, 왼쪽 미니 용, 오른쪽 돋보기 */}
        <form onSubmit={onSubmit} className="w-full max-w-[660px]" role="search">
          <div className={cn(styles.searchRing, focused && styles.searchRingFocused)}>
            <div className={cn(styles.searchField, "flex h-12 items-center gap-2 rounded-full pr-2 pl-3 sm:h-14 sm:gap-3 sm:pl-4")}>
              <MiniDragon className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
              <label htmlFor="tq-search" className="sr-only">
                검색
              </label>
              <input
                id="tq-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="데쿠스에게 물어보세요"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:opacity-45 sm:text-lg"
                style={{ color: "var(--tq-text)" }}
              />
              <button
                type="submit"
                aria-label="검색"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                style={{ color: "var(--tq-icon)" }}
              >
                <SearchIcon />
              </button>
            </div>
          </div>
        </form>

        {/* 3D 클레이 앱 타일 */}
        <section aria-label="앱 목록" className="mt-10 flex flex-wrap justify-center gap-8 sm:mt-12 sm:gap-10">
          {APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => setActive(app)}
              className="group flex flex-col items-center gap-2.5 rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-white/60"
            >
              <span
                className="relative grid h-[72px] w-[72px] place-items-center rounded-[20px] transition-transform duration-300 group-hover:-translate-y-1.5 group-active:scale-95 sm:h-[78px] sm:w-[78px]"
                style={
                  {
                    background: `linear-gradient(145deg, ${app.tileFrom}, ${app.tileTo})`,
                    boxShadow: `inset 0 3px 0 rgba(255,255,255,0.7), inset 0 -6px 12px rgba(0,0,0,0.1), 0 12px 24px ${app.glow}`,
                    "--radar": app.tileTo,
                  } as CSSProperties
                }
              >
                <span className="pointer-events-none absolute inset-x-3 top-1.5 h-1/3 rounded-full bg-white/35 blur-[2px]" />
                <HorseHead variant={app.horse} className="relative h-[78%] w-[78%]" />
                {app.effect === "boat" && <BoatIcon className={cn(styles.boat, "absolute -top-3 -right-3 h-8 w-8")} />}
                {app.effect === "sparkle" && <SparkleIcon className={cn(styles.boat, "absolute -top-3 -right-3 h-8 w-8")} />}
                {app.effect === "radar" && (
                  <span className="pointer-events-none absolute inset-0">
                    <span className={styles.radar} />
                    <span className={cn(styles.radar, styles.radar2)} />
                  </span>
                )}
              </span>
              <span className="text-center">
                <span className="block text-[15px] font-bold">{app.title}</span>
                <span className="block text-xs" style={{ color: "var(--tq-sub)" }}>
                  {app.subtitle}
                </span>
              </span>
            </button>
          ))}
        </section>
      </main>

      {/* ---------- 검색 에너지 궤적 (key에 이름을 붙여 토스트와 같은 시각 값이어도 겹치지 않게) ---------- */}
      {burst && <EnergyBeam key={`beam-${burst.key}`} w={burst.w} h={burst.h} />}

      {/* ---------- 토스트 (하단 리모컨 위에 뜬다) ---------- */}
      {toast && (
        <div
          key={`toast-${toast.id}`}
          role="status"
          className={cn(styles.toast, styles.glass, "fixed bottom-28 left-1/2 z-50 rounded-full px-5 py-3 text-sm font-semibold backdrop-blur-2xl")}
        >
          {toast.msg}
        </div>
      )}

      {/* ---------- 앱 상세 모달 ---------- */}
      {active && <AppModal app={active} onClose={() => setActive(null)} />}
    </div>
  );
}

/* =========================================================
 * 4. 하위 컴포넌트
 * ======================================================= */

function AppModal({ app, onClose }: { app: AppItem; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tq-modal-title" className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="닫기" className={cn(styles.fade, "absolute inset-0 bg-black/30 backdrop-blur-sm")} onClick={onClose} />
      <div className={cn(styles.pop, styles.glass, "relative w-full max-w-md rounded-[28px] p-6 backdrop-blur-2xl sm:p-8")}>
        <button
          type="button"
          aria-label="모달 닫기"
          onClick={onClose}
          className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-black/5"
        >
          <CloseIcon />
        </button>
        <div className="flex items-center gap-4">
          <span
            className="grid h-16 w-16 shrink-0 place-items-center rounded-[20px]"
            style={{
              background: `linear-gradient(145deg, ${app.tileFrom}, ${app.tileTo})`,
              boxShadow: `inset 0 3px 0 rgba(255,255,255,0.7), 0 10px 22px ${app.glow}`,
            }}
          >
            <HorseHead variant={app.horse} className="h-12 w-12" />
          </span>
          <div>
            <h2 id="tq-modal-title" className="text-xl font-black sm:text-2xl">
              {app.title}
            </h2>
            <p className="text-sm" style={{ color: "var(--tq-sub)" }}>
              {app.subtitle}
            </p>
          </div>
        </div>
        <p className="mt-5 text-[15px] leading-relaxed">{app.description}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {app.tags.map((t) => (
            <span
              key={t}
              className="rounded-full px-3 py-1 text-xs font-semibold"
              style={{ background: "var(--tq-glass)", border: "1px solid var(--tq-glass-border)" }}
            >
              #{t}
            </span>
          ))}
        </div>
        <div className="mt-7 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5"
            style={{ border: "1px solid var(--tq-glass-border)" }}
          >
            닫기
          </button>
          <Link
            href={app.route}
            className="flex-1 rounded-2xl px-4 py-3 text-center text-sm font-bold text-white transition-transform hover:scale-[1.02] active:scale-95"
            style={{
              background: "linear-gradient(135deg, var(--tq-blue), var(--tq-mint))",
              boxShadow: "0 10px 22px var(--tq-shadow)",
            }}
          >
            서비스 열기
          </Link>
        </div>
      </div>
    </div>
  );
}

/** 왼쪽 아래 용 → 오른쪽 아래 말로 날아가는 빛 궤적 */
function EnergyBeam({ w, h }: { w: number; h: number }) {
  const sx = w * 0.14;
  const sy = h * 0.72;
  const ex = w * 0.86;
  const ey = h * 0.7;
  const d = `M ${sx} ${sy} Q ${w * 0.5} ${h * 0.28} ${ex} ${ey}`;
  return (
    <svg className="pointer-events-none fixed inset-0 z-40" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <defs>
        <linearGradient id="tq-beam-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" style={{ stopColor: "var(--tq-blue)" }} />
          <stop offset="50%" stopColor="#5FC6A8" />
          <stop offset="100%" style={{ stopColor: "var(--tq-orange)" }} />
        </linearGradient>
        <filter id="tq-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d={d} pathLength={1} className={styles.beam} stroke="url(#tq-beam-grad)" strokeWidth={5} strokeLinecap="round" fill="none" filter="url(#tq-glow)" />
      <circle r="9" fill="#FFFFFF" filter="url(#tq-glow)">
        <animateMotion dur="1s" path={d} fill="freeze" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.4 0 0.2 1" />
      </circle>
      <circle cx={ex} cy={ey} r="26" className={styles.land} style={{ fill: "var(--tq-orange)" }} filter="url(#tq-glow)" />
    </svg>
  );
}

/** 앱 타일용 흰말 머리: 공식 2D 로고(design/brand-source/tidequus-logo-2d.png)의 흰말을 잘라 갈기 색만 바꾼 그림 */
function HorseHead({ variant, className }: { variant: HorseVariant; className?: string }) {
  return <Image src={`/brand/horse-head-${variant}.webp`} alt="" width={256} height={256} draggable={false} className={className} />;
}

/** 검색창 왼쪽 미니 용 (로고의 용 부분만 잘라낸 버전) */
function MiniDragon({ className }: { className?: string }) {
  const id = safeId(useId());
  return (
    <svg viewBox="0 4 60 60" className={className} aria-hidden>
      <defs>
        <linearGradient id={`d${id}`} x1="10" y1="15" x2="105" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5D87FF" />
          <stop offset="55%" stopColor="#2654FF" />
          <stop offset="100%" stopColor="#1B3AD1" />
        </linearGradient>
      </defs>
      <path d="M22 25 L12 8 L33 17 Z" fill="#9DB9FF" />
      <path d="M18 40 L4 35 L16 50 Z" fill="#9DB9FF" />
      <path d="M15 58 L2 58 L16 69 Z" fill="#9DB9FF" />
      <path
        d="M36 22 C45 22 50 30 52 38 C56 41 59 46 57 52 C55 58 47 60 40 58 C34 56 32 62 35 70 C40 82 58 88 80 80 L94 74 L90 64 L112 68 L101 89 L97 81 C70 98 37 97 22 76 C12 61 15 39 24 28 C28 24 32 22 36 22 Z"
        fill={`url(#d${id})`}
      />
      <path d="M31 36 Q37 33 42 39 Q36 42 31 36 Z" fill="#FFFFFF" />
      <circle cx="37.5" cy="37.5" r="2.1" fill="#091130" />
      <path d="M36 48 Q44 53 53 48" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/* ---------- 아이콘 ---------- */

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** Persona 타일에 마우스를 올리면 나타나는 반짝임 (타이타닉의 배와 같은 방식) */
function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M14 3l2.6 7.4L24 13l-7.4 2.6L14 23l-2.6-7.4L4 13l7.4-2.6z" fill="#FFE69A" stroke="#1B2A63" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M25 19l1.2 3.3 3.3 1.2-3.3 1.2L25 28l-1.2-3.3-3.3-1.2 3.3-1.2z" fill="#A894FF" stroke="#1B2A63" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function BoatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M4 20h24l-4 6H8z" fill="#FFFFFF" stroke="#1B2A63" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 4v15M16 5l9 13h-9z" fill="#FFF3E6" stroke="#1B2A63" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 8l-7 11h7z" fill="#FFB27A" stroke="#1B2A63" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
