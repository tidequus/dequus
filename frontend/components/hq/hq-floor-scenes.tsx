"use client";

import Link from "next/link";
import { ArrowRight, BookUser, Check, Database, Lock, ShieldCheck, X } from "lucide-react";
import type { HqMe, HqMember, HqOffice, HqOfficeDetail, HqOfficeList } from "@/lib/hq-api";
import { findAgent } from "@/components/admin-office/agents";
import { HqCharacterView, HqMessage, HqNameTag, nameTagColor } from "./hq-common";
import { NAME_TAG_COLORS, type OfficeType } from "./hq-types";
import { OfficialCharacter, type OfficialArt } from "./official-character";
import { useHqData } from "./use-hq-data";
import { FLOOR2_PLAN, FLOOR3_PLAN, FLOOR4_PLAN, FLOOR5_PLAN, type FloorPlan } from "./walk/floor-plan";
import { HqWalkRoom, type WalkSpot } from "./walk/hq-walk-room";

// 2~5층 장면. 구성원·자리 정보는 서버(/hq/offices/{key})가 허락한 공개 필드만 그린다 (이메일 없음).

const SEAT_OFFICE: Record<number, { office_type: OfficeType; name: string }> = {
  2: { office_type: "collaboration_room", name: "회원 라운지" },
  3: { office_type: "project", name: "팀 작업장" },
};

/** 2F 회원 라운지 · 3F 팀 작업장: 사무실 구성원을 자리 격자에 앉힌다. 작은 화면에서는 목록으로 바꾼다. */
export function MemberSeats({ floorNumber, list, me }: { floorNumber: 2 | 3; list: HqOfficeList; me: HqMe }) {
  const target = SEAT_OFFICE[floorNumber];
  const office = list.items.find((item) => item.office_type === target.office_type && item.is_active) ?? null;

  if (!office) {
    return <HqMessage>아직 {target.name} 사무실이 만들어지지 않았습니다. 사무실이 생기면 구성원 자리가 여기에 표시됩니다.</HqMessage>;
  }
  if (office.is_locked) {
    return (
      <HqMessage>
        <Lock aria-hidden="true" className="mr-1 inline size-4" />
        {office.name}에 들어갈 권한이 없습니다.
      </HqMessage>
    );
  }
  return <SeatGrid office={office} floorNumber={floorNumber} me={me} />;
}

/** 걷는 방에 구성원을 자리 순서대로 앉힌다. 나는 걸어 다니므로 자리에서 뺀다. 자리보다 많은 회원은 목록에만 보인다. */
function seatSpots(plan: FloorPlan, members: HqMember[], withOwnerSeat: boolean): WalkSpot[] {
  const spots: WalkSpot[] = members
    .filter((member) => !member.is_me)
    .slice(0, plan.seats?.length ?? 0)
    .map((member, index) => ({
      key: `seat-${index}`,
      cell: (plan.seats ?? [])[index],
      name: member.character_name,
      tagColor: nameTagColor(member.character),
      figure: { kind: "member", character: member.character },
    }));
  if (withOwnerSeat && plan.ownerSeat) {
    spots.push({ key: "owner", cell: plan.ownerSeat, name: "용이", tagColor: NAME_TAG_COLORS.sky, figure: { kind: "official", art: { which: "yongi", pose: "front" } } });
  }
  return spots;
}

