import { useId, type CSSProperties } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import styles from "./plaza-hero.module.css";

/**
 * 홈 첫 화면의 구름나라 광장 장면.
 * - 배경 그림은 hq-plaza-wide-v4.webp(2136×1334): 공식 광장 그림(hq-plaza.webp, 원본은 그대로 둔다)을 가운데에 두고
 *   위로 하늘, 양옆으로 정원·하늘을 같은 그림의 조각으로 넓혀 멀리서 넓게 보이게 한 사본이다.
 *   광장 그림 부분에서는 오른쪽 아래 안내 상자 자리를 왼쪽과 대칭으로 다시 그렸고(화단·가로등·깃발),
 *   흰말 뒤로 삐져나온 용의 날개를 지웠다. v2: 지워졌던 용의 왼손을 원본에서 되살리고, 오른쪽 정원의 흐린 나무를
 *   왼쪽 정원의 나무로 다시 채웠으며, 오른쪽 큰 깃발 아래쪽의 1px 어긋남을 맞췄다.
 *   v3: 하늘은 원본 그대로 두고 나무만 나무 윤곽대로 붙였으며(잘린 나무·안개 제거), 흰 수국 생울타리를 가운데의 깨끗한 생울타리로 채웠다.
 *   v4: 오른쪽 화단 뒤 나무 띠의 줄기와 틈을 지워 나뭇잎만 보이게 했다.
 * - 그림은 화면 전체를 채우고, 공기층·비네트·약한 3D 기울기로 깊이를 더한다 (plaza-hero.module.css).
 * - 장식은 넓힌 그림 속 광장 자리(.plazaBox) 안에 광장 그림 좌표(%)로 놓는다.
 * - 그림 위에는 움직이는 장식만 얹고, 글자·버튼 같은 홈 콘텐츠는 tidequus-home.tsx가 그린다.
 */

const WIDE = { src: "/brand/hq-plaza-wide-v4.webp", width: 2136, height: 1334 };
/** 넓힌 그림 속 광장 그림(1536×1024)의 자리: 왼쪽 300px, 위 310px (plaza-hero.module.css의 .plazaBox와 같다) */
const PLAZA = { width: 1536, height: 1024 };
/** 가운데 용·흰말 조각상 부분만 잘라 낸 조각 (광장 그림 좌표 x 600~950, y 560~830). 숨쉬기 움직임에만 쓴다. */
const MASCOTS = { src: "/brand/hq-plaza-mascots-v3.webp", width: 350, height: 270 };

/** 광장 그림 좌표(px)를 .plazaBox 안의 위치(%)로 바꾼다 (넓힌 하늘은 음수 좌표) */
const at = (x: number, y: number): CSSProperties => ({
  left: `${(x / PLAZA.width) * 100}%`,
  top: `${(y / PLAZA.height) * 100}%`,
});

/** 반짝이는 별: 건물 꼭대기 별, 조각상 가운데 별, 하늘 두 곳 */
const TWINKLES = [
  { x: 768, y: 48, delay: "0s" },
  { x: 776, y: 744, delay: "1.7s" },
  { x: 318, y: 92, delay: "3.1s" },
  { x: 1262, y: 238, delay: "4.2s" },
];

/** 밤에 불이 켜지는 가로등 머리 */
const LAMPS = [
  { x: 100, y: 412, size: "7%" },
  { x: 392, y: 573, size: "4.2%" },
  { x: 1147, y: 585, size: "4%" },
  { x: 1423, y: 493, size: "6%" },
];

/** 밤에 앰버색으로 빛나는 창문과 입구 (가운데 큰 아치창, 입구 아치 셋, 양쪽 층 창문) */
const WINDOWS = [
  { x: 770, y: 404, w: "13%", h: "17%" },
  { x: 548, y: 650, w: "8%", h: "9%" },
  { x: 770, y: 640, w: "11%", h: "10%" },
  { x: 1000, y: 650, w: "8%", h: "9%" },
  { x: 460, y: 330, w: "9%", h: "6%" },
  { x: 1080, y: 330, w: "9%", h: "6%" },
  { x: 430, y: 480, w: "10%", h: "6%" },
  { x: 1110, y: 480, w: "10%", h: "6%" },
];

