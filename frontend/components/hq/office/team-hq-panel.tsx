"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Armchair, DoorOpen, Lock, LockOpen, Send, ShieldCheck, UserX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { OfficeChat, OfficeChatChannel } from "@/lib/hq-api";
import type { OfficeSyncState } from "./use-office-sync";

const CHAT_MAX_LENGTH = 300;

/** 3층 Team Headquarters 상태: 내 사무실과 사무실 다섯 곳 (이름은 오너가 만든 사무실 이름, 들어갈 수 있는지는 서버 판정) */
export function TeamHqStatus({ sync }: { sync: OfficeSyncState }) {
  const status = sync.sessionExpired
    ? "로그인이 만료되어 연결이 끊겼습니다. 다시 로그인해 주세요."
    : sync.removed
    ? "오너가 3층에서 내보내 연결이 끊겼습니다."
    : sync.revoked
    ? "3층 접근 권한이 회수되어 연결이 끊겼습니다. 권한이 다시 주어지면 페이지를 새로고침해 주세요."
    : !sync.connected
    ? "Team Headquarters에 연결하는 중입니다…"
    : sync.homeRoom !== null
      ? `내 사무실: ${String(sync.homeRoom).padStart(2, "0")}호 · 다른 사람의 사무실은 볼 수만 있고 들어갈 수 없습니다. 회의실은 모두 함께 씁니다.`
      : "배정된 개인 사무실이 없습니다. 복도와 회의실을 이용할 수 있습니다.";
  return (
    <section aria-label="3층 사무실 안내" className="space-y-2 rounded-2xl border border-border bg-card/85 px-4 py-3">
      <p role="status" className="text-sm font-semibold">
        {status}
        {sync.sessionExpired && (
          <Link href="/login?next=/hq/3" className="ml-2 underline">
            로그인
          </Link>
        )}
        {sync.inMeeting && <span className="ml-2 rounded-full bg-[#dfe6f2] px-2 py-0.5 text-xs font-bold text-[#3d4f73]">회의실 안</span>}
        {sync.connected && sync.meetingLocked && (
          <span className="ml-2 rounded-full bg-[#f3ead8] px-2 py-0.5 text-xs font-bold text-[#7a6338]">회의실 잠김</span>
        )}
      </p>
      {sync.rooms.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="개인 사무실">
          {sync.rooms.map((room) => (
            <li
              key={room.room}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-semibold"
            >
              {room.allowed ? <DoorOpen aria-hidden="true" className="size-3.5" /> : <Lock aria-hidden="true" className="size-3.5" />}
              <span>{String(room.room).padStart(2, "0")}호</span>
              <span className="text-muted-foreground">{room.name ?? "사무실 준비 중"}</span>
              {room.occupant && <span className="font-bold">{room.occupant}</span>}
              {room.room === sync.homeRoom && <span className="font-bold text-[#3d4f73]">· 내 사무실</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 오너 전용 3층 운영 통제: 회의실 잠금, 접속자 의자 비우기·내보내기.
 * 버튼은 서버가 오너라고 알려 준 연결에만 보인다. 실제 허용은 서버가 누를 때마다 권한을 다시 확인하고 감사 로그를 남긴다 */
export function TeamOwnerControls({ sync }: { sync: OfficeSyncState }) {
  if (!sync.isOwner || !sync.connected) return null;
  const others = sync.people.filter((person) => person.presence_id !== sync.myPresenceId);
  return (
    <section aria-label="3층 오너 관리" className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 text-lg font-black">
          <ShieldCheck aria-hidden="true" className="size-4" /> 3층 관리
        </h2>
        <Button type="button" size="sm" variant="outline" onClick={() => sync.setMeetingLock(!sync.meetingLocked)}>
          {sync.meetingLocked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
          {sync.meetingLocked ? "회의실 열기" : "회의실 잠그기"}
        </Button>
      </div>
      {others.length === 0 ? (
        <p className="text-sm text-muted-foreground">지금 3층에 자리를 잡은 다른 사람이 없습니다.</p>
      ) : (
        <ul className="space-y-2" aria-label="접속자">
          {others.map((person) => (
            <li key={person.presence_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold">
                {person.character_name}
                {person.seat !== null && <span className="ml-1 text-xs text-muted-foreground">· 의자 {person.seat + 1}</span>}
              </span>
              {!person.is_owner && (
                <span className="flex gap-1">
                  {person.seat !== null && (
                    <Button type="button" size="sm" variant="outline" onClick={() => sync.releaseSeat(person.seat as number)}>
                      <Armchair aria-hidden="true" /> 의자 비우기
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="destructive" onClick={() => sync.kick(person.presence_id)}>
                    <UserX aria-hidden="true" /> 내보내기
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground break-keep">
        내보내기는 지금 연결만 끊습니다. 다시 들어오지 못하게 하려면 관리 화면에서 3층 권한을 회수하세요. 잠긴 회의실에는 오너만 새로 들어갈 수 있습니다.
      </p>
    </section>
  );
}

/** 채팅: 팀 공용(3층 어디서나)과 회의실(회의실 안에 있는 사람만, 나가면 닫힌다). 글자만 보낸다 */
export function TeamChat({ sync }: { sync: OfficeSyncState }) {
  const [tab, setTab] = useState<OfficeChatChannel>("team");
  return (
    <section aria-label="팀 채팅" className="flex h-[30rem] flex-col rounded-[1.75rem] border border-border bg-card/85 p-4">
      <Tabs value={tab} onValueChange={(value) => setTab(value === "meeting" ? "meeting" : "team")} className="flex min-h-0 flex-1 flex-col">
        <TabsList className="w-full">
          <TabsTrigger value="team">팀 공용</TabsTrigger>
          <TabsTrigger value="meeting">회의실{sync.meetingNames.length > 0 ? ` (${sync.meetingNames.length})` : ""}</TabsTrigger>
        </TabsList>
        <TabsContent value="team" className="flex min-h-0 flex-1 flex-col">
          <ChatBox chats={sync.teamChats} enabled={sync.connected} onSend={(body) => sync.sendChat("team", body)} empty="아직 팀 메시지가 없습니다." />
        </TabsContent>
        <TabsContent value="meeting" className="flex min-h-0 flex-1 flex-col">
          <p className="mb-2 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Users aria-hidden="true" className="size-3.5" />
            참석 중: {sync.meetingNames.length > 0 ? sync.meetingNames.join(", ") : "없음"}
          </p>
          {sync.inMeeting ? (
            <ChatBox chats={sync.meetingChats} enabled={sync.connected} onSend={(body) => sync.sendChat("meeting", body)} empty="회의실 대화가 아직 없습니다." />
          ) : (
            <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
              회의실 안에 들어가면 회의실 채팅을 보고 보낼 수 있습니다. 회의실을 나가면 대화가 닫힙니다.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}

function ChatBox({ chats, enabled, onSend, empty }: { chats: OfficeChat[]; enabled: boolean; onSend: (body: string) => boolean; empty: string }) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chats]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || body.length > CHAT_MAX_LENGTH) return;
    if (onSend(body)) setDraft("");
  };

  return (
    <>
      <ol ref={listRef} aria-live="polite" className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {chats.length === 0 && <li className="text-sm text-muted-foreground">{empty}</li>}
        {chats.map((chat) => (
          <li key={chat.message_id} className="text-sm">
            <span className="font-bold">{chat.character_name}</span>{" "}
            <time dateTime={chat.created_at} className="text-xs text-muted-foreground">
              {new Date(chat.created_at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
            </time>
            {/* 일반 글자로만 보여 준다 (HTML로 해석하지 않는다) */}
            <p className="whitespace-pre-wrap break-words">{chat.body}</p>
          </li>
        ))}
      </ol>
      <form onSubmit={submit} className="mt-3 space-y-1">
        <div className="flex gap-2">
          <Input
            aria-label="메시지"
            value={draft}
            maxLength={CHAT_MAX_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="메시지를 입력하세요"
            disabled={!enabled}
          />
          <Button type="submit" size="icon" aria-label="보내기" disabled={!enabled || !draft.trim()}>
            <Send aria-hidden="true" />
          </Button>
        </div>
        <p className="text-right text-xs text-muted-foreground">
          {draft.length}/{CHAT_MAX_LENGTH}
        </p>
      </form>
    </>
  );
}
