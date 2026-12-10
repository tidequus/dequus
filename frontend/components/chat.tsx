"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { cn } from "cn";
import { API_BASE_URL } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Message = { role: string; text: string };

type ChatResponse = { answer: string };

export function Chat() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);

  const conversation = useRef<HTMLElement>(null);

  useEffect(() => {
    const panel = conversation.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [messages, sending]);

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || sending) return;

    setMessages((previous) => [...previous, { role: "나", text }]);
    setQuestion("");
    setSending(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      if (!response.ok) throw new Error("요청 실패");

      const { answer }: ChatResponse = await response.json();
      setMessages((previous) => [
        ...previous,
        { role: "드래곤케이", text: answer },
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        { role: "오류", text: "백엔드에 연결할 수 없습니다." },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section
        ref={conversation}
        role="log"
        aria-label="대화 기록"
        className="min-h-0 flex-1 overflow-y-auto wrap-anywhere"
      >
        {messages.map((message, index) => {
          const mine = message.role === "나";
          return (
            <article
              key={index}
              aria-label={mine ? "내 질문" : message.role}
              className={cn(
                "leading-relaxed whitespace-pre-wrap",
                mine
                  ? "mt-6 mb-3 ml-auto w-fit max-w-[80%] rounded-xl bg-muted px-3 py-2"
                  : "mb-6"
              )}
            >
              {!mine && <strong>{message.role}</strong>}
              <div>{message.text}</div>
            </article>
          );
        })}
        {sending && (
          <p className="text-muted-foreground">드래곤케이가 답변을 준비하고 있습니다.</p>
        )}
      </section>
      <form onSubmit={sendQuestion} className="flex items-center gap-2 py-2">
        <Label htmlFor="question">질문</Label>
        <Input
          id="question"
          placeholder="수성은 어디야?"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          required
          className="min-w-0 flex-1"
        />
        <Button disabled={sending} type="submit">
          {sending ? "응답 대기 중" : "보내기"}
        </Button>
      </form>
    </>
  );
}
