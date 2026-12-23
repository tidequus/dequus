"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Building2, ChevronRight, Cloud, Heart, Lock, LogIn, LogOut, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startGoogleLogin, type HqFloor, type HqMe, type HqOfficeList } from "@/lib/hq-api";
import { useSignOut } from "@/components/session-gate";
import { HqCharacterView } from "./hq-common";
import { ART_HEIGHT, ART_WIDTH, FLOOR_HEIGHT, HqExteriorArt, floorTop } from "./hq-exterior-art";
import { FLOOR_ACCENTS } from "./hq-floor-style";
import { FLOOR_SUMMARIES, FLOOR_TITLES, HQ_FLOOR_NUMBERS, ROLE_LABELS } from "./hq-types";
import { OfficialCharacter } from "./official-character";
import { useHqData } from "./use-hq-data";

// 그림 좌표(viewBox) → 겹침 위치(%)
const pctX = (x: number) => `${(x / ART_WIDTH) * 100}%`;
const pctY = (y: number) => `${(y / ART_HEIGHT) * 100}%`;

// 로그인 뒤 돌아올 곳: 본사 첫 화면(외관 + 웰컴 라운지)
const LOGIN_NEXT = "/hq";

// /hq: 본사 외관. 비로그인 방문자에게는 공개 정보(건물·층 이름·회사 소개)만 보여 주고,
// 로그인하면 서버(/hq/me, /hq/floors)가 판정한 권한으로 층 잠금을 표시한다.
export function HqExterior() {
  const me = useHqData<HqMe>("/me");
  const floors = useHqData<{ items: HqFloor[] }>(me.data ? "/floors" : null);
  const lockedByServer = new Map((floors.data?.items ?? []).map((floor) => [floor.floor_number, floor.is_locked]));
  const isSignedIn = me.data !== null;
  const isLocked = (floorNumber: number) => (isSignedIn ? (lockedByServer.get(floorNumber) ?? true) : true);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section aria-label="TIDEQUUS 본사 외관" className="@container relative overflow-hidden rounded-[2rem] shadow-[0_24px_60px_rgba(90,80,170,0.18)] ring-1 ring-white/70">
          <HqExteriorArt className="block h-auto w-full" />

          {/* 중앙 탑 엠블럼: 공식 로고 심볼 + HTML 글자 */}
          <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: pctX(600), top: pctY(178), width: pctX(84) }}>
            <Image src="/brand/tidequus-symbol-2d.webp" alt="TIDEQUUS 로고" width={498} height={384} priority className="h-auto w-full" />
          </div>
          <p
            className="absolute -translate-x-1/2 font-[family-name:var(--font-wordmark)] tracking-tight whitespace-nowrap text-[#1c2a6b] [text-shadow:0_2px_0_#fff]"
            style={{ left: pctX(600), top: pctY(236), fontSize: "2.6cqw" }}
          >
            TIDEQUUS
          </p>

          {/* 분수 앞 공식 캐릭터 */}
          <div className="absolute flex items-end gap-[1.2cqw]" style={{ left: pctX(486), top: pctY(574), width: pctX(228) }}>
            <OfficialCharacter which="yongi" className="w-1/2" imageClassName="rounded-[1.4cqw]" priority />
            <OfficialCharacter which="mari" className="w-1/2" imageClassName="rounded-[1.4cqw]" priority />
          </div>

          {/* 층 선택 (그림 위 실제 링크). 좁은 화면에서는 글자가 너무 작아 숨기고, 오른쪽(아래) 층 목록을 쓴다. */}
          <nav aria-label="층 선택" className="absolute inset-0">
            {HQ_FLOOR_NUMBERS.map((floorNumber) => {
              const locked = isLocked(floorNumber);
              return (
                <Link
                  key={floorNumber}
                  href={`/hq/${floorNumber}`}
                  aria-label={`${floorNumber}층 ${FLOOR_TITLES[floorNumber]}${locked ? " (잠김)" : ""}`}
                  className="group absolute hidden items-center focus-visible:outline-none @[36rem]:flex"
                  style={{ left: pctX(8), top: pctY(floorTop(floorNumber) + 18), height: pctY(FLOOR_HEIGHT - 36) }}
                >
                  <span
                    className={cn(
                      "flex items-center gap-1 rounded-full border-2 bg-white/90 px-[1cqw] py-[0.35cqw] font-black whitespace-nowrap shadow-sm transition-transform group-hover:translate-x-1 group-focus-visible:ring-3 group-focus-visible:ring-ring/60",
                      locked ? "text-slate-500" : "text-slate-800",
                    )}
                    style={{ borderColor: FLOOR_ACCENTS[floorNumber], fontSize: "1.25cqw" }}
                  >
                    {floorNumber}F <span className="hidden font-bold @[44rem]:inline">{FLOOR_TITLES[floorNumber]}</span>
                    {locked && <Lock aria-hidden="true" className="size-[1.2cqw]" />}
                  </span>
                </Link>
              );
            })}
          </nav>
        </section>

        <EntrancePanel me={me.data} loading={me.loading} error={me.error} isLocked={isLocked} />
      </div>
      {me.data && !isLocked(1) && <LoungePreview me={me.data} />}
    </div>
  );
}

