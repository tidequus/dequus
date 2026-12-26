"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { officeSocketUrl, type OfficeChat, type OfficeChatChannel, type OfficeMember, type OfficeRoom, type OfficeServerEvent } from "@/lib/hq-api";
import type { OfficeHandle, OfficeVisitor } from "./office-engine";
import type { Box } from "./office-floors";

/** 내 위치를 보내는 간격 (초당 10번). 움직이지 않으면 보내지 않는다 */
const SEND_INTERVAL_MS = 100;
/** 끊기면 1초, 2초, 4초… 최대 10초 간격으로 다시 연결한다 */
const RETRY_MAX_MS = 10_000;
/** 서버가 보낸 안내(사무실 막힘, 의자 차지됨 등)를 보여 주는 시간 */
const NOTICE_MS = 3_000;
/** 채팅을 화면에 남기는 개수 (서버도 최근 50개만 둔다) */
const CHAT_LIMIT = 50;
/** 연결 중 서버가 권한 회수·로그인 만료로 닫았을 때 (backend office_router REJECT·REVOKED_REASON·EXPIRED_REASON과 같아야 한다).
 * 권한 확인 실패(1011 access_check_failed)와 그 밖의 끊김은 평소처럼 다시 연결한다: 다시 연결할 때 서버가 권한을 처음부터 확인한다 */
const REVOKED_CODE = 1008;
const REVOKED_REASON = "access_revoked";
const SESSION_EXPIRED_REASON = "session_expired";
/** 오너가 3층에서 내보냈을 때 (backend office_router KICKED_REASON). 다시 연결하지 않는다 */
const REMOVED_REASON = "removed_by_owner";

/** 오너 관리 화면에 보여 줄 접속자 (위치를 한 번이라도 보낸 사람) */
export interface OfficeFloorPerson {
  presence_id: string;
  character_name: string;
  seat: number | null;
  is_owner: boolean;
}

export interface OfficeSyncState {
  /** 방 그림이 준비되면 HqOfficeRoom이 부른다 */
  onReady: (office: OfficeHandle | null) => void;
  /** 의자를 눌렀을 때 (서버가 허락하면 앉는다, 내 의자면 일어난다) */
  onSeat: (seatIndex: number) => void;
  /** 서버가 처음 상태를 보냈는가 (연결됨) */
  connected: boolean;
  /** 연결 중 권한이 회수되어 서버가 끊었는가. 이때는 다시 연결하지 않는다 */
  revoked: boolean;
  /** 연결 중 로그인이 만료되어 서버가 끊었는가. 다시 연결하지 않고 다시 로그인하라고 안내한다 */
  sessionExpired: boolean;
  /** 오너가 3층에서 내보냈는가. 다시 연결하지 않는다 */
  removed: boolean;
  /** 서버가 확인한 오너인가 (관리 버튼 표시용. 실제 허용은 서버가 매번 다시 확인한다) */
  isOwner: boolean;
  /** 오너가 회의실을 잠갔는가 */
  meetingLocked: boolean;
  /** 지금 3층에 자리를 잡은 사람들 (오너 관리용, 나 포함) */
  people: OfficeFloorPerson[];
  /** 내 presence_id. 연결 전이면 null */
  myPresenceId: string | null;
  /** 오너 관리: 접속자 내보내기·의자 비우기·회의실 잠금. 연결되지 않았으면 false */
  kick: (presenceId: string) => boolean;
  releaseSeat: (seat: number) => boolean;
  setMeetingLock: (locked: boolean) => boolean;
  /** 3층 내 사무실 방 번호. 배정이 없으면 null */
  homeRoom: number | null;
  /** 3층 개인 사무실 5개 (이름·들어갈 수 있는가) */
  rooms: OfficeRoom[];
  /** 팀 공용 채팅 (오래된 것부터, 최대 50개) */
  teamChats: OfficeChat[];
  /** 회의실 채팅. 회의실 안에 있을 때만 채워지고, 나가면 비운다 */
  meetingChats: OfficeChat[];
  /** 내 캐릭터가 회의실 안에 있는가 (서버 판정) */
  inMeeting: boolean;
  /** 회의실 안에 있는 사람 이름 (들어온 순서) */
  meetingNames: string[];
  /** 서버가 보낸 짧은 안내. 없으면 null */
  notice: string | null;
  /** 채팅 보내기. 연결되지 않았으면 false */
  sendChat: (channel: OfficeChatChannel, body: string) => boolean;
}

/**
 * 층 실시간 싱크 (WebSocket /ws/office/{층}). 입장·이동·퇴장·앉기·채팅은 서버가 바뀐 내용만 바로 보낸다.
 * 걸을 수 있는 칸·의자 차지·회의실 채팅 자격·채팅 길이는 서버가 다시 검사한다. 화면은 서버가 허락한 결과만 그린다.
 */
