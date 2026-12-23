"use client";

import { useEffect, useRef, useState } from "react";

import { startOffice, type OfficeHandle, type OfficePerson, type OfficeVisitor } from "./office-engine";
import { FLOOR_PLANS, type FloorNumber } from "./office-floors";

interface HqOfficeRoomProps {
  floor: FloorNumber;
  /** 그림 폴더 주소. 예: "/hq/v1/office" */
  assetBase: string;
  /** 로그인하지 않은 방문자는 null */
  player: OfficePerson | null;
  npcs: OfficePerson[];
  onSelect?: (npcId: string) => void;
  /** 내 위치를 보내고 같은 층 다른 접속자를 받는다. 넘기면 2초마다 부른다 (구성원만) */
  onPresence?: (x: number, y: number) => Promise<OfficeVisitor[]>;
}

const PRESENCE_INTERVAL_MS = 2000;

/** 캐릭터가 걷고 앉는 층별 사무실. 같은 이동 기능은 아래 카드 목록으로도 제공해야 한다. */
export function HqOfficeRoom({ floor, assetBase, player, npcs, onSelect, onPresence }: HqOfficeRoomProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectRef = useRef(onSelect);
  const presenceRef = useRef(onPresence);
  const polling = onPresence !== undefined;
  const handleRef = useRef<{ office?: OfficeHandle }>({});
  const [failed, setFailed] = useState(false);
  const [overview, setOverview] = useState(false);
  // 방을 처음부터 다시 만드는 기준: 층, NPC, 내 캐릭터가 있는지(로그인 여부). 내 이름·그림이 바뀌면 다시 만들지 않고 setPlayer로 바꾼다.
  const people = JSON.stringify({ playerId: player?.id ?? null, npcs });
  const playerJson = player ? JSON.stringify(player) : null;
  const playerRef = useRef(playerJson);

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    presenceRef.current = onPresence;
  }, [onPresence]);

  // 접속자: 2초마다 내 위치를 보내고 다른 사람을 받는다. 탭이 숨겨지면 보내지 않고, 이전 요청이 끝나기 전에는 겹쳐 보내지 않는다.
  // 층을 나가면(화면이 사라지면) 멈춘다. 요청이 실패해도 방과 내 캐릭터는 그대로 움직인다.
  useEffect(() => {
    if (!polling) return;
    let closed = false;
    let busy = false;
    const tick = () => {
      const office = handleRef.current.office;
      const send = presenceRef.current;
      const position = office?.getPlayerPosition();
      if (closed || busy || document.hidden || !office || !send || !position) return;
      busy = true;
      send(position[0], position[1])
        .then((visitors) => {
          if (!closed && handleRef.current.office === office) return office.setVisitors(visitors);
        })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    };
    const timer = window.setInterval(tick, PRESENCE_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      closed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [polling]);

  useEffect(() => {
    playerRef.current = playerJson;
    if (playerJson) void handleRef.current.office?.setPlayer(JSON.parse(playerJson) as OfficePerson).catch(() => setFailed(true));
  }, [playerJson]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const slot = handleRef.current;
    let closed = false;
    const { npcs: parsedNpcs } = JSON.parse(people) as { npcs: OfficePerson[] };
    const startPlayer = playerRef.current;
    startOffice(canvas, {
      plan: FLOOR_PLANS[floor],
      assetBase,
      player: startPlayer ? (JSON.parse(startPlayer) as OfficePerson) : null,
      npcs: parsedNpcs,
      onSelect: (id) => selectRef.current?.(id),
    })
      .then((handle) => {
        if (closed) {
          handle.stop();
          return;
        }
        slot.office = handle;
        // 그림을 불러오는 동안 내 캐릭터가 바뀌었으면 마지막 값으로 맞춘다
        const latest = playerRef.current;
        if (latest && latest !== startPlayer) void handle.setPlayer(JSON.parse(latest) as OfficePerson).catch(() => setFailed(true));
      })
      .catch(() => {
        if (!closed) setFailed(true);
      });
    return () => {
      closed = true;
      slot.office?.stop();
      slot.office = undefined;
    };
  }, [floor, assetBase, people]);

  if (failed) return <p role="alert">사무실 그림을 불러오지 못했습니다. 새로고침해 주세요.</p>;

  const toggle = () => {
    handleRef.current.office?.setOverview(!overview);
    setOverview(!overview);
  };

  return (
    <div style={{ position: "relative", borderRadius: 20, overflow: "hidden" }}>
      <canvas
        ref={canvasRef}
        width={1672}
        height={941}
        tabIndex={0}
        role="img"
        aria-label={`${floor}층 ${FLOOR_PLANS[floor].title}. 방향키로 내 캐릭터를 움직일 수 있습니다.`}
        style={{ display: "block", width: "100%", height: "auto", cursor: "pointer" }}
      />
      <button
        type="button"
        aria-pressed={overview}
        onClick={toggle}
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          padding: "10px 16px",
          borderRadius: 999,
          border: 0,
          background: "rgba(255,255,255,0.94)",
          color: "#352a78",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        {overview ? "가까이 보기" : "전체 보기"}
      </button>
    </div>
  );
}
