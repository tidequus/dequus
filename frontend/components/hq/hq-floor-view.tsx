"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bot, Lock, Plus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hqApi, hqErrorMessage, type HqFloor, type HqMe, type HqMember, type HqOffice, type HqOfficeDetail, type HqOfficeList } from "@/lib/hq-api";
import { useAppStore } from "@/store/app-store";
import { HqCharacterView, HqLoginRequired, HqMessage } from "./hq-common";
import { FLOOR_ACCENTS } from "./hq-floor-style";
import { HqManagement, OfficeCreateForm } from "./hq-management";
import { HQ_FLOOR_NUMBERS, OFFICE_TYPE_LABELS } from "./hq-types";
import { OfficialCharacterSlot } from "./official-character-slot";
import { useHqData } from "./use-hq-data";

type HqFloorViewProps = { floorNumber: number };

// /hq/[floor]: 층 이동, 사무실 목록, 잠금 화면, 구성원 캐릭터. 잠금·구성원은 백엔드 응답 그대로 그린다.
export function HqFloorView({ floorNumber }: HqFloorViewProps) {
  const token = useAppStore((state) => state.accessToken);
  const me = useHqData<HqMe>(token, "/me");
  const floors = useHqData<{ items: HqFloor[] }>(token, "/floors");
  const floor = floors.data?.items.find((item) => item.floor_number === floorNumber) ?? null;
  const isOpen = floor !== null && !floor.is_locked;
  const offices = useHqData<HqOfficeList>(token, isOpen ? `/floors/${floorNumber}/offices` : null);

  if (!token) return <HqLoginRequired />;
  const loadError = me.error ?? floors.error;
  if (loadError) return <HqMessage tone="error">{loadError}</HqMessage>;
  if (!me.data || !floors.data) return <HqMessage>층 정보를 불러오는 중입니다…</HqMessage>;
  if (!floor) return <HqMessage tone="error">없는 층입니다.</HqMessage>;

  const accent = FLOOR_ACCENTS[floor.floor_number];
  const isOwner = me.data.roles.some((role) => role.role_key === "owner");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/hq">
              <ArrowLeft aria-hidden="true" />
              본사 전체 보기
            </Link>
          </Button>
          <h1 className="flex items-center gap-3 text-2xl font-black sm:text-3xl">
            <span className="rounded-2xl px-3 py-1 text-xl" style={{ backgroundColor: `color-mix(in oklch, ${accent} 28%, transparent)` }}>
              {floor.floor_number}F
            </span>
            {floor.name}
          </h1>
        </div>
        <FloorSwitcher current={floor.floor_number} floors={floors.data.items} />
      </div>

      {!isOpen ? (
        <LockedFloor floorName={floor.name} />
      ) : offices.error ? (
        <HqMessage tone="error">{offices.error}</HqMessage>
      ) : !offices.data ? (
        <HqMessage>사무실을 불러오는 중입니다…</HqMessage>
      ) : (
        <FloorContent
          key={floor.floor_number}
          floorNumber={floor.floor_number}
          accent={accent}
          list={offices.data}
          isOwner={isOwner}
          onChanged={offices.reload}
        />
      )}
    </div>
  );
}

type FloorContentProps = { floorNumber: number; accent: string; list: HqOfficeList; isOwner: boolean; onChanged: () => void };