export function useOfficeSync(floor: number, toVisitor: ((item: OfficeMember) => OfficeVisitor) | undefined): OfficeSyncState {
  const toVisitorRef = useRef(toVisitor);
  const officeRef = useRef<OfficeHandle | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  // 소켓 이벤트와 방 그림 준비 중 늦게 온 쪽이 마저 적용하도록 마지막 값을 둔다
  const viewRef = useRef<{ visitors: OfficeVisitor[]; bounds: Box[] | null; start: [number, number] | null; placed: boolean; plaques: Record<number, string> }>({
    visitors: [],
    bounds: null,
    start: null,
    placed: false,
    plaques: {},
  });
  const seatsRef = useRef<{ mine: number | null; taken: Map<number, string> }>({ mine: null, taken: new Map() });
  const [connected, setConnected] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [meetingLocked, setMeetingLocked] = useState(false);
  const [people, setPeople] = useState<OfficeFloorPerson[]>([]);
  const [myPresenceId, setMyPresenceId] = useState<string | null>(null);
  const [homeRoom, setHomeRoom] = useState<number | null>(null);
  const [rooms, setRooms] = useState<OfficeRoom[]>([]);
  const [teamChats, setTeamChats] = useState<OfficeChat[]>([]);
  const [meetingChats, setMeetingChats] = useState<OfficeChat[]>([]);
  const [inMeeting, setInMeeting] = useState(false);
  const [meetingIds, setMeetingIds] = useState<string[]>([]);
  // 회의실 참석자 이름을 보여 주려고 접속자 이름만 따로 둔다 (위치가 바뀔 때마다 화면을 다시 그리지 않는다)
  const [names, setNames] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const enabled = toVisitor !== undefined;

  useEffect(() => {
    toVisitorRef.current = toVisitor;
  }, [toVisitor]);

  /** 범위·시작 자리·접속자를 방에 넣는다. 처음 한 번만 내 캐릭터를 시작 자리로 옮긴다 */
  const apply = useCallback(() => {
    const office = officeRef.current;
    if (!office) return;
    const view = viewRef.current;
    office.setPlayerBounds(view.bounds);
    office.setPlaques(view.plaques);
    if (view.start && !view.placed) {
      office.placePlayer(view.start[0], view.start[1]);
      view.placed = true;
    }
    void office.setVisitors(view.visitors).catch(() => undefined);
  }, []);

  const onReady = useCallback(
    (office: OfficeHandle | null) => {
      officeRef.current = office;
      viewRef.current.placed = false;
      apply();
    },
    [apply]
  );

  const send = useCallback((message: object) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }, []);

  const onSeat = useCallback(
    (seatIndex: number) => {
      const seats = seatsRef.current;
      if (seats.mine === seatIndex) {
        officeRef.current?.standPlayer();
        return;
      }
      if (seats.taken.has(seatIndex)) {
        setNotice("이미 다른 사람이 앉아 있는 의자입니다.");
        return;
      }
      // 서버는 마지막으로 받은 위치로 의자와의 거리를 확인한다: 의자 앞에 도착한 지금 위치를 먼저 보낸다
      const position = officeRef.current?.getPlayerPosition();
      if (position) send({ type: "move", x: position[0], y: position[1] });
      send({ type: "sit", seat: seatIndex });
    },
    [send]
  );

  const sendChat = useCallback((channel: OfficeChatChannel, body: string) => send({ type: "chat", channel, body }), [send]);
  const kick = useCallback((presenceId: string) => send({ type: "kick", presence_id: presenceId }), [send]);
  const releaseSeat = useCallback((seat: number) => send({ type: "release_seat", seat }), [send]);
  const setMeetingLock = useCallback((locked: boolean) => send({ type: "meeting_lock", locked }), [send]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let socket: WebSocket | null = null;
    let retry = 0;
    let retryTimer: number | undefined;
    let lastSent = "";
    let me: string | null = null;
    const members = new Map<string, OfficeMember>();
    const seats = seatsRef.current;

    const show = () => {
      const map = toVisitorRef.current;
      viewRef.current.visitors = map ? [...members.values()].filter((member) => member.presence_id !== me).map(map) : [];
      seats.taken = new Map(
        [...members.values()].filter((m) => m.seat !== null && m.presence_id !== me).map((m) => [m.seat as number, m.presence_id])
      );
      apply();
    };
    const showNames = () => {
      setNames(Object.fromEntries([...members.values()].map((m) => [m.presence_id, m.character_name])));
      setPeople([...members.values()].map((m) => ({ presence_id: m.presence_id, character_name: m.character_name, seat: m.seat, is_owner: m.is_owner })));
    };

    const onEvent = (event: OfficeServerEvent) => {
      switch (event.type) {
        case "snapshot":
          me = event.me;
          members.clear();
          for (const member of event.members) members.set(member.presence_id, member);
          viewRef.current.bounds = event.areas.length > 0 ? event.areas : null;
          viewRef.current.start = event.start ? [event.start.x, event.start.y] : null;
          viewRef.current.plaques = Object.fromEntries(event.rooms.map((r) => [r.room, r.occupant ?? ""]));
          seats.mine = null;
          setHomeRoom(event.home_room);
          setRooms(event.rooms);
          setTeamChats(event.chats);
          setMeetingIds(event.meeting_members);
          setMeetingChats([]);
          setInMeeting(false);
          setIsOwner(event.is_owner);
          setMeetingLocked(event.meeting_locked);
          setMyPresenceId(event.me);
          showNames();
          setConnected(true);
          break;
        case "joined":
          members.set(event.member.presence_id, event.member);
          showNames();
          break;
        case "moved": {
          const member = members.get(event.presence_id);
          if (member) members.set(event.presence_id, { ...member, x: event.x, y: event.y });
          break;
        }
        case "left":
          members.delete(event.presence_id);
          showNames();
          break;
        case "seated": {
          if (event.presence_id === me) {
            seats.mine = event.seat;
            officeRef.current?.sitPlayer(event.seat);
          }
          const member = members.get(event.presence_id);
          if (member) members.set(event.presence_id, { ...member, seat: event.seat });
          showNames();
          break;
        }
        case "stood": {
          // 오너가 내 의자를 비웠을 수도 있다: 화면의 내 캐릭터도 일으킨다
          if (event.presence_id === me && seats.mine !== null) {
            seats.mine = null;
            officeRef.current?.standPlayer();
          }
          const member = members.get(event.presence_id);
          if (member) members.set(event.presence_id, { ...member, seat: null });
          showNames();
          break;
        }
        case "chat": {
          const add = (current: OfficeChat[]) => [...current, event.message].slice(-CHAT_LIMIT);
          if (event.channel === "team") setTeamChats(add);
          else setMeetingChats(add);
          return;
        }
        case "meeting_members":
          setMeetingIds(event.presence_ids);
          return;
        case "meeting":
          setInMeeting(event.inside);
          setMeetingChats(event.inside ? event.chats : []);
          return;
        case "meeting_lock":
          setMeetingLocked(event.locked);
          return;
        case "correction":
          // 서버가 받아들이지 않은 이동: 마지막으로 받아들인 자리로 되돌린다
          officeRef.current?.placePlayer(event.x, event.y);
          lastSent = "";
          return;
        case "error":
          setNotice(event.detail);
          return;
      }
      show();
    };

    const connect = () => {
      const next = new WebSocket(officeSocketUrl(floor));
      socket = next;
      socketRef.current = next;
      next.onopen = () => {
        retry = 0;
        lastSent = "";
      };
      next.onmessage = (event: MessageEvent<string>) => onEvent(JSON.parse(event.data) as OfficeServerEvent);
      // 끊기면 다른 사람을 화면에서 지우고 다시 연결한다. 다시 들어오면 서버가 전체 상태를 먼저 보낸다.
      next.onclose = (event: CloseEvent) => {
        socket = null;
        socketRef.current = null;
        me = null;
        members.clear();
        setConnected(false);
        setMyPresenceId(null);
        setPeople([]);
        setInMeeting(false);
        setMeetingChats([]);
        setMeetingIds([]);
        show();
        if (closed) return;
        if (event.code === REVOKED_CODE && event.reason === REVOKED_REASON) {
          setRevoked(true);
          return;
        }
        if (event.code === REVOKED_CODE && event.reason === SESSION_EXPIRED_REASON) {
          setSessionExpired(true);
          return;
        }
        if (event.code === REVOKED_CODE && event.reason === REMOVED_REASON) {
          setRemoved(true);
          return;
        }
        retryTimer = window.setTimeout(connect, Math.min(RETRY_MAX_MS, 1000 * 2 ** retry));
        retry += 1;
      };
    };
    connect();

    const sender = window.setInterval(() => {
      const office = officeRef.current;
      const position = office?.getPlayerPosition();
      if (!socket || socket.readyState !== WebSocket.OPEN || !office || !position || me === null) return;
      // 앉아 있다가 방향키·바닥 클릭으로 일어났으면 서버에 알린다
      if (seats.mine !== null && office.getPlayerSeat() !== seats.mine) {
        seats.mine = null;
        socket.send(JSON.stringify({ type: "stand" }));
      }
      const key = `${Math.round(position[0])},${Math.round(position[1])}`;
      if (key === lastSent) return;
      lastSent = key;
      socket.send(JSON.stringify({ type: "move", x: position[0], y: position[1] }));
    }, SEND_INTERVAL_MS);

    return () => {
      closed = true;
      window.clearInterval(sender);
      window.clearTimeout(retryTimer);
      if (socket) {
        socket.onclose = null;
        socket.onmessage = null;
        socket.close();
      }
      socketRef.current = null;
      viewRef.current = { visitors: [], bounds: null, start: null, placed: false, plaques: {} };
      seats.mine = null;
      seats.taken = new Map();
    };
  }, [enabled, floor, apply]);

  const meetingNames = meetingIds.map((id) => names[id] ?? "접속자");
  return {
    onReady,
    onSeat,
    connected,
    revoked,
    sessionExpired,
    removed,
    isOwner,
    meetingLocked,
    people,
    myPresenceId,
    kick,
    releaseSeat,
    setMeetingLock,
    homeRoom,
    rooms,
    teamChats,
    meetingChats,
    inMeeting,
    meetingNames,
    notice,
    sendChat,
  };
}