/** 로그인한 사람에게 첫 화면에서 1F 웰컴 라운지를 미리 보여 준다 (서버가 허락한 공개 필드만) */
function LoungePreview({ me }: { me: HqMe }) {
  const offices = useHqData<HqOfficeList>("/floors/1/offices");
  const lounge = offices.data?.items.find((office) => office.office_type === "lounge") ?? null;
  return (
    <section
      aria-label="1F 웰컴 라운지 미리보기"
      className="flex flex-col gap-4 rounded-[2rem] border border-white/80 bg-[#fffaf1]/95 p-5 text-[#2a3566] shadow-[0_18px_40px_rgba(90,70,160,0.12)] sm:flex-row sm:items-center dark:border-white/10 dark:bg-card dark:text-foreground"
    >
      <div className="grid w-40 shrink-0 grid-cols-2 gap-2 self-center">
        <OfficialCharacter which="yongi" />
        <OfficialCharacter which="mari" />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs font-bold tracking-widest text-[#5b6fb3] dark:text-muted-foreground">1F WELCOME LOUNGE</p>
        <h2 className="text-xl font-black break-keep">{me.display_name ? `${me.display_name}님, 웰컴 라운지로 오세요!` : "웰컴 라운지에서 본사 둘러보기를 시작하세요"}</h2>
        {offices.error ? (
          <p role="alert" className="text-sm text-destructive">
            {offices.error}
          </p>
        ) : !lounge ? (
          <p className="text-sm text-muted-foreground">라운지 정보를 불러오는 중입니다…</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {lounge.member_preview.length > 0 && (
              <span className="flex -space-x-3">
                {lounge.member_preview.map((member, index) => (
                  <HqCharacterView
                    key={`${member.display_name}-${index}`}
                    character={member.character}
                    label={`${member.display_name}의 캐릭터`}
                    className="size-10 rounded-full border-2 border-white"
                  />
                ))}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Users aria-hidden="true" className="size-3.5" />
              배정 {lounge.member_count ?? "-"}명
            </span>
          </div>
        )}
      </div>
      <Button asChild size="lg" className="h-12 rounded-2xl text-base font-black">
        <Link href="/hq/1">
          라운지 입장
          <ChevronRight aria-hidden="true" />
        </Link>
      </Button>
    </section>
  );
}

type EntrancePanelProps = {
  me: HqMe | null;
  loading: boolean;
  error: string | null;
  isLocked: (floorNumber: number) => boolean;
};

function EntrancePanel({ me, loading, error, isLocked }: EntrancePanelProps) {
  return (
    <aside className="space-y-4 rounded-[2rem] border border-white/80 bg-white/80 p-5 shadow-[0_18px_40px_rgba(90,70,160,0.14)] backdrop-blur-md dark:border-white/10 dark:bg-card/90">
      <div className="flex items-center gap-2">
        <Image src="/brand/tidequus-symbol-2d.webp" alt="" width={498} height={384} className="h-10 w-auto" />
        <span className="font-[family-name:var(--font-wordmark)] text-2xl tracking-tight text-[#1c2a6b] dark:text-foreground">TIDEQUUS</span>
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-black break-keep">TIDEQUUS 본사에 오신 것을 환영합니다!</h1>
        <p className="text-sm text-muted-foreground break-keep">
          구름 위에 지어진 TIDEQUUS의 가상 본사입니다. 구성원과 캐릭터가 함께 배우고 일하는 5층 규모의 디지털 오피스예요.
        </p>
        <ul className="space-y-1.5 text-sm font-semibold">
          <li className="flex items-center gap-2">
            <Building2 aria-hidden="true" className="size-4 text-[#7fa6ec]" />
            5층 규모의 스마트 오피스
          </li>
          <li className="flex items-center gap-2">
            <Cloud aria-hidden="true" className="size-4 text-[#7fa6ec]" />
            꿈을 이루는 협업 공간
          </li>
          <li className="flex items-center gap-2">
            <Heart aria-hidden="true" className="size-4 text-[#7fa6ec]" />
            함께 성장하는 커뮤니티
          </li>
        </ul>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">로그인 상태를 확인하는 중입니다…</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : me ? (
        <AccountBox me={me} />
      ) : (
        <div className="space-y-2">
          <Button type="button" size="lg" className="h-12 w-full rounded-2xl text-base font-black" onClick={() => startGoogleLogin(LOGIN_NEXT)}>
            <LogIn aria-hidden="true" />
            Google로 로그인하고 입장하기
          </Button>
          <p className="text-xs text-muted-foreground break-keep">
            로그인하면 이 화면으로 돌아와 1층 웰컴 라운지부터 이용할 수 있습니다.{" "}
            <Link href={`/login?next=${LOGIN_NEXT}`} className="underline underline-offset-2">
              다른 방법으로 로그인
            </Link>
          </p>
        </div>
      )}

      <nav aria-label="층 목록" className="space-y-1.5">
        {[...HQ_FLOOR_NUMBERS].reverse().map((floorNumber) => {
          const locked = isLocked(floorNumber);
          return (
            <Link
              key={floorNumber}
              href={`/hq/${floorNumber}`}
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-card/80 px-3 py-2 transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
                locked && "text-muted-foreground",
              )}
              style={{ borderColor: `color-mix(in oklch, ${FLOOR_ACCENTS[floorNumber]} ${locked ? 25 : 55}%, transparent)` }}
            >
              <span className="w-7 text-sm font-black">{floorNumber}F</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{FLOOR_TITLES[floorNumber]}</span>
                <span className="block truncate text-[11px]">{locked ? (me ? "접근 권한이 없습니다" : "로그인 후 확인") : FLOOR_SUMMARIES[floorNumber]}</span>
              </span>
              {locked ? <Lock aria-hidden="true" className="size-4 shrink-0" /> : <ChevronRight aria-hidden="true" className="size-4 shrink-0" />}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

function AccountBox({ me }: { me: HqMe }) {
  const signOutEverywhere = useSignOut();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    await signOutEverywhere();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card/80 p-3">
        <HqCharacterView character={me.character} label="내 캐릭터" className="size-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-black">{me.display_name ?? "새 방문자"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {me.roles.length ? me.roles.map((role) => ROLE_LABELS[role.role_key]).join(" · ") : "라운지 방문자"}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={signOut} disabled={signingOut} aria-label="로그아웃" title="로그아웃">
          <LogOut aria-hidden="true" />
        </Button>
      </div>
      <Button asChild size="lg" className="h-12 w-full rounded-2xl text-base font-black">
        <Link href="/hq/1">
          가상 본사 입장하기
          <ChevronRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
