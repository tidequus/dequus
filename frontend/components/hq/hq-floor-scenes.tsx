"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookUser, Check, Lock, ShieldCheck, X } from "lucide-react";
import { type HqCharacter, type HqMe, type HqOffice, type HqOfficeDetail, type HqOfficeList, type OfficeMember } from "@/lib/hq-api";
import { findAgent } from "@/components/admin-office/agents";
import { HqCharacterView, HqMessage, HqNameTag, nameTagColor, toSimplifiedSpec } from "./hq-common";
import { DEFAULT_CHARACTER, NAME_TAG_COLORS, type OfficeType } from "./hq-types";
import { OfficialCharacter, type OfficialArt } from "./official-character";
import { useHqData } from "./use-hq-data";
import { AgentStudioPanel } from "./agent-studio-panel";
import { ExecutiveSecurityPanel } from "./executive-security-panel";
import { HqOfficeRoom } from "./office/hq-office-room";
import { useOfficeSync } from "./office/use-office-sync";
import type { OfficePerson, OfficeSprite, OfficeVisitor } from "./office/office-engine";
import type { FloorNumber } from "./office/office-floors";
import { TeamChat, TeamHqStatus, TeamOwnerControls } from "./office/team-hq-panel";
import { TeamMaterials } from "./office/team-materials";

// 2~5층 장면. 구성원·자리 정보는 서버(/hq/offices/{key})가 허락한 공개 필드만 그린다 (이메일 없음).

const SEAT_OFFICE: Record<number, { office_type: OfficeType; name: string }> = {
  2: { office_type: "collaboration_room", name: "회원 라운지" },
  3: { office_type: "project", name: "팀 작업장" },
};

export const OFFICE_ASSET_BASE = "/hq/v1/office";

/** 1F 공용 로비: 내 캐릭터와 안내 캐릭터 마리 */
export function LobbyBackdrop({ me }: { me: HqMe }) {
  return <MyWalkRoom floorNumber={1} me={me} npcs={[{ id: "mari", name: "마리", sprite: { kind: "mari" }, crown: true }]} />;
}

/** 2F 회원 라운지 · 3F 팀 작업장: 위에는 내 캐릭터가 걷는 방, 아래에는 사무실 구성원 목록. */
export function MemberSeats({ floorNumber, list, me }: { floorNumber: 2 | 3; list: HqOfficeList; me: HqMe }) {
  return (
    <div className="space-y-4">
      <MyWalkRoom floorNumber={floorNumber} me={me} />
      <OfficeMembers floorNumber={floorNumber} list={list} />
    </div>
  );
}

/** 내 캐릭터. 오너는 용이, 회원은 자기가 고른 캐릭터의 앞·뒤 그림·캐릭터 이름·이름표 색, 둘 다 담당 역할. 비로그인은 null. */
export function officePlayer(me: HqMe | null): OfficePerson | null {
  if (!me) return null;
  if (me.roles.some((role) => role.role_key === "owner")) return { id: "me", name: "용이", sprite: { kind: "yongi" }, subtitle: me.job_title, crown: true };
  return { id: "me", name: me.character_name ?? "나", sprite: memberSprite(me.character), tagColor: nameTagColor(me.character), subtitle: me.job_title };
}

/** 회원 캐릭터(단순화 용·말)의 앞·뒤 그림. 고르지 않았으면 기본 캐릭터 */
function memberSprite(character: HqCharacter | null): OfficeSprite {
  const spec = toSimplifiedSpec(character) ?? DEFAULT_CHARACTER;
  const front = spec.expression === "calm" ? "smile" : spec.expression;
  const folder = `/characters/simplified/${spec.base_key}/v1`;
  return { kind: "simple", front: `${folder}/${front}.webp`, back: `${folder}/back.webp` };
}

/** 같은 층 다른 접속자: 오너는 용이, 회원은 자기 캐릭터. 이름표는 고른 색에 닉네임과 담당 역할. 3층에서는 앉은 의자도 */
export function officeVisitor(item: OfficeMember): OfficeVisitor {
  const person: OfficePerson = item.is_owner
    ? { id: item.presence_id, name: item.character_name, sprite: { kind: "yongi" }, subtitle: item.job_title, crown: true }
    : { id: item.presence_id, name: item.character_name, sprite: memberSprite(item.character), tagColor: nameTagColor(item.character), subtitle: item.job_title };
  return { person, x: item.x, y: item.y, seat: item.seat };
}