function FloorContent({ floorNumber, accent, list, isOwner, onChanged }: FloorContentProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const selected = list.items.find((office) => office.office_key === selectedKey) ?? null;
  const lounge = list.items.find((office) => office.office_type === "lounge");

  return (
    <>
      {floorNumber === 1 && lounge && <LoungeDesk office={lounge} />}
      {floorNumber === 5 && (
        <section aria-label="브랜드 공간" className="flex flex-wrap gap-3">
          <OfficialCharacterSlot name="용이" role="오너 공간 연출" />
          <OfficialCharacterSlot name="마리" role="오너 공간 연출" />
        </section>
      )}

      {list.can_manage && (
        <div className="space-y-3">
          <Button type="button" variant="outline" size="sm" onClick={() => setCreating((value) => !value)}>
            <Plus aria-hidden="true" />
            {creating ? "사무실 추가 닫기" : "사무실 추가"}
          </Button>
          {creating && (
            <OfficeCreateForm
              floorNumber={floorNumber}
              onCreated={() => {
                setCreating(false);
                onChanged();
              }}
            />
          )}
        </div>
      )}

      <div className={cn("grid gap-4", selected && "lg:grid-cols-[1fr_20rem]")}>
        <ul aria-label="사무실 목록" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.items.length === 0 && <li className="text-sm text-muted-foreground">아직 이 층에 사무실이 없습니다.</li>}
          {list.items.map((office) => (
            <li key={office.office_key}>
              <OfficeTile
                office={office}
                accent={accent}
                isSelected={selected?.office_key === office.office_key}
                onSelect={() => setSelectedKey(office.office_key)}
              />
            </li>
          ))}
          {floorNumber === 4 && (
            <li>
              <Link
                href="/admin"
                className="flex h-full min-h-32 flex-col justify-between rounded-3xl border border-dashed border-ring/60 bg-card/70 p-4 transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <span className="text-xs font-bold text-muted-foreground">기존 관리자 화면</span>
                <span className="text-lg font-black">AI 에이전트 사무실</span>
                <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  /admin 으로 이동 (기존 관리자 확인 그대로)
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </span>
              </Link>
            </li>
          )}
        </ul>

        {selected && (
          <OfficePanel
            key={selected.office_key}
            office={selected}
            canManage={list.can_manage}
            onClose={() => setSelectedKey(null)}
            onChanged={onChanged}
          />
        )}
      </div>

      {floorNumber === 4 && <HqManagement isOwner={isOwner} />}
    </>
  );
}

function FloorSwitcher({ current, floors }: { current: number; floors: HqFloor[] }) {
  return (
    <nav aria-label="층 이동" className="flex gap-1.5 rounded-full border border-border bg-card/80 p-1.5">
      {[...HQ_FLOOR_NUMBERS].reverse().map((floorNumber) => {
        const floor = floors.find((item) => item.floor_number === floorNumber);
        const isCurrent = floorNumber === current;
        const isLocked = floor?.is_locked ?? true;
        return (
          <Link
            key={floorNumber}
            href={`/hq/${floorNumber}`}
            aria-current={isCurrent ? "page" : undefined}
            aria-label={`${floorNumber}층 ${floor?.name ?? ""}${isLocked ? " (잠김)" : ""}`}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-full text-sm font-black transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
              isCurrent ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
              isLocked && !isCurrent && "text-muted-foreground",
            )}
          >
            {floorNumber}
            {isLocked && <Lock aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-card p-0.5" />}
          </Link>
        );
      })}
    </nav>
  );
}

function LockedFloor({ floorName }: { floorName: string }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card/80 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-secondary">
        <Lock aria-hidden="true" className="size-7 text-muted-foreground" />
      </span>
      <h2 className="text-xl font-black">{floorName}은(는) 잠겨 있습니다</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        이 층에 들어갈 권한이 없습니다. 층 안의 사무실과 구성원 정보는 표시하지 않습니다. 권한이 필요하면 관리자에게 초대를 요청해 주세요.
      </p>
    </section>
  );
}

function LoungeDesk({ office }: { office: HqOffice }) {
  return (
    <section aria-label="라운지 안내 데스크" className="flex flex-col gap-4 rounded-3xl border border-border bg-card/80 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex gap-3">
        <OfficialCharacterSlot name="용이" role="안내 데스크" />
        <OfficialCharacterSlot name="마리" role="환영 인사" />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="text-lg font-black">TIDEQUUS에 오신 것을 환영합니다</h2>
        <p className="text-sm text-muted-foreground">라운지에서 다른 구성원을 만나고, 권한이 있는 층으로 이동할 수 있습니다.</p>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Users aria-hidden="true" className="size-3.5" />
          배정 {office.member_count ?? "-"}명 · 정원 {office.capacity ?? "-"}명 (외부인 {office.guest_capacity ?? "-"}명)
        </p>
      </div>
    </section>
  );
}

type OfficeTileProps = { office: HqOffice; accent: string; isSelected: boolean; onSelect: () => void };

