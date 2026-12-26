"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  BookUser,
  Inbox,
  Mail,
  PenLine,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ApiError, getMails, sendMail } from "@/lib/api";
import type { MailItem, MailListResponse } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

// 페이지 번호를 한 번에 보여 주는 개수 (페이지당 메일 수 20개는 백엔드가 정한다)
const PAGE_BLOCK_SIZE = 10;
// 백엔드 MailSendRequest와 같은 기준
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type View = "list" | "compose";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string; status_code?: number }
  | { status: "ready"; data: MailListResponse };

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return typeof error.detail === "string" ? error.detail : fallback;
  return "백엔드에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.";
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function LoginNotice({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-border p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button asChild className="mt-4">
        <Link href="/login?next=/admin/mail">로그인</Link>
      </Button>
    </div>
  );
}

function MailRow({ mail, open, onToggle }: { mail: MailItem; open: boolean; onToggle: () => void }) {
  const inbound = mail.direction === "inbound";
  const counterpart = inbound ? (mail.reply_to_email ?? "회신 주소 없음") : mail.to_email;
  const panelId = `mail-${mail.id}`;
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-muted/50"
      >
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            inbound ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"
          )}
        >
          {inbound ? "받은 메일" : "보낸 메일"}
        </span>
        <span className="w-44 shrink-0 truncate text-muted-foreground max-sm:hidden">{counterpart}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{mail.subject}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatDate(mail.created_at)}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <div id={panelId} className="space-y-3 bg-muted/30 px-4 py-4 text-sm">
          <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[6rem_1fr]">
            <dt className="text-muted-foreground">보낸 주소</dt>
            <dd className="break-all">{mail.from_email}</dd>
            <dt className="text-muted-foreground">받는 주소</dt>
            <dd className="break-all">{mail.to_email}</dd>
            <dt className="text-muted-foreground">회신 주소</dt>
            <dd className="break-all">{mail.reply_to_email ?? "-"}</dd>
            {mail.attachment_names.length > 0 && (
              <>
                <dt className="text-muted-foreground">첨부파일</dt>
                <dd className="break-all">{mail.attachment_names.join(", ")}</dd>
              </>
            )}
          </dl>
          <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-3">{mail.body}</p>
        </div>
      )}
    </li>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  const blockStart = Math.floor((page - 1) / PAGE_BLOCK_SIZE) * PAGE_BLOCK_SIZE + 1;
  const blockEnd = Math.min(blockStart + PAGE_BLOCK_SIZE - 1, totalPages);
  const pages = Array.from({ length: blockEnd - blockStart + 1 }, (_, index) => blockStart + index);
  const navButton = "size-8 p-0";
  return (
    <nav aria-label="메일 목록 페이지" className="flex flex-wrap items-center justify-center gap-1">
      <Button
        type="button"
        variant="outline"
        className={navButton}
        aria-label="이전 페이지 묶음"
        disabled={blockStart === 1}
        onClick={() => onChange(blockStart - 1)}
      >
        <ChevronsLeft />
      </Button>
      <Button
        type="button"
        variant="outline"
        className={navButton}
        aria-label="이전 페이지"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft />
      </Button>
      {pages.map((number) => (
        <Button
          key={number}
          type="button"
          variant={number === page ? "default" : "ghost"}
          className={cn(navButton, "tabular-nums")}
          aria-current={number === page ? "page" : undefined}
          onClick={() => onChange(number)}
        >
          {number}
        </Button>
      ))}
      <Button
        type="button"
        variant="outline"
        className={navButton}
        aria-label="다음 페이지"
        disabled={page === totalPages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight />
      </Button>
      <Button
        type="button"
        variant="outline"
        className={navButton}
        aria-label="다음 페이지 묶음"
        disabled={blockEnd === totalPages}
        onClick={() => onChange(blockEnd + 1)}
      >
        <ChevronsRight />
      </Button>
    </nav>
  );
}

function MailList({ accessToken, refreshKey }: { accessToken: string; refreshKey: number }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getMails(accessToken, page)
      .then((data) => {
        if (active) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: "error",
          message: errorMessage(error, "메일 목록을 불러오지 못했습니다."),
          status_code: error instanceof ApiError ? error.status : undefined,
        });
      });
    return () => {
      active = false;
    };
  }, [accessToken, page, refreshKey]);

  function changePage(next: number) {
    setOpenId(null);
    setState({ status: "loading" });
    setPage(next);
  }

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">메일 목록을 불러오는 중입니다…</p>;
  }
  if (state.status === "error") {
    if (state.status_code === 401) return <LoginNotice message={state.message} />;
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.message}
      </p>
    );
  }

  const { data } = state;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        전체 {data.total_count.toLocaleString("ko-KR")}통 · {data.page}/{data.total_pages}페이지
      </p>
      {data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-border py-12 text-sm text-muted-foreground">
          <Inbox aria-hidden="true" className="size-6" />
          메일이 없습니다.
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {data.items.map((mail) => (
            <MailRow
              key={mail.id}
              mail={mail}
              open={openId === mail.id}
              onToggle={() => setOpenId((current) => (current === mail.id ? null : mail.id))}
            />
          ))}
        </ul>
      )}
      {data.total_pages > 1 && <Pagination page={data.page} totalPages={data.total_pages} onChange={changePage} />}
    </div>
  );
}

