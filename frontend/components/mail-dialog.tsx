"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Check, Copy, FileText, Mail, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, sendContact } from "@/lib/api";
import type { ContactAttachment } from "@/lib/api";

// 화면에 보이는 받는 주소 (복사·메일 앱 공통). 값은 NEXT_PUBLIC_CONTACT_EMAIL 한 곳에서만 정한다.
// 서버 발송(/contact)의 실제 받는 주소는 백엔드 CONTACT_TO_EMAIL이 정한다.
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
const MAX_ATTACHMENTS = 3;
// 배포 백엔드 요청 크기 한도 때문에 첨부파일은 합계 3MB까지 보낸다.
const MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024;
// 백엔드 ContactRequest와 같은 기준. 최종 검증은 백엔드가 한다.
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const HINT_CLASS = "text-xs text-muted-foreground";

type SendState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent" }
  | { status: "error"; message: string };

/** 파일 내용을 data URL에서 앞부분을 뗀 base64 문자열로 읽는다. */
function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("파일을 읽을 수 없습니다."));
    reader.readAsDataURL(file);
  });
}

type MailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MailDialog({ open, onOpenChange }: MailDialogProps) {
  const [replyEmail, setReplyEmail] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [copied, setCopied] = useState(false);
  const [send, setSend] = useState<SendState>({ status: "idle" });

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 보내기 버튼이 흐린 이유. 칸 아래에 짧게 보여 준다.
  const trimmedEmail = replyEmail.trim();
  const emailHint = !trimmedEmail
    ? "회신받을 이메일을 입력해 주세요"
    : EMAIL_PATTERN.test(trimmedEmail)
      ? ""
      : "이메일 형식을 확인해 주세요 (예: you@example.com)";
  const messageHint = message.trim() ? "" : "내용을 입력해 주세요";
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const fileHint = totalBytes > MAX_TOTAL_ATTACHMENT_BYTES ? "첨부파일은 합계 3MB까지 보낼 수 있어요" : "";
  const canSend = !emailHint && !messageHint && !fileHint;
  const showHints = send.status !== "sent";

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleAddFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected].slice(0, MAX_ATTACHMENTS));
    }
    event.target.value = "";
  }

  function handleRemoveFile(indexToRemove: number) {
    setFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend || send.status === "sending") return;

    setSend({ status: "sending" });
    try {
      const attachments: ContactAttachment[] = await Promise.all(
        files.map(async (file) => ({ file_name: file.name, content_base64: await readAsBase64(file) }))
      );
      await sendContact({ reply_email: trimmedEmail, message: message.trim(), attachments });
      setSend({ status: "sent" });
      setReplyEmail("");
      setMessage("");
      setFiles([]);
    } catch (error) {
      // 백엔드가 준 실패 이유를 그대로 보여 준다. 응답이 없으면(연결 실패) 안내 문구.
      const detail =
        error instanceof ApiError
          ? (error.detail ?? `메일을 보내지 못했습니다. (오류 ${error.status})`)
          : "메일 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 메일 앱으로 보내 주세요.";
      setSend({ status: "error", message: detail });
    }
  }

  // 서버 발송 대신 기본 메일 앱으로 보내는 방법 (첨부파일은 메일 앱에서 직접 첨부)
  function handleOpenMailApp() {
    const trimmedMessage = message.trim();

    const lines = [];
    if (replyEmail.trim()) {
      lines.push(`회신받을 이메일: ${replyEmail.trim()}`, "");
    }
    lines.push(trimmedMessage);
    if (files.length > 0) {
      lines.push(
        "",
        `[선택한 첨부파일: ${files.map((file) => file.name).join(", ")} — 메일 앱에서 직접 첨부해 주세요]`
      );
    }

    const subject = encodeURIComponent("[TIDEQUUS] 문의 메일");
    const body = encodeURIComponent(lines.join("\n"));
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 rounded-2xl p-6 sm:max-w-lg">
        <DialogHeader className="flex-row items-start gap-3 pr-8">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
            <Mail aria-hidden="true" className="size-5" />
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-lg font-semibold">메일 보내기</DialogTitle>
            <DialogDescription>
              아래에서 바로 보내거나, 본인 메일함에서 직접 발송하셔도 됩니다.
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-xs text-muted-foreground">
            받는 사람 · 클릭하면 메일 주소가 복사됩니다
          </p>
          <button
            type="button"
            onClick={handleCopyEmail}
            disabled={!CONTACT_EMAIL}
            className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-base font-semibold underline underline-offset-4 hover:text-primary"
          >
            <span>{CONTACT_EMAIL || "주소 설정 안 됨 (NEXT_PUBLIC_CONTACT_EMAIL)"}</span>
            {copied ? (
              <Check aria-hidden="true" className="size-4 text-emerald-600" />
            ) : (
              <Copy aria-hidden="true" className="size-4 text-muted-foreground" />
            )}
          </button>
          {copied && (
            <span className="ml-2 text-xs text-emerald-600">복사되었습니다</span>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            메일 주소를 복사해 본인 메일함에서 발송하셔도 됩니다. 아래 양식으로 보내면 바로 전달됩니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reply-email" className="text-xs text-muted-foreground">
              회신받을 이메일
            </Label>
            <Input
              id="reply-email"
              type="email"
              placeholder="you@example.com"
              value={replyEmail}
              onChange={(event) => {
                setReplyEmail(event.target.value);
                setSend({ status: "idle" });
              }}
              aria-invalid={Boolean(trimmedEmail && emailHint)}
              aria-describedby={showHints && emailHint ? "reply-email-hint" : undefined}
              className="h-10"
            />
            {showHints && emailHint && (
              <p id="reply-email-hint" className={HINT_CLASS}>
                {emailHint}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mail-message" className="text-xs text-muted-foreground">
              내용
            </Label>
            <Textarea
              id="mail-message"
              rows={5}
              placeholder="전달할 내용을 입력하세요"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setSend({ status: "idle" });
              }}
              aria-describedby={showHints && messageHint ? "mail-message-hint" : undefined}
            />
            {showHints && messageHint && (
              <p id="mail-message-hint" className={HINT_CLASS}>
                {messageHint}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              첨부파일 (선택, 최대 {MAX_ATTACHMENTS}개 · 합계 3MB) — 이미지 또는 PDF/TXT/DOC/HWP 첨부 가능
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddFiles}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.doc,.docx,.hwp"
                multiple
                onChange={handleAddFiles}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={files.length >= MAX_ATTACHMENTS}
                onClick={() => imageInputRef.current?.click()}
              >
                <Paperclip className="size-3.5" />
                이미지 선택
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={files.length >= MAX_ATTACHMENTS}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileText className="size-3.5" />
                파일 선택
              </Button>
            </div>

            {files.length > 0 && (
              <ul className="space-y-1 pt-1">
                {files.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1 text-xs"
                  >
                    <span className="truncate">{file.name}</span>
                    <button
                      type="button"
                      aria-label={`${file.name} 제거`}
                      onClick={() => handleRemoveFile(index)}
                      className="ml-2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {fileHint && (
              <p role="alert" className="text-xs text-destructive">
                {fileHint}
              </p>
            )}
          </div>

          {(send.status === "sent" || send.status === "error") && (
            <p
              role={send.status === "error" ? "alert" : "status"}
              className={
                send.status === "sent"
                  ? "rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground"
                  : "rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
              }
            >
              {send.status === "sent" ? "보냈어요. 확인 후 적어 주신 이메일로 회신드릴게요." : send.message}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!message.trim() || !CONTACT_EMAIL}
              onClick={handleOpenMailApp}
              className="text-muted-foreground"
            >
              메일 앱으로 보내기
            </Button>
            <Button type="submit" disabled={!canSend || send.status === "sending"} className="px-6">
              {send.status === "sending" ? "보내는 중…" : "보내기"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