function OfficeTile({ office, accent, isSelected, onSelect }: OfficeTileProps) {
  const isOpen = !office.is_locked;
  const extra = (office.member_count ?? 0) - office.member_preview.length;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "flex h-full min-h-32 w-full flex-col gap-3 rounded-3xl border bg-card p-4 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
        isOpen ? "hover:bg-card/80" : "bg-muted/60 text-muted-foreground",
        isSelected && "ring-3 ring-ring/50",
        !office.is_active && "opacity-60",
      )}
      style={{ borderColor: `color-mix(in oklch, ${accent} ${isOpen ? 50 : 20}%, transparent)` }}
    >
      <span className="flex items-start justify-between gap-2">
        <span>
          <span className="block text-[11px] font-bold text-muted-foreground">
            {OFFICE_TYPE_LABELS[office.office_type]}
            {!office.is_active && " · 비활성"}
          </span>
          <span className="block text-lg font-black">{office.name}</span>
        </span>
        {!isOpen && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-1 text-[11px] font-bold">
            <Lock aria-hidden="true" className="size-3" />
            잠김
          </span>
        )}
      </span>
      {office.member_preview.length > 0 && (
        <span className="mt-auto flex -space-x-3">
          {office.member_preview.map((member, index) => (
            <HqCharacterView
              key={`${member.display_name}-${index}`}
              character={member.character}
              label={`${member.display_name}의 캐릭터`}
              className="size-12 rounded-full border-2 border-card"
            />
          ))}
          {extra > 0 && (
            <span className="flex size-12 items-center justify-center rounded-full border-2 border-card bg-secondary text-xs font-bold">+{extra}</span>
          )}
        </span>
      )}
    </button>
  );
}

type OfficePanelProps = { office: HqOffice; canManage: boolean; onClose: () => void; onChanged: () => void };

function OfficePanel({ office, canManage, onClose, onChanged }: OfficePanelProps) {
  const token = useAppStore((state) => state.accessToken);
  const detail = useHqData<HqOfficeDetail>(token, office.is_locked ? null : `/offices/${encodeURIComponent(office.office_key)}`);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleActive = async () => {
    setSaving(true);
    setError(null);
    try {
      await hqApi.updateOffice(token, office.office_key, { is_active: !office.is_active });
      onChanged();
    } catch (caught) {
      setError(hqErrorMessage(caught, "사무실 상태를 바꾸지 못했습니다."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      aria-label={`${office.name} 정보`}
      className="animate-in rounded-3xl border border-border bg-card/95 p-5 shadow-xl fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
    >
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-muted-foreground">{OFFICE_TYPE_LABELS[office.office_type]}</p>
          <h2 className="text-xl font-black">{office.name}</h2>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="닫기">
          <X aria-hidden="true" />
        </Button>
      </div>

      {office.is_locked ? (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Lock aria-hidden="true" className="size-4" />
          이 사무실에 들어갈 권한이 없습니다.
        </p>
      ) : detail.error ? (
        <HqMessage tone="error">{detail.error}</HqMessage>
      ) : !detail.data ? (
        <p className="text-sm text-muted-foreground">구성원을 불러오는 중입니다…</p>
      ) : detail.data.members.length === 0 ? (
        <p className="text-sm text-muted-foreground">아직 배정된 구성원이 없습니다.</p>
      ) : (
        <ul className="space-y-2">
          {detail.data.members.map((member, index) => (
            <MemberRow key={`${member.display_name}-${index}`} member={member} />
          ))}
        </ul>
      )}

      {canManage && (
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            정원 {office.capacity ?? "제한 없음"} · 외부인 {office.guest_capacity ?? "제한 없음"}
          </p>
          <Button type="button" variant="outline" size="sm" className="w-full" onClick={toggleActive} disabled={saving}>
            {office.is_active ? "사무실 비활성화" : "사무실 다시 열기"}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

// 캐릭터 카드에는 공개 필드(이름·직책·캐릭터)만 보여 준다. 이메일은 백엔드도 보내지 않는다.
function MemberRow({ member }: { member: HqMember }) {
  const isAgent = member.principal_type === "agent";
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border p-2">
      <HqCharacterView character={member.character} label={`${member.display_name}의 캐릭터`} className="size-14 shrink-0 rounded-xl" />
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-black">
          {member.display_name}
          {isAgent && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
              <Bot aria-hidden="true" className="size-3" />
              AI 에이전트
            </span>
          )}
        </p>
        <p className="truncate text-xs text-muted-foreground">{member.job_title ?? "—"}</p>
      </div>
    </li>
  );
}
