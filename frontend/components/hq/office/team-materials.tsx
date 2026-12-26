"use client";

import { useState, type FormEvent } from "react";
import { Download, FilePlus2, FileUp, Paperclip, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  hqErrorMessage,
  materialApi,
  type HqMaterial,
  type HqMaterialList,
  type HqMaterialRecipient,
  type HqMaterialVisibility,
} from "@/lib/hq-api";
import { useHqData } from "../use-hq-data";

const ACCEPT = ".png,.jpg,.jpeg,.txt,.md,.csv,.pdf,.docx,.xlsx,.pptx";
const MAX_BYTES = 4 * 1024 * 1024;
const VISIBILITY_LABEL: Record<HqMaterialVisibility, string> = {
  private: "비공개 (오너만)",
  team: "3층 팀 전체 공유",
  members: "지정한 구성원에게 공유",
  withdrawn: "회수됨",
};

type UploadState = { status: "idle" } | { status: "uploading"; percent: number } | { status: "done" } | { status: "error"; message: string };

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * 3층 업무 자료: 오너가 자료와 업무 맥락(설명·업무 구분·지침)을 올려 공유하고, 공유받은 구성원이 보고 내려받는다.
 * 무엇을 보여 줄지·관리할 수 있는지는 서버 응답(can_manage, items)만 따른다. 오너가 아니면 올리기 화면 자체를 만들지 않는다.
 */