type SendState = { status: "idle" } | { status: "sending" } | { status: "error"; message: string; status_code?: number };

function MailCompose({ accessToken, onSent }: { accessToken: string; onSent: () => void }) {
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [send, setSend] = useState<SendState>({ status: "idle" });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSend({ status: "sending" });
    try {
      await sendMail(accessToken, { to_email: toEmail.trim(), subject: subject.trim(), body: body.trim() });
      onSent();
    } catch (error) {
      setSend({
        status: "error",
        message: errorMessage(error, "메일을 보내지 못했습니다."),
        status_code: error instanceof ApiError ? error.status : undefined,
      });
    }
  }

  if (send.status === "error" && send.status_code === 401) return <LoginNotice message={send.message} />;

  // 보내기 버튼이 흐린 이유. 칸 아래에 짧게 보여 준다. 최종 검증은 백엔드(MailSendRequest)가 한다.
  const trimmedTo = toEmail.trim();
  const toHint = !trimmedTo
    ? "받는 사람 이메일을 입력해 주세요"
    : EMAIL_PATTERN.test(trimmedTo)
      ? ""
      : "이메일 형식을 확인해 주세요 (예: name@example.com)";
  const subjectHint = subject.trim() ? "" : "제목을 입력해 주세요";
  const bodyHint = body.trim() ? "" : "내용을 입력해 주세요";
  const ready = !toHint && !subjectHint && !bodyHint;
  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="space-y-1.5">
        <Label htmlFor="compose-to" className="text-xs font-semibold">
          받는 사람
        </Label>
        <Input
          id="compose-to"
          type="email"
          placeholder="name@example.com"
          value={toEmail}
          onChange={(event) => setToEmail(event.target.value)}
          aria-invalid={Boolean(trimmedTo && toHint)}
          aria-describedby={toHint ? "compose-to-hint" : undefined}
        />
        {toHint && (
          <p id="compose-to-hint" className="text-xs text-muted-foreground">
            {toHint}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="compose-subject" className="text-xs font-semibold">
          제목
        </Label>
        <Input
          id="compose-subject"
          maxLength={200}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          aria-describedby={subjectHint ? "compose-subject-hint" : undefined}
        />
        {subjectHint && (
          <p id="compose-subject-hint" className="text-xs text-muted-foreground">
            {subjectHint}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="compose-body" className="text-xs font-semibold">
          내용
        </Label>
        <Textarea
          id="compose-body"
          rows={10}
          maxLength={10000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          aria-describedby={bodyHint ? "compose-body-hint" : undefined}
        />
        {bodyHint && (
          <p id="compose-body-hint" className="text-xs text-muted-foreground">
            {bodyHint}
          </p>
        )}
      </div>
      {send.status === "error" && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {send.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={!ready || send.status === "sending"}>
          <Send aria-hidden="true" />
          {send.status === "sending" ? "보내는 중…" : "보내기"}
        </Button>
      </div>
    </form>
  );
}

export function MailManager() {
  const accessToken = useAppStore((state) => state.accessToken);
  const [view, setView] = useState<View>("list");
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState("");

  function handleSent() {
    setNotice("보냈어요. 보낸 메일은 목록에서 확인할 수 있어요.");
    setRefreshKey((key) => key + 1);
    setView("list");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <Mail aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">메일 관리</h1>
            <p className="text-sm text-muted-foreground">운영실 · 메일 관리자</p>
          </div>
          <div role="group" aria-label="메일 화면 선택" className="ml-1 flex gap-2">
            <Button
              type="button"
              variant={view === "list" ? "default" : "outline"}
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <Inbox aria-hidden="true" />
              메일 목록
            </Button>
            <Button
              type="button"
              variant={view === "compose" ? "default" : "outline"}
              aria-pressed={view === "compose"}
              onClick={() => {
                setNotice("");
                setView("compose");
              }}
            >
              <PenLine aria-hidden="true" />
              메일 쓰기
            </Button>
            <Button asChild variant="outline">
              <Link href="/admin/mail/address-book">
                <BookUser aria-hidden="true" />
                주소록
              </Link>
            </Button>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href="/hq/4">
            <ArrowLeft aria-hidden="true" />
            4층 AI Agent Studio로
          </Link>
        </Button>
      </header>

      <Separator />

      {notice && view === "list" && (
        <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
          {notice}
        </p>
      )}

      {view === "list" ? (
        <MailList accessToken={accessToken} refreshKey={refreshKey} />
      ) : (
        <MailCompose accessToken={accessToken} onSent={handleSent} />
      )}
    </div>
  );
}