/** 오너·회원 모두 내 캐릭터로 걷는다. 3층(Team Headquarters)은 개인 사무실·회의실 의자·채팅·파일 패널까지 함께 둔다. */
function MyWalkRoom({ floorNumber, me, npcs = [], onSelect }: { floorNumber: FloorNumber; me: HqMe | null; npcs?: OfficePerson[]; onSelect?: (npcId: string) => void }) {
  // 접속자 위치는 로그인한 구성원만 실시간으로 주고받는다 (층 권한·사무실 범위·의자·채팅 자격은 서버가 다시 확인한다)
  const sync = useOfficeSync(floorNumber, me?.has_profile ? officeVisitor : undefined);
  const team = floorNumber === 3 && me?.has_profile;
  const room = (
    <HqOfficeRoom
      floor={floorNumber}
      assetBase={OFFICE_ASSET_BASE}
      player={officePlayer(me)}
      npcs={npcs}
      onSelect={onSelect}
      onSeat={team ? sync.onSeat : undefined}
      onReady={sync.onReady}
    />
  );
  return (
    <div className="space-y-3">
      {team && <TeamHqStatus sync={sync} />}
      {sync.notice && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {sync.notice}
        </p>
      )}
      {team ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          {room}
          <div className="space-y-4">
            <TeamOwnerControls sync={sync} />
            <TeamChat sync={sync} />
            <TeamMaterials />
          </div>
        </div>
      ) : (
        room
      )}
    </div>
  );
}

function OfficeMembers({ floorNumber, list }: { floorNumber: 2 | 3; list: HqOfficeList }) {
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
  return <SeatGrid office={office} withOwnerSeat={floorNumber === 3} />;
}

/** 사무실 구성원 목록 (이름표는 캐릭터 이름, 실명·이메일 없음) */
function SeatGrid({ office, withOwnerSeat }: { office: HqOffice; withOwnerSeat: boolean }) {
  const detail = useHqData<HqOfficeDetail>(`/offices/${encodeURIComponent(office.office_key)}`);
  if (detail.error) return <HqMessage tone="error">{detail.error}</HqMessage>;
  if (!detail.data) return <HqMessage>구성원을 불러오는 중입니다…</HqMessage>;

  const members = detail.data.members;

  return (
    <section aria-label={`${office.name} 자리`} className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-black">{office.name}</h2>
        <p className="text-sm font-semibold text-muted-foreground">
          {withOwnerSeat ? `오너 1명 + 팀원 ${members.length}명` : `회원 ${members.length}명`} · 정원 {office.capacity ?? "제한 없음"}
        </p>
      </div>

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
  const router = useRouter();
  if (!me.can_access_admin) {
    return (
      <div className="space-y-4">
        <MyWalkRoom floorNumber={4} me={me} />
        <section className="flex items-center gap-3 rounded-3xl border border-border bg-card/80 p-5">
          <Lock aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
          <p className="text-sm break-keep">
            <span className="font-black">AI 에이전트실은 오너 전용입니다.</span> 메일 내용과 에이전트 화면은 오너만 볼 수 있습니다. 아래 관리 기능은 권한 범위 안에서 쓸 수 있습니다.
          </p>
        </section>
      </div>
    );
  }

  // 총괄 용마(code "orchestrator")는 허브 오케스트레이터(backend/hub/orchestrator, /hub/orchestrator)의 얼굴이다.
  const commander = findAgent("orchestrator");
  const mailManager = findAgent("mail_manager");
  const personaManager = findAgent("persona_manager");
  const npcRoutes: { person: OfficePerson; href: string }[] = [
    ...(commander ? [{ person: { id: "orchestrator", name: commander.nickname ?? commander.role, sprite: { kind: "mari" } }, href: commander.route } satisfies { person: OfficePerson; href: string }] : []),
    ...(mailManager ? [{ person: { id: "mail", name: mailManager.nickname ?? mailManager.role, sprite: { kind: "mari" } }, href: mailManager.route } satisfies { person: OfficePerson; href: string }] : []),
    ...(personaManager ? [{ person: { id: "persona", name: personaManager.nickname ?? personaManager.role, sprite: { kind: "mari" } }, href: personaManager.route } satisfies { person: OfficePerson; href: string }] : []),
    { person: { id: "agents", name: "에이전트들", sprite: { kind: "mari" } }, href: "/admin" },
  ];
  const openNpc = (npcId: string) => {
    const target = npcRoutes.find((item) => item.person.id === npcId);
    if (target) router.push(target.href);
  };

  return (
    <section aria-label="AI 에이전트실" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <h2 className="text-lg font-black">AI 에이전트실</h2>
      <MyWalkRoom floorNumber={4} me={me} npcs={npcRoutes.map((item) => item.person)} onSelect={openNpc} />
      <AgentStudioPanel isOwner={me.roles.some((role) => role.role_key === "owner")} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {commander && (
          <AgentSeat href={commander.route} art={{ which: "mari", pose: "front34" }} name={commander.nickname ?? commander.role} role={commander.role} note="허브 오케스트레이터" />
        )}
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
  return (
    <section aria-label="총괄 · 데이터 보안실" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <MyWalkRoom floorNumber={5} me={me} />
      <ExecutiveSecurityPanel />
    </section>
  );
}
