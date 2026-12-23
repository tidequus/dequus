"use client";

import { Armchair, Compass, Hand, HelpCircle, MessagesSquare, Pin, Users } from "lucide-react";
import type { HqMe, HqOffice, HqOfficeDetail } from "@/lib/hq-api";
import { cn } from "@/lib/utils";
import { AcceptInvitation, MyCard } from "./hq-building";
import { HqCharacterView, HqMessage } from "./hq-common";
import { OfficialCharacter } from "./official-character";
import { useHqData } from "./use-hq-data";

// 1F 웰컴 라운지. 디자인 기준(외관 시안)의 크림·하늘색·나무 가구·구름 카펫·아치 창을 CSS/SVG로 옮겼다.
// 구성원 목록은 서버(/hq/offices/{key})가 허락한 공개 필드만 그린다. 아직 서버 기능이 없는 게시판·채팅·Q&A는
// 가짜 글을 만들지 않고 "준비 중"으로 표시한다.
export function HqLounge({ office, me, onMeChanged }: { office: HqOffice; me: HqMe; onMeChanged: () => void }) {
  const detail = useHqData<HqOfficeDetail>(`/offices/${encodeURIComponent(office.office_key)}`);

  return (
    <div className="space-y-5">
      <section
        aria-label="웰컴 데스크"
        className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-[#fffaf1] shadow-[0_18px_40px_rgba(90,70,160,0.12)] dark:border-white/10 dark:bg-card"
      >
        <LoungeBackdrop className="pointer-events-none absolute inset-0 size-full" />
        <div className="relative grid gap-5 p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:items-end">
          <div className="space-y-3 md:pb-6">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-bold text-[#5b6fb3] shadow-sm">
              <Hand aria-hidden="true" className="size-3.5" />
              WELCOME DESK
            </p>
            <h2 className="text-2xl font-black break-keep text-[#2a3566] sm:text-3xl dark:text-foreground">
              {me.display_name ? `${me.display_name}님, 어서 오세요!` : "TIDEQUUS 본사에 오신 것을 환영합니다!"}
            </h2>
            <p className="max-w-md text-sm break-keep text-[#56608a] dark:text-muted-foreground">
              용이와 마리가 안내를 도와드려요. 라운지에서 둘러보고 쉬어 가세요. 권한이 있는 층은 위쪽 층 버튼으로 이동할 수 있습니다.
            </p>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#56608a] dark:text-muted-foreground">
              <Users aria-hidden="true" className="size-3.5" />
              배정 {office.member_count ?? "-"}명 · 정원 {office.capacity ?? "제한 없음"} (외부인 {office.guest_capacity ?? "제한 없음"})
            </p>
          </div>
          <div className="relative">
            <div className="grid grid-cols-2 items-end gap-3 px-2">
              <OfficialCharacter which="yongi" caption="안내 데스크" priority />
              <OfficialCharacter which="mari" caption="환영 인사" priority />
            </div>
            {/* 나무 안내 데스크 */}
            <div aria-hidden="true" className="relative -mt-4 h-12 rounded-t-2xl rounded-b-lg bg-linear-to-b from-[#d9a877] to-[#b07c4f] shadow-[inset_0_3px_0_rgba(255,255,255,0.35)]">
              <div className="absolute inset-x-3 top-2 h-2 rounded-full bg-[#f4d8b4]/70" />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <section aria-label="대기·휴식 공간" className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
            <h3 className="flex items-center gap-2 text-lg font-black">
              <Armchair aria-hidden="true" className="size-5 text-[#b07c4f]" />
              대기·휴식 공간
            </h3>
            <CloudCarpet>
              {detail.error ? (
                <HqMessage tone="error">{detail.error}</HqMessage>
              ) : !detail.data ? (
                <p className="text-sm text-muted-foreground">라운지 구성원을 불러오는 중입니다…</p>
              ) : detail.data.members.length === 0 ? (
                <p className="text-sm text-[#56608a]">아직 라운지에 배정된 구성원이 없습니다.</p>
              ) : (
                <ul aria-label="라운지 구성원" className="flex flex-wrap justify-center gap-4">
                  {detail.data.members.map((member, index) => (
                    <li key={`${member.display_name}-${index}`} className="flex w-20 flex-col items-center gap-1 text-center">
                      <HqCharacterView
                        character={member.character}
                        label={`${member.display_name}의 캐릭터`}
                        className="size-16 rounded-2xl border-2 border-white shadow-sm"
                      />
                      <span className="w-full truncate text-xs font-bold">{member.display_name}</span>
                      {member.job_title && <span className="w-full truncate text-[10px] text-muted-foreground">{member.job_title}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CloudCarpet>
            <p className="text-xs text-muted-foreground break-keep">
              구성원 캐릭터는 공식 캐릭터에서 파생한 단순화 드래곤·말이며, 모양은 권한과 관계가 없습니다.
            </p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <ComingSoon icon={Pin} title="공지 게시판" text="본사 소식과 일정 안내가 올라올 자리입니다." />
            <ComingSoon icon={Users} title="자기소개·네트워킹" text="구성원이 자기소개를 남기고 서로 알아가는 공간입니다." />
            <ComingSoon icon={MessagesSquare} title="공개 채팅" text="라운지에 있는 사람들과 이야기를 나누는 공간입니다." />
            <ComingSoon icon={HelpCircle} title="Q&A" text="본사 이용에 대한 질문과 답변을 모으는 공간입니다." />
          </div>
        </div>

        <div className="space-y-5">
          {me.has_profile ? <MyCard me={me} onSaved={onMeChanged} /> : <AcceptInvitation onAccepted={onMeChanged} />}
          <VisitorGuide hasProfile={me.has_profile} />
        </div>
      </div>
    </div>
  );
}

function ComingSoon({ icon: Icon, title, text }: { icon: typeof Pin; title: string; text: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2 rounded-[1.5rem] border border-[#e9d9bb] bg-[#fffdf8]/90 p-4 dark:border-border dark:bg-card/85">
      <h3 className="flex items-center gap-2 font-black">
        <Icon aria-hidden="true" className="size-4 text-[#7fa6ec]" />
        {title}
        <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">준비 중</span>
      </h3>
      <p className="text-xs text-muted-foreground break-keep">{text} 서버 기능이 연결되면 열립니다.</p>
    </section>
  );
}

function VisitorGuide({ hasProfile }: { hasProfile: boolean }) {
  const steps = hasProfile
    ? ["위쪽 층 버튼에서 열린 층으로 이동합니다.", "자물쇠가 있는 층은 권한이 생기면 열립니다.", "권한이 필요하면 소속 관리자에게 요청해 주세요."]
    : ["지금은 라운지를 둘러볼 수 있습니다.", "초대 코드를 받으면 위 양식으로 구성원이 됩니다.", "구성원이 되면 배정된 층과 사무실이 열립니다."];
  return (
    <section aria-label="방문 안내" className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-lg font-black">
        <Compass aria-hidden="true" className="size-5 text-[#7fa6ec]" />
        방문 안내
      </h3>
      <ol className="space-y-2 text-sm">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-2">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#dcebff] text-[11px] font-black text-[#3a5aa8]">{index + 1}</span>
            <span className="break-keep">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 구름 모양 카펫 위에 구성원을 앉힌다 */
function CloudCarpet({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-[2.5rem] bg-[#eef5ff] px-4 py-7 dark:bg-secondary">
      <svg aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 -top-3 h-6 w-full text-[#eef5ff] dark:text-secondary">
        <path d="M0 40 Q20 0 60 22 Q90 -4 130 20 Q170 -2 210 20 Q250 -4 290 20 Q330 0 360 22 Q385 6 400 40 Z" fill="currentColor" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-3 h-6 w-full rotate-180 text-[#eef5ff] dark:text-secondary">
        <path d="M0 40 Q20 0 60 22 Q90 -4 130 20 Q170 -2 210 20 Q250 -4 290 20 Q330 0 360 22 Q385 6 400 40 Z" fill="currentColor" />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}

/** 라운지 벽: 아치 창 세 개와 하늘, 바닥 */
function LoungeBackdrop({ className }: { className?: string }) {
  const arches = [120, 400, 680];
  return (
    <svg aria-hidden="true" viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice" className={cn("opacity-90 dark:opacity-25", className)}>
      <defs>
        <linearGradient id="lounge-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9d0ff" />
          <stop offset="1" stopColor="#eaf3ff" />
        </linearGradient>
      </defs>
      <rect width="800" height="360" fill="#fffaf1" />
      {arches.map((x) => (
        <g key={x}>
          <path d={`M${x - 70} 300 V110 Q${x - 70} 30 ${x} 26 Q${x + 70} 30 ${x + 70} 110 V300 Z`} fill="url(#lounge-window)" stroke="#e7cf98" strokeWidth="6" />
          <line x1={x} y1="30" x2={x} y2="300" stroke="#ffffff" strokeWidth="4" opacity="0.8" />
          <line x1={x - 70} y1="150" x2={x + 70} y2="150" stroke="#ffffff" strokeWidth="4" opacity="0.8" />
          <ellipse cx={x - 20} cy="230" rx="40" ry="14" fill="#ffffff" opacity="0.9" />
          <ellipse cx={x + 24} cy="222" rx="30" ry="12" fill="#ffffff" opacity="0.9" />
        </g>
      ))}
      <rect y="300" width="800" height="60" fill="#f1e6d2" />
      <rect y="296" width="800" height="8" fill="#e9d9bb" />
    </svg>
  );
}
