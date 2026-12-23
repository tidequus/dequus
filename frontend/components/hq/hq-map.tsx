"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Lock, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startGoogleLogin, type HqFloor, type HqMe } from "@/lib/hq-api";
import { SignOutButton } from "@/components/session-gate";
import { AcceptInvitation, MyCard } from "./hq-building";
import { FLOOR_ACCENTS } from "./hq-floor-style";
import { BUILDING_ART, BUILDING_FLOORS, boxStyle } from "./hq-layout";
import { FLOOR_ACCESS_NOTES, FLOOR_SIGNS, FLOOR_SUMMARIES, FLOOR_TITLES, HQ_FLOOR_NUMBERS, type HqRoleKey } from "./hq-types";
import { useHqData } from "./use-hq-data";

const LOGIN_NEXT = "/hq/map";
const TOP_DOWN = [...HQ_FLOOR_NUMBERS].reverse();
const TEAM_ROLES: HqRoleKey[] = ["department_manager", "team_leader", "team_member"];

/** 처음에 강조할 층: 본인이 들어갈 수 있는 라운지 (일반회원 2F, 팀원 3F, 그 밖에는 1F 공용 로비) */
function homeFloor(me: HqMe | null, isLocked: (floorNumber: number) => boolean): number | null {
  if (!me) return null;
  const roles = me.roles.map((role) => role.role_key);
  const preferred = roles.includes("education_member") ? [2, 1] : roles.some((role) => TEAM_ROLES.includes(role)) ? [3, 1] : [1];
  return preferred.find((floorNumber) => !isLocked(floorNumber)) ?? null;
}

// /hq/map: 건물 단면도. 잠금은 서버(/hq/floors) 판정 그대로 그린다. 비로그인이면 모든 층이 잠김으로 보인다.
// 화면에서 잠금을 보여 주는 것은 안내일 뿐이고, 층 안의 데이터는 서버가 매 요청 다시 권한을 확인한다.
export function HqMap() {
  const me = useHqData<HqMe>("/me");
  const floors = useHqData<{ items: HqFloor[] }>(me.data ? "/floors" : null);
  const lockedByServer = new Map((floors.data?.items ?? []).map((floor) => [floor.floor_number, floor.is_locked]));
  const isLocked = (floorNumber: number) => (me.data ? (lockedByServer.get(floorNumber) ?? true) : true);
  const highlight = floors.data ? homeFloor(me.data, isLocked) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/hq">
            <ArrowLeft aria-hidden="true" />
            본사 입구로
          </Link>
        </Button>
        <h1 className="text-2xl font-black sm:text-3xl">TIDEQUUS 본사</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-4">
          <BuildingArt isLocked={isLocked} highlight={highlight} signedIn={me.data !== null} />
          <FloorList isLocked={isLocked} highlight={highlight} signedIn={me.data !== null} />
        </div>
        <AccountPanel
          me={me.data}
          loading={me.loading}
          error={me.error ?? floors.error}
          onChanged={() => {
            me.reload();
            floors.reload();
          }}
        />
      </div>
    </div>
  );
}

type FloorStateProps = { isLocked: (floorNumber: number) => boolean; highlight: number | null; signedIn: boolean };

function floorLinkLabel(floorNumber: number, locked: boolean, signedIn: boolean): string {
  const state = locked ? (signedIn ? " (잠김)" : " (로그인 필요)") : "";
  return `${floorNumber}층 ${FLOOR_TITLES[floorNumber]}${state}`;
}

/**
 * 건물 그림. 그림 속 옛 층 이름표·영어 표지판은 layout.json 자리에 불투명한 HTML 명패를 겹쳐 완전히 가린다 (원본 그림은 그대로).
 * 키보드는 왼쪽 명패(5F → 1F)로 층을 고르고, 마우스는 층 그림 전체를 눌러도 된다.
 */
