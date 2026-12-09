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

const RECIPIENT_EMAIL = "tidequus@gmail.com";
const MAX_ATTACHMENTS = 3;

type MailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MailDialog({ open, onOpenChange }: MailDialogProps) {
  const [replyEmail, setReplyEmail] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [copied, setCopied] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(RECIPIENT_EMAIL);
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage) return;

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

    const subject = encodeURIComponent("[데쿠스] 문의 메일");
    const body = encodeURIComponent(lines.join("\n"));
    window.location.href = `mailto:${RECIPIENT_EMAIL}?subject=${subject}&body=${body}`;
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
            className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-base font-semibold underline underline-offset-4 hover:text-primary"
          >
            <span>{RECIPIENT_EMAIL}</span>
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
            메일 주소를 복사해 본인 메일함에서 발송하셔도 됩니다. 아래 양식을 이용하면 기본 메일 앱으로 전송됩니다.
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
              onChange={(event) => setReplyEmail(event.target.value)}
              className="h-10"
            />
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
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              첨부파일 (선택, 최대 {MAX_ATTACHMENTS}개) — 이미지 또는 PDF/TXT/DOC/HWP 첨부 가능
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
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={!message.trim()} className="px-6">
              보내기
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