function SeatGrid({ office, floorNumber, me }: { office: HqOffice; floorNumber: 2 | 3; me: HqMe }) {
  const withOwnerSeat = floorNumber === 3;
  const isOwner = me.roles.some((role) => role.role_key === "owner");
  const plan = floorNumber === 2 ? FLOOR2_PLAN : FLOOR3_PLAN;
  const detail = useHqData<HqOfficeDetail>(`/offices/${encodeURIComponent(office.office_key)}`);
  if (detail.error) return <HqMessage tone="error">{detail.error}</HqMessage>;
  if (!detail.data) return <HqMessage>구성원을 불러오는 중입니다…</HqMessage>;

  const members = detail.data.members;
  // 3F 정원 5명 = 오너 1명(사무실 배정 없음) + 팀원 4명. 오너 본인이 보고 있으면 용이는 걸어 다닌다.
  const spots = seatSpots(plan, members, withOwnerSeat && !isOwner);

  return (
    <section aria-label={`${office.name} 자리`} className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-black">{office.name}</h2>
        <p className="text-sm font-semibold text-muted-foreground">
          {withOwnerSeat ? `오너 1명 + 팀원 ${members.length}명` : `회원 ${members.length}명`} · 정원 {office.capacity ?? "제한 없음"}
        </p>
      </div>

      <HqWalkRoom
        label={`${floorNumber}층 ${office.name}`}
        plan={plan}
        character={me.character}
        isOwner={isOwner}
        nameTag={isOwner ? "용이" : (me.character_name ?? "나")}
        tagColor={isOwner ? NAME_TAG_COLORS.sky : nameTagColor(me.character)}
        spots={spots}
      />

      {/* 작은 화면: 목록 */}
      <ul aria-label="구성원 목록" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {withOwnerSeat && (
          <SeatRow name="용이" detail="오너" color={NAME_TAG_COLORS.sky}>
            <OfficialCharacter art={{ which: "yongi", pose: "front" }} className="size-12 shrink-0" />
          </SeatRow>
        )}
        {members.map((member, index) => (
          <SeatRow key={`${member.character_name}-${index}`} name={member.is_me ? `${member.character_name} (나)` : member.character_name} color={nameTagColor(member.character)} detail={member.job_title}>
            <HqCharacterView character={member.character} label={`${member.character_name}의 캐릭터`} className="size-12 shrink-0" />
          </SeatRow>
        ))}
        {members.length === 0 && !withOwnerSeat && <li className="text-sm text-muted-foreground">아직 배정된 구성원이 없습니다.</li>}
      </ul>
    </section>
  );
}

function SeatRow({ name, color, detail, children }: { name: string; color: string; detail?: string | null; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border-2 bg-card p-2" style={{ borderColor: color }}>
      {children}
      <span className="min-w-0">
        <span className="block truncate font-black">{name}</span>
        {detail && <span className="block truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
    </li>
  );
}

type AgentSeatProps = { href: string; art: OfficialArt; name: string; role: string; note: string };

/** 에이전트 자리 하나. 누르면 그 에이전트의 기존 화면이 열린다 (그 화면도 서버가 오너인지 다시 확인한다). */
function AgentSeat({ href, art, name, role, note }: AgentSeatProps) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-2 rounded-3xl border border-border bg-card p-4 text-center transition-colors hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
    >
      <OfficialCharacter art={art} className="w-full max-w-32 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
      <HqNameTag name={name} color={NAME_TAG_COLORS.lavender} />
      <span className="text-sm font-bold">{role}</span>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {note}
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </span>
    </Link>
  );
}

const MAIL_AI_DESIGN: { action: string; allowed: boolean; note: string }[] = [
  { action: "메일 읽기", allowed: true, note: "받은 메일을 읽고 요약" },
  { action: "정리", allowed: true, note: "분류·표시" },
  { action: "초안 작성", allowed: true, note: "답장 초안만 저장" },
  { action: "발송", allowed: false, note: "오너가 초안을 확인하고 승인해야 보냄" },
];