function BuildingArt({ isLocked, highlight, signedIn }: FloorStateProps) {
  return (
    <section
      aria-label="본사 건물 단면도"
      className="@container relative overflow-hidden rounded-[2rem] shadow-[0_24px_60px_rgba(90,80,170,0.18)] ring-1 ring-white/70 dark:shadow-[0_24px_60px_rgba(0,30,30,0.45)] dark:ring-white/10"
    >
      <Image
        src={BUILDING_ART.src}
        alt="TIDEQUUS 본사 5층 건물 단면도"
        width={BUILDING_ART.width}
        height={BUILDING_ART.height}
        priority
        sizes="(min-width: 80rem) 56rem, 100vw"
        className="block h-auto w-full"
      />
      <nav aria-label="층 선택 (건물 그림)">
        {TOP_DOWN.map((floorNumber) => {
          const boxes = BUILDING_FLOORS[floorNumber];
          const locked = isLocked(floorNumber);
          const isHome = highlight === floorNumber;
          const accent = FLOOR_ACCENTS[floorNumber];
          const sign = FLOOR_SIGNS[floorNumber];
          return (
            <div key={floorNumber}>
              {/* 층 그림 전체를 누르는 영역 (키보드는 아래 명패를 쓰므로 탭 순서에서 뺀다) */}
              <Link
                href={`/hq/${floorNumber}`}
                tabIndex={-1}
                aria-hidden="true"
                className={cn(
                  "absolute rounded-[1.2cqw] transition-colors hover:bg-white/15 hover:ring-[0.3cqw] hover:ring-white/90",
                  isHome && "ring-[0.35cqw] ring-primary motion-safe:animate-pulse",
                )}
                style={boxStyle(boxes.click_box)}
              />
              {sign && boxes.sign_box && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute flex items-center justify-center gap-[0.5cqw] rounded-[0.8cqw] border-[0.2cqw] border-white/80 bg-[#2b3157] px-[0.5cqw] text-center leading-tight font-black text-white shadow-md"
                  style={{ ...boxStyle(boxes.sign_box, 0.4), fontSize: "1.05cqw" }}
                >
                  <Lock className="size-[1.3cqw] shrink-0" />
                  <span className="break-keep">{sign}</span>
                </div>
              )}
              {/* 새 층 이름표: 그림 속 옛 이름표 자리를 불투명하게 덮는다 */}
              <Link
                href={`/hq/${floorNumber}`}
                aria-label={floorLinkLabel(floorNumber, locked, signedIn)}
                className={cn(
                  "absolute z-10 flex flex-col justify-center gap-[0.3cqw] rounded-[1.1cqw] border-[0.25cqw] bg-card px-[0.8cqw] text-card-foreground shadow-md transition-transform hover:translate-x-[0.3cqw] focus-visible:ring-[0.45cqw] focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-x-0",
                  isHome && "ring-[0.35cqw] ring-primary",
                )}
                style={{ ...boxStyle(boxes.label_box, 0.5), borderColor: accent }}
              >
                <span className="flex items-center gap-[0.5cqw]">
                  <span className="rounded-full px-[0.6cqw] font-black text-slate-900" style={{ backgroundColor: accent, fontSize: "1.15cqw" }}>
                    {floorNumber}F
                  </span>
                  {locked && <Lock aria-hidden="true" className="size-[1.25cqw] text-muted-foreground" />}
                </span>
                <span className="leading-tight font-black break-keep" style={{ fontSize: "1.3cqw" }}>
                  {FLOOR_TITLES[floorNumber]}
                </span>
                <span className="leading-tight font-semibold break-keep text-muted-foreground" style={{ fontSize: "0.9cqw" }}>
                  {FLOOR_ACCESS_NOTES[floorNumber]}
                </span>
              </Link>
            </div>
          );
        })}
      </nav>
    </section>
  );
}

/** 그림 아래 층 목록 (휴대폰에서는 그림 속 글자가 작으므로 이 큰 버튼으로 고른다) */
function FloorList({ isLocked, highlight, signedIn }: FloorStateProps) {
  return (
    <nav aria-label="층 목록" className="grid gap-2 sm:grid-cols-5">
      {TOP_DOWN.map((floorNumber) => {
        const locked = isLocked(floorNumber);
        const isHome = highlight === floorNumber;
        return (
          <Link
            key={floorNumber}
            href={`/hq/${floorNumber}`}
            aria-label={floorLinkLabel(floorNumber, locked, signedIn)}
            className={cn(
              "flex min-h-16 items-center gap-3 rounded-2xl border-2 bg-card/90 px-4 py-3 transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none sm:flex-col sm:items-start sm:gap-1 sm:px-3",
              locked && "text-muted-foreground",
              isHome && "ring-3 ring-primary/60",
            )}
            style={{ borderColor: `color-mix(in oklch, ${FLOOR_ACCENTS[floorNumber]} ${locked ? 30 : 70}%, transparent)` }}
          >
            <span className="flex items-center gap-1.5 text-lg font-black">
              {floorNumber}F
              {locked ? <Lock aria-hidden="true" className="size-4" /> : <ChevronRight aria-hidden="true" className="size-4 sm:hidden" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold break-keep">{FLOOR_TITLES[floorNumber]}</span>
              <span className="block text-xs break-keep">
                {locked ? (signedIn ? "들어갈 권한이 없습니다" : "로그인 후 확인") : FLOOR_SUMMARIES[floorNumber]}
              </span>
              {isHome && <span className="mt-1 inline-block rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">내 라운지</span>}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

type AccountPanelProps = { me: HqMe | null; loading: boolean; error: string | null; onChanged: () => void };

/** 내 정보·초대 코드 입력·캐릭터 고르기 (예전 1F 라운지에서 옮겨 왔다) */
function AccountPanel({ me, loading, error, onChanged }: AccountPanelProps) {
  return (
    <aside aria-label="내 정보" className="order-first space-y-4 rounded-[2rem] lg:order-none border border-white/80 bg-white/80 p-5 shadow-[0_18px_40px_rgba(90,70,160,0.14)] backdrop-blur-md dark:border-white/10 dark:bg-card/90">
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          로그인 상태를 확인하는 중입니다…
        </p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : me ? (
        <>
          <SignOutRow />
          {me.has_profile ? <MyCard me={me} onSaved={onChanged} /> : <AcceptInvitation onAccepted={onChanged} />}
        </>
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-black break-keep">로그인하면 들어갈 수 있는 층이 열립니다</h2>
          <Button type="button" size="lg" className="h-12 w-full rounded-2xl text-base font-black" onClick={() => startGoogleLogin(LOGIN_NEXT)}>
            <LogIn aria-hidden="true" />
            Google로 로그인
          </Button>
          <Button asChild variant="outline" size="lg" className="h-12 w-full rounded-2xl text-base font-bold">
            <Link href={`/login?next=${encodeURIComponent(LOGIN_NEXT)}`}>이메일로 로그인</Link>
          </Button>
        </div>
      )}
    </aside>
  );
}

function SignOutRow() {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-lg font-black">내 정보</h2>
      <SignOutButton />
    </div>
  );
}