export function TeamMaterials() {
  const { data: fresh, error, loading, reload } = useHqData<HqMaterialList>("/materials");
  // 다시 불러오는 동안에는 마지막 목록을 그대로 둔다 (올리기 화면이 사라져 진행·완료 표시를 잃지 않게). 실패하면 비운다
  const [last, setLast] = useState<HqMaterialList | null>(null);
  if (fresh && fresh !== last) setLast(fresh);
  const data = error ? null : (fresh ?? last);
  const canManage = data?.can_manage ?? false;
  // 공유 대상 목록은 오너에게만 필요하다. 오너가 아니면 요청하지 않는다 (서버도 오너가 아니면 거부한다)
  const recipients = useHqData<{ items: HqMaterialRecipient[] }>(canManage ? "/materials/recipients" : null);
  return (
    <section aria-label="3층 업무 자료" className="space-y-3 rounded-[1.75rem] border border-border bg-card/85 p-4">
      <h2 className="text-lg font-black">업무 자료</h2>
      <p className="flex gap-1 text-xs text-muted-foreground break-keep">
        <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        파일은 악성코드 검사를 하지 않습니다(검사되지 않음). 공유되었다고 안전하다는 뜻은 아닙니다.
      </p>
      {loading && !data && <p className="text-sm text-muted-foreground">자료를 불러오는 중입니다.</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
      {canManage && <MaterialComposer onChanged={reload} />}
      {data && data.items.length === 0 && (
        <p className="text-sm text-muted-foreground">{canManage ? "아직 만든 자료가 없습니다." : "나에게 공유된 자료가 아직 없습니다."}</p>
      )}
      {data && data.items.length > 0 && (
        <ul className="space-y-3" aria-label="자료 목록">
          {data.items.map((item) => (
            <MaterialCard key={item.material_id} item={item} canManage={canManage} recipients={recipients.data?.items ?? []} onChanged={reload} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** 오너 전용: 새 자료(맥락 + 파일 한 개). 만들면 비공개로 시작하고, 공유는 따로 정한다. */
function MaterialComposer({ onChanged }: { onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<UploadState>({ status: "idle" });
  const busy = upload.status === "uploading";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (file && file.size > MAX_BYTES) {
      setUpload({ status: "error", message: "파일은 4MB까지 올릴 수 있습니다." });
      return;
    }
    setUpload({ status: "uploading", percent: 0 });
    try {
      const created = await materialApi.create({
        title: text("title"),
        description: text("description"),
        work_area: text("work_area"),
        guidance: text("guidance"),
      });
      if (file) await materialApi.upload(created.material_id, file, (percent) => setUpload({ status: "uploading", percent }));
      setUpload({ status: "done" });
      setFile(null);
      setOpen(false);
      onChanged();
    } catch (caught) {
      setUpload({ status: "error", message: hqErrorMessage(caught, "자료를 올리지 못했습니다.") });
      onChanged();
    }
  }

  if (!open) {
    return (
      <div className="space-y-1">
        <Button type="button" variant="outline" className="w-full" onClick={() => setOpen(true)}>
          <FilePlus2 aria-hidden="true" /> 새 자료 올리기
        </Button>
        {upload.status === "done" && (
          <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            자료를 올렸습니다. 아직 비공개입니다. 공유 범위를 정해 주세요.
          </p>
        )}
      </div>
    );
  }
  return (
    <form onSubmit={submit} aria-label="새 자료 올리기" className="space-y-2 rounded-2xl border border-border p-3">
      <Label htmlFor="material-title">제목</Label>
      <Input id="material-title" name="title" required maxLength={80} />
      <Label htmlFor="material-work-area">프로젝트·업무 구분</Label>
      <Input id="material-work-area" name="work_area" maxLength={40} placeholder="예: 3층 개편" />
      <Label htmlFor="material-description">설명</Label>
      <Textarea id="material-description" name="description" maxLength={500} rows={2} />
      <Label htmlFor="material-guidance">팀원에게 전달할 맥락·지침</Label>
      <Textarea id="material-guidance" name="guidance" maxLength={2000} rows={3} />
      <Label htmlFor="material-file">파일 (선택, 4MB 이하)</Label>
      <Input id="material-file" type="file" accept={ACCEPT} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <UploadStatus state={upload} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} className="flex-1">
          <FileUp aria-hidden="true" /> {busy ? "올리는 중" : "올리기 (비공개)"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
          취소
        </Button>
      </div>
    </form>
  );
}

function UploadStatus({ state }: { state: UploadState }) {
  if (state.status === "uploading") {
    return (
      <div role="status" className="space-y-1">
        <Progress value={state.percent} aria-label="올리기 진행률" />
        <p className="text-xs text-muted-foreground">올리는 중 {state.percent}%</p>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="text-xs font-semibold text-destructive">
        {state.message}
      </p>
    );
  }
  return null;
}

function MaterialCard({
  item,
  canManage,
  recipients,
  onChanged,
}: {
  item: HqMaterial;
  canManage: boolean;
  recipients: HqMaterialRecipient[];
  onChanged: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);

  async function download() {
    setMessage(null);
    try {
      const blob = await materialApi.download(item.material_id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = item.file?.file_name ?? "material";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setMessage(hqErrorMessage(caught, "내려받지 못했습니다."));
      onChanged();
    }
  }

  return (
    <li className="space-y-2 rounded-2xl border border-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-1">
        <span className="font-bold">{item.title}</span>
        {item.work_area && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{item.work_area}</span>}
        {canManage && <span className="rounded-full bg-[#f3ead8] px-2 py-0.5 text-xs font-bold text-[#7a6338]">{VISIBILITY_LABEL[item.visibility]}</span>}
      </div>
      {item.description && <p className="break-keep">{item.description}</p>}
      {item.guidance && (
        <div className="rounded-xl bg-muted/60 p-2">
          <p className="text-xs font-bold">업무 맥락·지침</p>
          <p className="whitespace-pre-line break-keep">{item.guidance}</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {item.uploaded_by_name} · {formatDate(item.created_at)}
      </p>
      {item.file && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-xs">
            <Paperclip aria-hidden="true" className="size-3.5" />
            {item.file.file_name} · {formatSize(item.file.size_bytes)} · 검사되지 않음
          </span>
          {item.downloadable && (
            <Button type="button" size="sm" variant="outline" onClick={download}>
              <Download aria-hidden="true" /> 내려받기
            </Button>
          )}
        </div>
      )}
      {message && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {message}
        </p>
      )}
      {canManage && <MaterialOwnerControls item={item} recipients={recipients} onChanged={onChanged} />}
    </li>
  );
}

/** 오너 전용: 공유 범위·대상 바꾸기, 파일이 없으면 붙이기. 공유 대상은 서버가 확인한 3층 구성원 중에서만 고른다. */
function MaterialOwnerControls({ item, recipients, onChanged }: { item: HqMaterial; recipients: HqMaterialRecipient[]; onChanged: () => void }) {
  const [visibility, setVisibility] = useState<HqMaterialVisibility>(item.visibility);
  const [chosen, setChosen] = useState<string[]>(item.shared_with.map((person) => person.user_id));
  const [upload, setUpload] = useState<UploadState>({ status: "idle" });
  const [message, setMessage] = useState<string | null>(null);

  async function saveSharing() {
    setMessage(null);
    try {
      await materialApi.update(item.material_id, { visibility, shared_with: visibility === "members" ? chosen : [] });
      onChanged();
    } catch (caught) {
      setMessage(hqErrorMessage(caught, "공유 범위를 바꾸지 못했습니다."));
    }
  }

  async function attach(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setUpload({ status: "error", message: "파일은 4MB까지 올릴 수 있습니다." });
      return;
    }
    setUpload({ status: "uploading", percent: 0 });
    try {
      await materialApi.upload(item.material_id, file, (percent) => setUpload({ status: "uploading", percent }));
      setUpload({ status: "done" });
      onChanged();
    } catch (caught) {
      setUpload({ status: "error", message: hqErrorMessage(caught, "파일을 올리지 못했습니다.") });
    }
  }

  const changed =
    visibility !== item.visibility || (visibility === "members" && chosen.join() !== item.shared_with.map((person) => person.user_id).join());
  return (
    <div className="space-y-2 border-t border-border pt-2">
      <fieldset className="space-y-1">
        <legend className="text-xs font-bold">공유 범위</legend>
        {(Object.keys(VISIBILITY_LABEL) as HqMaterialVisibility[]).map((value) => (
          <label key={value} className="flex items-center gap-2 text-xs">
            <input type="radio" name={`visibility-${item.material_id}`} checked={visibility === value} onChange={() => setVisibility(value)} />
            {VISIBILITY_LABEL[value]}
          </label>
        ))}
      </fieldset>
      {visibility === "members" && (
        <fieldset className="space-y-1 pl-4">
          <legend className="sr-only">공유할 구성원</legend>
          {recipients.length === 0 && <p className="text-xs text-muted-foreground">3층 구성원이 없습니다.</p>}
          {recipients.map((person) => (
            <label key={person.user_id} className="flex items-center gap-2 text-xs">
              <Checkbox
                checked={chosen.includes(person.user_id)}
                onCheckedChange={(checked) =>
                  setChosen((current) => (checked === true ? [...current, person.user_id] : current.filter((id) => id !== person.user_id)))
                }
              />
              {person.character_name}
            </label>
          ))}
        </fieldset>
      )}
      <Button type="button" size="sm" disabled={!changed} onClick={saveSharing}>
        공유 범위 저장
      </Button>
      {message && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {message}
        </p>
      )}
      {!item.file && item.visibility !== "withdrawn" && (
        <div className="space-y-1">
          <Label htmlFor={`attach-${item.material_id}`} className="text-xs">
            파일 붙이기 (4MB 이하)
          </Label>
          <Input id={`attach-${item.material_id}`} type="file" accept={ACCEPT} onChange={(event) => void attach(event.target.files?.[0])} />
          <UploadStatus state={upload} />
        </div>
      )}
      <p className="text-xs text-muted-foreground break-keep">이미 내려받은 파일은 공유를 회수해도 받은 사람 기기에 남습니다.</p>
    </div>
  );
}
