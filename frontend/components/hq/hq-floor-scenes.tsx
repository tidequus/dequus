"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookUser, Check, Lock, ShieldCheck, X } from "lucide-react";
import { type HqCharacter, type HqMe, type HqOffice, type HqOfficeDetail, type HqOfficeList, type OfficeMember } from "@/lib/hq-api";
import { findAgent } from "@/components/admin-office/agents";
import { HqCharacterView, HqMessage, memberFigure, nameTagColor } from "./hq-common";
import { NAME_TAG_COLORS, type OfficeType } from "./hq-types";
import { OfficialCharacter } from "./official-character";
import { useHqData } from "./use-hq-data";
import { AgentStudioPanel } from "./agent-studio-panel";
import { STUDIO_ADMIN, studioAdminPerson, studioPeople, studioRoster } from "./agent-studio-layout";
import { ExecutiveSecurityPanel } from "./executive-security-panel";
import { HqOfficeRoom } from "./office/hq-office-room";
import { useOfficeSync } from "./office/use-office-sync";
import type { OfficePerson, OfficeVisitor } from "./office/office-engine";
import type { FloorNumber } from "./office/office-floors";
import { TeamChat, TeamHqStatus, TeamOwnerControls } from "./office/team-hq-panel";
import { TeamMaterials } from "./office/team-materials";

// 2~5층 장면. 구성원·자리 정보는 서버(/hq/offices/{key})가 허락한 공개 필드만 그린다 (이메일 없음).

const SEAT_OFFICE: Record<number, { office_type: OfficeType; name: string }> = {
  2: { office_type: "collaboration_room", name: "회원 라운지" },
  3: { office_type: "project", name: "팀 작업장" },
};

export const OFFICE_ASSET_BASE = "/hq/v1/office";