/** 밤하늘의 별 (광장 그림 속 하늘과, 위·양옆으로 넓힌 하늘) */
const STARS = [
  [120, 60], [420, 40], [560, 120], [980, 40], [1060, 150], [1350, 200], [1480, 330], [60, 260], [250, 300], [1180, 30],
  [-220, -230], [40, -150], [330, -260], [620, -190], [900, -270], [1180, -160], [1460, -240], [1720, -120], [-250, 120], [1760, 200],
];

/** 먼 하늘에 흘러가는 구름 (세로 위치, 한 번 지나가는 시간, 시작 위치를 정하는 음수 지연) */
const WISPS = [
  { top: "8%", duration: "130s", delay: "-30s", scale: 1 },
  { top: "22%", duration: "170s", delay: "-95s", scale: 0.7 },
];

export function PlazaHero({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="구름 위에 떠 있는 TIDEQUUS 본사 건물과 광장. 가운데에는 용과 흰말 조각상이 있다."
      className={cn(styles.scene, className)}
    >
      <div className={styles.stageFrame}>
        <div className={styles.stage}>
          <Image
            src={WIDE.src}
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            draggable={false}
            className={cn(styles.plaza, "object-cover select-none")}
          />
          <div className={styles.plazaBox}>
            <div id="tq-plaza-mascots" className={cn(styles.layer, styles.mascots)}>
              <Image src={MASCOTS.src} alt="" fill unoptimized sizes="25vw" draggable={false} className="select-none" />
            </div>
            <div className={cn(styles.layer, styles.shimmer)} />
          </div>
          <div className={cn(styles.layer, styles.dusk)} />
          <div className={styles.plazaBox}>
            <div className={cn(styles.layer, styles.sun)} />
            {WINDOWS.map((win) => (
              <div key={`${win.x}-${win.y}`} className={cn(styles.layer, styles.window)} style={{ ...at(win.x, win.y), width: win.w, height: win.h }} />
            ))}
            {LAMPS.map((lamp) => (
              <div key={`${lamp.x}-${lamp.y}`} className={cn(styles.layer, styles.lamp)} style={{ ...at(lamp.x, lamp.y), width: lamp.size }} />
            ))}
            {STARS.map(([x, y], index) => (
              <div key={`${x}-${y}`} className={cn(styles.layer, styles.star)} style={{ ...at(x, y), animationDelay: `${(index % 5) * 0.8}s` }} />
            ))}
            {TWINKLES.map((star) => (
              <div key={`${star.x}-${star.y}`} className={cn(styles.layer, styles.twinkle)} style={{ ...at(star.x, star.y), animationDelay: star.delay }} />
            ))}
          </div>
        </div>
      </div>

      <div className={cn(styles.layer, styles.air)} />
      <div className={cn(styles.layer, styles.vignette)} />

      <div className={cn(styles.layer, styles.far)}>
        {WISPS.map((wisp) => (
          <div key={wisp.top} className={styles.wisp} style={{ top: wisp.top, animationDuration: wisp.duration, animationDelay: wisp.delay }}>
            <div style={{ transform: `scale(${wisp.scale})`, aspectRatio: "400 / 200" }}>
              <Wisp />
            </div>
          </div>
        ))}
      </div>

      <div className={cn(styles.layer, styles.scrim)} />
    </div>
  );
}

/** 먼 하늘에 흐르는 작은 구름: 동그란 덩어리 [x, y, 반지름]를 겹쳐 만든다 */
const WISP_PUFFS: [number, number, number][] = [[90, 120, 46], [160, 92, 62], [240, 96, 56], [310, 124, 44], [200, 140, 50]];

function Wisp() {
  const gradientId = `tq-wisp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 400 200" className={styles.cloud}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f7f5ff" />
          <stop offset="100%" stopColor="#e4e1f6" />
        </linearGradient>
      </defs>
      <g fill={`url(#${gradientId})`}>
        <rect x="40" y="110" width="330" height="60" rx="30" />
        {WISP_PUFFS.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    </svg>
  );
}
