"use client";

import { useEffect, useRef, useState } from "react";

import { startOffice, type OfficeHandle, type OfficePerson } from "./office-engine";
import { FLOOR_PLANS, type FloorNumber } from "./office-floors";

interface HqOfficeRoomProps {
  floor: FloorNumber;
  /** 그림 폴더 주소. 예: "/hq/v1/office" */
  assetBase: string;
  /** 로그인하지 않은 방문자는 null */
  player: OfficePerson | null;
  npcs: OfficePerson[];
  onSelect?: (npcId: string) => void;
}

/** 캐릭터가 걷고 앉는 층별 사무실. 같은 이동 기능은 아래 카드 목록으로도 제공해야 한다. */
export function HqOfficeRoom({ floor, assetBase, player, npcs, onSelect }: HqOfficeRoomProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectRef = useRef(onSelect);
  const handleRef = useRef<{ office?: OfficeHandle }>({});
  const [failed, setFailed] = useState(false);
  const [overview, setOverview] = useState(false);
  const people = JSON.stringify({ player, npcs });

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const slot = handleRef.current;
    let closed = false;
    const parsed = JSON.parse(people) as { player: OfficePerson | null; npcs: OfficePerson[] };
    startOffice(canvas, {
      plan: FLOOR_PLANS[floor],
      assetBase,
      ...parsed,
      onSelect: (id) => selectRef.current?.(id),
    })
      .then((handle) => {
        if (closed) handle.stop();
        else slot.office = handle;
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