/** 1F 공용 로비: 내 캐릭터와 안내 캐릭터 마리 (금메달 목걸이, 왕관은 오너 용이만) */
export function LobbyBackdrop({ me }: { me: HqMe }) {
  return <MyWalkRoom floorNumber={1} me={me} npcs={[{ id: "mari", name: "마리", sprite: { kind: "mari" }, medal: true }]} />;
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

/** 같은 층 다른 접속자: 서버가 오너로 확인한 계정(is_owner)은 왕관 쓴 용이, 회원은 자기가 고른 공식 용 또는 마리 (장식 없음). 이름표는 고른 색에 닉네임과 담당 역할. 3층에서는 앉은 의자도 */
export function officeVisitor(item: OfficeMember): OfficeVisitor {
  const person: OfficePerson = item.is_owner
    ? { id: item.presence_id, name: item.character_name, sprite: { kind: "yongi" }, subtitle: item.job_title, crown: true }
    : { id: item.presence_id, name: item.character_name, sprite: memberSprite(item.character), tagColor: nameTagColor(item.character), subtitle: item.job_title };
  return { person, x: item.x, y: item.y, seat: item.seat };
}

/** 회원·팀원의 3D 그림: 고른 공식 용(용이 그림, 왕관 없음) 또는 공식 마리(금메달 없음). 목록과 같은 memberFigure 규칙을 쓴다 */
function memberSprite(character: HqCharacter | null): OfficePerson["sprite"] {
  return memberFigure(character) === "dragon" ? { kind: "yongi" } : { kind: "mari" };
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
      fill={team}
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
        // 방 그림은 첫 줄(관리·채팅)의 높이까지 늘어난다. 팀 자료는 둘째 줄 오른쪽에 둔다
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="@container">{room}</div>
          <div className="space-y-4">
            <TeamOwnerControls sync={sync} />
            <TeamChat sync={sync} />
          </div>
          <div className="empty:hidden lg:col-start-2">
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
  // 오너 칸의 하늘색은 오너만 쓴다: 같은 색을 고른 팀원은 이 사무실에서 아무도 쓰지 않는 색으로 보여 준다 (화면 표시만, 저장값은 그대로)
  const ownerColor = NAME_TAG_COLORS.sky;
  const chosen = members.map((member) => nameTagColor(member.character));
  const spare = Object.values(NAME_TAG_COLORS).filter((color) => color !== ownerColor && !chosen.includes(color));
  let nextSpare = 0;
  const seatColors = chosen.map((color) => (withOwnerSeat && color === ownerColor ? (spare[nextSpare++] ?? NAME_TAG_COLORS.lavender) : color));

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
          <SeatRow name="용이" detail="오너" color={ownerColor}>
            <OfficialCharacter art={{ which: "yongi", pose: "front" }} decoration="crown" className="size-12 shrink-0" />
          </SeatRow>
        )}
        {members.map((member, index) => (
          <SeatRow key={`${member.character_name}-${index}`} name={member.is_me ? `${member.character_name} (나)` : member.character_name} color={seatColors[index]} detail={member.job_title}>
            <HqCharacterView owner={member.is_owner} character={member.character} label={`${member.character_name}의 캐릭터`} className="size-12 shrink-0" />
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

const MAIL_AI_DESIGN: { action: string; allowed: boolean; note: string }[] = [
  { action: "메일 읽기", allowed: true, note: "받은 메일을 읽고 요약" },
  { action: "정리", allowed: true, note: "분류·표시" },
  { action: "초안 작성", allowed: true, note: "답장 초안만 저장" },
  { action: "발송", allowed: false, note: "오너가 초안을 확인하고 승인해야 보냄" },
];

/**
 * 4F AI Agent Studio: 하나의 3D 공간(가운데 Orchestration Hub, 왼쪽 Collaboration, 오른쪽 Tool & System Integration,
 * 뒤 Secure Data Vault, 앞 Sandbox, 오른쪽 앞 Security Monitoring)에 레지스트리의 에이전트를 code 기준으로 한 번씩만 세운다.
 * 메일·주소록·페르소나·에이전트 화면은 오너 전용이라 오너에게만 캐릭터와 패널을 보여 준다 (각 화면도 서버가 다시 확인한다).
 */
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

  // 캐릭터 id = 레지스트리 code (총괄 용마 "orchestrator"는 허브 오케스트레이터 backend/hub/orchestrator의 얼굴).
  // 캐릭터는 표시일 뿐 실행 상태가 아니다: 실행 상태는 서버가 보고하기 전까지 패널에 "상태 미연결"로 둔다.
  // 보안 관제실의 관리자 캐릭터는 에이전트가 아니라 관리자 화면(/admin) 입구다.
  const npcs = [...studioPeople(studioRoster()), studioAdminPerson()];
  const openNpc = (code: string) => {
    if (code === STUDIO_ADMIN.id) {
      router.push(STUDIO_ADMIN.route);
      return;
    }
    const agent = findAgent(code);
    if (agent) router.push(agent.route);
  };

  return (
    <section aria-label="AI Agent Studio" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <h2 className="text-lg font-black">AI Agent Studio</h2>
      <MyWalkRoom floorNumber={4} me={me} npcs={npcs} onSelect={openNpc} />
      <p className="text-xs text-muted-foreground break-keep">공간의 캐릭터는 등록된 에이전트를 나타낼 뿐이며 실행 중이라는 뜻이 아닙니다. 캐릭터를 누르면 그 에이전트 화면이 열립니다.</p>
      <AgentStudioPanel isOwner={me.roles.some((role) => role.role_key === "owner")} />
      <Link
        href="/admin/mail/address-book"
        className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-ring/60 bg-card px-4 py-2 text-sm font-black transition-colors hover:bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        <BookUser aria-hidden="true" className="size-5 text-primary" />
        주소록 열기
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>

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

/** 5F 총괄 · 데이터 보안실: 오너 혼자만 들어오는 층 (에이전트 금지, 총괄 용마의 허브는 4층). 데이터·보안 자료는 권한 확인 후 API로만 내려준다. */
export function OwnerSuite({ me }: { me: HqMe }) {
  return (
    <section aria-label="총괄 · 데이터 보안실" className="space-y-4 rounded-[1.75rem] border border-border bg-card/85 p-4 sm:p-5">
      <MyWalkRoom floorNumber={5} me={me} />
      <ExecutiveSecurityPanel />
    </section>
  );
}
