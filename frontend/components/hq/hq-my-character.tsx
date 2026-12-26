"use client";

import { useState } from "react";
import { UserRoundPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { HqMe } from "@/lib/hq-api";
import { CharacterEditor, JobTitleForm, NicknameNotice } from "./hq-building";
import { memberFigure, toSimplifiedSpec } from "./hq-common";
import { DEFAULT_CHARACTER } from "./hq-types";

// 이번 접속(탭) 동안 "나중에"를 눌렀는지. 탭을 닫으면 지워진다.
const LATER_KEY = "hq_character_setup_later";

function laterChosen(): boolean {
  return typeof window !== "undefined" && window.sessionStorage.getItem(LATER_KEY) === "1";
}

type MyCharacterButtonProps = {
  me: HqMe;
  /** 저장한 값만 넘긴다. 화면은 다시 불러오지 않고 이 값으로 바로 바꾼다 (걷는 방을 새로 만들지 않도록). */
  onChange: (patch: Partial<Pick<HqMe, "character" | "character_name" | "job_title">>) => void;
};

/**
 * 층 방 위의 "내 캐릭터" 버튼과 창: 캐릭터(공식 마리 / 공식 용), 이름표 색, 담당 역할을 한 곳에서 바꾼다.
 * 닉네임은 오너가 정하므로 보여 주기만 한다. 캐릭터를 아직 고르지 않은 회원은 층에 들어오면 이 창이 먼저 열린다.
 * 오너는 이름표(용이)와 공식 캐릭터(왕관 쓴 용이)가 고정이라 담당 역할만 바꾼다.
 */
export function MyCharacterButton({ me, onChange }: MyCharacterButtonProps) {
  const isOwner = me.roles.some((role) => role.role_key === "owner");
  const needsSetup = !isOwner && me.character === null;
  const [open, setOpen] = useState(() => needsSetup && !laterChosen());
  const [firstVisit] = useState(open);

  const later = () => {
    window.sessionStorage.setItem(LATER_KEY, "1");
    setOpen(false);
  };

  return (
    <>
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <UserRoundPen aria-hidden="true" />
          내 캐릭터
        </Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && needsSetup) later();
          else setOpen(next);
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{firstVisit && needsSetup ? "본사에서 쓸 캐릭터를 골라 주세요" : "내 캐릭터"}</DialogTitle>
            <DialogDescription className="break-keep">
              {isOwner
                ? "오너의 이름표는 용이로 고정되어 있습니다. 업무 역할만 바꿀 수 있어요."
                : "다른 회원에게는 실명 대신 오너가 정한 닉네임과 업무 역할이 보여요. 캐릭터는 공식 마리와 공식 용 중에서 고를 수 있고, 저장하면 바로 방에 반영됩니다."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {!isOwner && <NicknameNotice current={me.character_name} />}
            <JobTitleForm current={me.job_title} onSaved={(job_title) => onChange({ job_title })} />
            {!isOwner && me.character?.line !== "official" && (
              <CharacterEditor
                initial={toSimplifiedSpec(me.character) ?? DEFAULT_CHARACTER}
                initialFigure={memberFigure(me.character)}
                displayName={me.character_name ?? "이름 없음"}
                onSaved={(character) => onChange({ character })}
              />
            )}
          </div>
          <DialogFooter>
            {needsSetup ? (
              <Button type="button" variant="ghost" onClick={later}>
                나중에
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                닫기
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
