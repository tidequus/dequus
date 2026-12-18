"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ApiError, sendSeoulSession } from "@/lib/api";
import type { AllocationStrategy, SeoulSessionRequest, SeoulSessionResponse } from "@/lib/api";

type SliderField = "target_count" | "min_per_district" | "max_per_district";

// 진행바(슬라이더)로 조절하는 값과 범위
const SLIDERS: { key: SliderField; label: string; min: number; max: number; step: number }[] = [
  { key: "target_count", label: "신규 설치 목표", min: 0, max: 5000, step: 50 },
  { key: "min_per_district", label: "자치구별 최소", min: 0, max: 200, step: 1 },
  { key: "max_per_district", label: "자치구별 최대", min: 1, max: 300, step: 1 },
];

// backend/seoul/strategy/ 의 전략 파일과 같은 key
const STRATEGIES: { key: AllocationStrategy; label: string }[] = [
  { key: "equal", label: "균등 배분" },
  { key: "proportional", label: "비례 배분" },
  { key: "weighted", label: "가중치 배분" },
  { key: "greedy", label: "탐욕 알고리즘" },
  { key: "integer_programming", label: "정수계획법" },
];

const DEFAULT_YEAR = "2027";
const DEFAULT_SLIDERS: Record<SliderField, number> = {
  target_count: 1000,
  min_per_district: 10,
  max_per_district: 150,
};
const DEFAULT_STRATEGY: AllocationStrategy = "integer_programming";

type SubmitState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "ok"; result: SeoulSessionResponse }
  | { status: "error"; message: string };

export function AllocationSettings() {
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [sliders, setSliders] = useState(DEFAULT_SLIDERS);
  const [strategy, setStrategy] = useState<AllocationStrategy>(DEFAULT_STRATEGY);
  const [submit, setSubmit] = useState<SubmitState>({ status: "idle" });

  function updateSlider(key: SliderField, value: number) {
    setSliders((current) => ({ ...current, [key]: value }));
    setSubmit({ status: "idle" });
  }

  function reset() {
    setYear(DEFAULT_YEAR);
    setSliders(DEFAULT_SLIDERS);
    setStrategy(DEFAULT_STRATEGY);
    setSubmit({ status: "idle" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const yearNumber = Number(year);
    if (year.trim() === "" || !Number.isInteger(yearNumber)) {
      setSubmit({ status: "error", message: "배분 연도를 정수로 입력해 주세요." });
      return;
    }

    // 화면 상태값 묶음(세션)을 그대로 전송한다. 검증은 백엔드가 한다.
    const session: SeoulSessionRequest = { year: yearNumber, ...sliders, strategy };
    setSubmit({ status: "sending" });
    try {
      setSubmit({ status: "ok", result: await sendSeoulSession(session) });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? typeof error.detail === "string"
            ? error.detail
            : "입력값 형식이 올바르지 않습니다."
          : "백엔드에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.";
      setSubmit({ status: "error", message });
    }
  }

  const fieldLabel = "text-xs font-semibold text-foreground";

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border p-4 md:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          시뮬레이션 설정
        </h3>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">입력 예시</span>
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="session-year" className={fieldLabel}>
            배분 연도
          </Label>
          <Input
            id="session-year"
            type="number"
            inputMode="numeric"
            step={1}
            value={year}
            onChange={(event) => {
              setYear(event.target.value);
              setSubmit({ status: "idle" });
            }}
          />
        </div>

        {SLIDERS.map((slider) => (
          <div key={slider.key} className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`session-${slider.key}`} className={fieldLabel}>
                {slider.label}
              </Label>
              <span className="text-sm font-semibold tabular-nums">
                {sliders[slider.key].toLocaleString("ko-KR")}대
              </span>
            </div>
            <input
              id={`session-${slider.key}`}
              type="range"
              min={slider.min}
              max={slider.max}
              step={slider.step}
              value={sliders[slider.key]}
              onChange={(event) => updateSlider(slider.key, Number(event.target.value))}
              className="h-2 w-full cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>{slider.min.toLocaleString("ko-KR")}</span>
              <span>{slider.max.toLocaleString("ko-KR")}</span>
            </div>
          </div>
        ))}

        <div className="space-y-1.5">
          <Label htmlFor="session-strategy" className={fieldLabel}>
            배분 전략
          </Label>
          <Select
            value={strategy}
            onValueChange={(value) => {
              const next = STRATEGIES.find((item) => item.key === value);
              if (next) setStrategy(next.key);
              setSubmit({ status: "idle" });
            }}
          >
            <SelectTrigger id="session-strategy" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STRATEGIES.map((item) => (
                <SelectItem key={item.key} value={item.key}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">서울 25개 구 · 입력값만 확인하며 아래 지도는 바뀌지 않습니다.</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={reset}>
            <RotateCcw aria-hidden="true" />
            초기화
          </Button>
          <Button type="submit" disabled={submit.status === "sending"}>
            {submit.status === "sending" ? "전송 중…" : "조건 확인"}
          </Button>
        </div>
      </div>

      {(submit.status === "ok" || submit.status === "error") && (
        <p
          role={submit.status === "error" ? "alert" : "status"}
          className={cn(
            "mt-3 rounded-lg px-3 py-2 text-xs",
            submit.status === "ok" ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"
          )}
        >
          {submit.status === "ok"
            ? `조건을 확인했습니다. ${submit.result.year}년 · ${submit.result.strategy_label} · 목표 ${submit.result.target_count.toLocaleString("ko-KR")}대를 ${submit.result.district_count}개 구에 배분(구당 평균 ${submit.result.average_per_district}대, 가능 범위 ${submit.result.min_total.toLocaleString("ko-KR")}~${submit.result.max_total.toLocaleString("ko-KR")}대).`
            : submit.message}
        </p>
      )}
    </form>
  );
}
