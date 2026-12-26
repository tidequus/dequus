"use client";

import { useEffect, useRef, useState } from "react";

import { startOffice, type OfficeHandle, type OfficePerson } from "./office-engine";
import { FLOOR_PLANS, type FloorNumber, type FloorPlan } from "./office-floors";

interface HqOfficeRoomProps {
  floor: FloorNumber;
  /** 층 기본 배치 대신 쓸 배치 (예: 3층 중앙 회의실) */
  plan?: FloorPlan;
  /** 그림 폴더 주소. 예: "/hq/v1/office" */
  assetBase: string;
  /** 로그인하지 않은 방문자는 null */
  player: OfficePerson | null;
  npcs: OfficePerson[];
  onSelect?: (npcId: string) => void;
  /** 넘기면 의자를 눌렀을 때 바로 앉지 않고 이 함수를 부른다 (서버가 허락하면 앉힌다) */
  onSeat?: (seatIndex: number) => void;
  /** 방 그림이 준비되면 조작 손잡이를, 방이 사라지면 null을 넘긴다 (실시간 싱크가 쓴다) */
  onReady?: (office: OfficeHandle | null) => void;
  /** 켜면 감싼 칸(@container)의 높이를 채운다. 기본 비율보다 낮아지지 않는다 (3층 채팅 옆) */
  fill?: boolean;
}

/** 캐릭터가 걷고 앉는 층별 사무실. 같은 이동 기능은 아래 카드 목록으로도 제공해야 한다. */
export function HqOfficeRoom({ floor, plan, assetBase, player, npcs, onSelect, onSeat, onReady, fill = false }: HqOfficeRoomProps) {
  const activePlan = plan ?? FLOOR_PLANS[floor];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectRef = useRef(onSelect);
  const seatRef = useRef(onSeat);
  const readyRef = useRef(onReady);
  const handleRef = useRef<{ office?: OfficeHandle }>({});
  const [failed, setFailed] = useState(false);
  const [overview, setOverview] = useState(false);
  // 방을 처음부터 다시 만드는 기준: 배치, NPC, 내 캐릭터가 있는지(로그인 여부), 의자 처리 방식. 내 이름·그림이 바뀌면 setPlayer로 바꾼다.
  const people = JSON.stringify({ playerId: player?.id ?? null, npcs });
  const playerJson = player ? JSON.stringify(player) : null;
  const playerRef = useRef(playerJson);
  const serverSeats = onSeat !== undefined;

  useEffect(() => {
    selectRef.current = onSelect;
    seatRef.current = onSeat;
    readyRef.current = onReady;
  }, [onSelect, onSeat, onReady]);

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
      plan: activePlan,
      assetBase,
      player: startPlayer ? (JSON.parse(startPlayer) as OfficePerson) : null,
      npcs: parsedNpcs,
      onSelect: (id) => selectRef.current?.(id),
      onSeat: serverSeats ? (index) => seatRef.current?.(index) : undefined,
      fill,
    })
      .then((handle) => {
        if (closed) {
          handle.stop();
          return;
        }
        slot.office = handle;
        readyRef.current?.(handle);
        // 그림을 불러오는 동안 내 캐릭터가 바뀌었으면 마지막 값으로 맞춘다
        const latest = playerRef.current;
        if (latest && latest !== startPlayer) void handle.setPlayer(JSON.parse(latest) as OfficePerson).catch(() => setFailed(true));
      })
      .catch(() => {
        if (!closed) setFailed(true);
      });
    return () => {
      closed = true;
      if (slot.office) readyRef.current?.(null);
      slot.office?.stop();
      slot.office = undefined;
    };
  }, [activePlan, assetBase, people, serverSeats, fill]);

  if (failed) return <p role="alert">사무실 그림을 불러오지 못했습니다. 새로고침해 주세요.</p>;

  const toggle = () => {
    handleRef.current.office?.setOverview(!overview);
    setOverview(!overview);
  };

  return (
    <div
      // fill: 칸 높이를 채우되 가로 기준 기본 비율(1672×941, 좁은 칸은 860×1000)보다 낮아지지 않는다
      className={fill ? "h-full min-h-[56.28cqw] @max-[700px]:min-h-[116.28cqw]" : undefined}
      style={{ position: "relative", borderRadius: 20, overflow: "hidden" }}
    >
      <canvas
        // 3D(WebGL)로 쓴 그림판은 2D로 다시 쓸 수 없어 3D 층과 일반 층의 그림판을 따로 만든다
        key={activePlan.scene ?? "flat"}
        ref={canvasRef}
        width={1672}
        height={941}
        tabIndex={0}
        role="img"
        aria-label={`${floor}층 ${activePlan.title}. 방향키로 내 캐릭터를 움직일 수 있습니다.`}
        style={fill ? { position: "absolute", inset: 0, display: "block", width: "100%", height: "100%", cursor: "pointer" } : { display: "block", width: "100%", height: "auto", cursor: "pointer" }}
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