/** 4F 메일 · AI 에이전트실. 메일·주소록·페르소나·에이전트 화면은 오너 전용이라 오너에게만 자리를 보여 준다. */
export function AgentRoom({ me }: { me: HqMe }) {
  const isOwner = me.roles.some((role) => role.role_key === "owner");
  const myTag = isOwner ? "용이" : (me.character_name ?? "나");
  const myTagColor = isOwner ? NAME_TAG_COLORS.sky : nameTagColor(me.character);

  if (!me.can_access_admin) {
    return (
      <div className="space-y-4">
        <HqWalkRoom label="4층 메일 · AI 에이전트실" plan={FLOOR4_PLAN} character={me.character} isOwner={isOwner} nameTag={myTag} tagColor={myTagColor} />
        <section className="flex items-center gap-3 rounded-3xl border border-border bg-card/80 p-5">
          <Lock aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
          <p className="text-sm break-keep">
            <span className="font-black">AI 에이전트실은 오너 전용입니다.</span> 메일 내용과 에이전트 화면은 오너만 볼 수 있습니다. 아래 관리 기능은 권한 범위 안에서 쓸 수 있습니다.
          </p>
        </section>
      </div>
    );
  }

  const mailManager = findAgent("mail_manager");
  const personaManager = findAgent("persona_manager");
  const spots: WalkSpot[] = [
    ...(mailManager
      ? [{ key: "mail", cell: { x: 3, y: 2 }, name: mailManager.nickname ?? mailManager.role, tagColor: NAME_TAG_COLORS.lavender, figure: { kind: "official", art: { which: "mari", pose: "front" } }, href: mailManager.route, note: "메일 화면 열기" } satisfies WalkSpot]
      : []),
    ...(personaManager
      ? [{ key: "persona", cell: { x: 9, y: 2 }, name: personaManager.nickname ?? personaManager.role, tagColor: NAME_TAG_COLORS.lavender, figure: { kind: "official", art: { which: "mari", pose: "front34" } }, href: personaManager.route, note: "페르소나 화면 열기" } satisfies WalkSpot]
      : []),
    { key: "agents", cell: { x: 6, y: 6 }, name: "에이전트들", tagColor: NAME_TAG_COLORS.lavender, figure: { kind: "official", art: { which: "mari", pose: "side" } }, href: "/admin", note: "기존 사무실 열기" },
    { key: "address_book", cell: { x: 13, y: 2 }, name: "주소록", tagColor: NAME_TAG_COLORS.lavender, figure: { kind: "address_book" }, href: "/admin/mail/address-book", note: "주소록 열기" },
  ];

  return (
    <section aria-label="AI 에이전트실" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <h2 className="text-lg font-black">AI 에이전트실</h2>
      <HqWalkRoom label="4층 메일 · AI 에이전트실" plan={FLOOR4_PLAN} character={me.character} isOwner={isOwner} nameTag={myTag} tagColor={myTagColor} spots={spots} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {mailManager && (
          <AgentSeat href={mailManager.route} art={{ which: "mari", pose: "front" }} name={mailManager.nickname ?? mailManager.role} role={mailManager.role} note="메일 화면 열기" />
        )}
        {personaManager && (
          <AgentSeat
            href={personaManager.route}
            art={{ which: "mari", pose: "front34" }}
            name={personaManager.nickname ?? personaManager.role}
            role={personaManager.role}
            note="페르소나 화면 열기"
          />
        )}
        <AgentSeat href="/admin" art={{ which: "mari", pose: "side" }} name="에이전트들" role="AI 에이전트 사무실" note="기존 사무실 열기" />
        <Link
          href="/admin/mail/address-book"
          className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-ring/60 bg-card p-4 text-center transition-colors hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <BookUser aria-hidden="true" className="size-10 text-primary" />
          <span className="font-black">주소록</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            주소록 열기
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </span>
        </Link>
      </div>

      <div className="space-y-2 rounded-2xl border border-border bg-background/60 p-4">
        <h3 className="flex items-center gap-2 font-black">
          <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
          메일 관리자 AI 권한 (설계안)
        </h3>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {MAIL_AI_DESIGN.map((item) => (
            <li key={item.action} className="flex items-start gap-2 text-sm">
              {item.allowed ? (
                <Check aria-label="허용" className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <X aria-label="오너 승인 필요" className="mt-0.5 size-4 shrink-0 text-destructive" />
              )}
              <span>
                <span className="font-bold">{item.action}</span> <span className="text-muted-foreground">— {item.note}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground break-keep">
          아직 설계만 있고 AI는 실행되지 않습니다. AI에게 오너의 로그인 토큰을 주지 않으며, AI는 오너가 배정한 자기 권한만큼만 일합니다.
        </p>
      </div>
    </section>
  );
}

/** 5F 총괄 · 데이터 보안실: 오너(나)와 총괄 에이전트는 공식 캐릭터 용이. 데이터·보안 자료는 권한 확인 후 API로만 내려준다. */
export function OwnerSuite({ me }: { me: HqMe }) {
  const orchestrator = findAgent("orchestrator");
  const isOwner = me.roles.some((role) => role.role_key === "owner");
  const spots: WalkSpot[] =
    orchestrator && me.can_access_admin
      ? [{ key: "orchestrator", cell: { x: 7, y: 2 }, name: orchestrator.nickname ?? orchestrator.role, tagColor: NAME_TAG_COLORS.lavender, figure: { kind: "official", art: { which: "yongi", pose: "front34" } }, href: orchestrator.route, note: "총괄 화면 열기" }]
      : [];
  return (
    <section aria-label="총괄 · 데이터 보안실" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <HqWalkRoom
        label="5층 총괄 · 데이터 보안실"
        plan={FLOOR5_PLAN}
        character={me.character}
        isOwner={isOwner}
        nameTag={isOwner ? "용이" : (me.character_name ?? "나")}
        tagColor={isOwner ? NAME_TAG_COLORS.sky : nameTagColor(me.character)}
        spots={spots}
      />
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-background/60 p-4">
        <Database aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <p className="text-sm break-keep">
          <span className="font-black">데이터 · 보안 자료</span>
          <span className="block text-muted-foreground">자료는 서버가 오너인지 확인한 뒤 API로만 내려줍니다. 아직 연결된 자료가 없습니다.</span>
        </p>
      </div>
    </section>
  );
}
