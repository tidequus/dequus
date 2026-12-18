"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { RotateCcw, Send, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { ApiError, sendSeoulSession } from "@/lib/api";
import type { AllocationStrategy, SeoulSessionRequest, SeoulSessionResponse } from "@/lib/api";

type SliderField = "target_count" | "min_per_district" | "max_per_district";

// 진행바(슬라이더)로 조절하는 값과 범위
const SLIDERS: { key: SliderField; label: string; min: number; max: number; step: number }[] = [
  { key: "target_count", label: "신규 설치 목표(대)", min: 0, max: 5000, step: 50 },
  { key: "min_per_district", label: "자치구별 최소(대)", min: 0, max: 200, step: 1 },
  { key: "max_per_district", label: "자치구별 최대(대)", min: 1, max: 300, step: 1 },
];

// backend/seoul/strategy/ 의 전략 파일과 같은 key
const STRATEGIES: { key: AllocationStrategy; label: string }[] = [
  { key: "equal", label: "균등 배분" },
  { key: "proportional", label: "비례 배분" },
  { key: "weighted", label: "가중치 배분" },
  { key: "greedy", label: "탐욕 알고리즘" },
  { key: "integer_programming", label: "정수계획법" },
  { key: "genetic", label: "유전 알고리즘" },
];

// 채워진 트랙(배경 그라데이션)과 흰 손잡이로 그린 슬라이더
const SLIDER_CLASS = cn(
  "h-2 w-full cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
  "[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm",
  "[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-sm"
);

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            시뮬레이션 설정
          </h3>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">입력 예시</span>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={reset}>
            <RotateCcw aria-hidden="true" />
            초기화
          </Button>
          <Button type="submit" disabled={submit.status === "sending"}>
            <Send aria-hidden="true" />
            {submit.status === "sending" ? "전송 중…" : "전송"}
          </Button>
        </div>
      </div>

      <div className="mt-4 grid items-end gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-[7rem_repeat(3,minmax(0,1fr))_11rem]">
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

        {SLIDERS.map((slider) => {
          const value = sliders[slider.key];
          const percent = ((value - slider.min) / (slider.max - slider.min)) * 100;
          return (
            <div key={slider.key} className="space-y-3 pb-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={`session-${slider.key}`} className={fieldLabel}>
                  {slider.label}
                </Label>
                <span className="text-sm font-semibold tabular-nums">{value.toLocaleString("ko-KR")}</span>
              </div>
              <input
                id={`session-${slider.key}`}
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={value}
                onChange={(event) => updateSlider(slider.key, Number(event.target.value))}
                className={SLIDER_CLASS}
                style={{
                  background: `linear-gradient(to right, var(--primary) ${percent}%, color-mix(in oklch, var(--primary) 22%, var(--muted)) ${percent}%)`,
                }}
              />
            </div>
          );
        })}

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

      <p className="mt-4 text-xs text-muted-foreground">
        서울 25개 구 · 전송하면 선택한 전략으로 구별 배분 수량과 예상 검거율을 계산합니다. 아래 지도는 바뀌지 않습니다.
      </p>

      {(submit.status === "ok" || submit.status === "error") && (
        <p
          role={submit.status === "error" ? "alert" : "status"}
          className={cn(
            "mt-3 rounded-lg px-3 py-2 text-xs",
            submit.status === "ok" ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"
          )}
        >
          {submit.status === "ok"
            ? `구별 배분을 계산했습니다. ${submit.result.year}년 · ${submit.result.strategy_label} · ${submit.result.target_count.toLocaleString("ko-KR")}대를 ${submit.result.district_count}개 구에 배분 → 서울 전체 검거율 ${formatRate(submit.result.current_arrest_rate)} → ${formatRate(submit.result.expected_arrest_rate)} (예상)`
            : submit.message}
        </p>
      )}

      {submit.status === "ok" && <AllocationResult result={submit.result} />}
    </form>
  );
}

function formatRate(rate: number) {
  return `${rate.toFixed(2)}%`;
}

/** 전송 결과: 구별 배분 수량 표 (많이 배분한 구부터) */
function AllocationResult({ result }: { result: SeoulSessionResponse }) {
  const rows = [...result.allocations].sort(
    (a, b) => b.added_cctv - a.added_cctv || a.district.localeCompare(b.district, "ko")
  );
  return (
    <div className="mt-3 space-y-2">
      <div className="max-h-80 overflow-y-auto rounded-lg border border-border">
        <Table>
          <TableHeader className="sticky top-0 bg-card">
            <TableRow>
              <TableHead>자치구</TableHead>
              <TableHead className="text-right">추가 배분(대)</TableHead>
              <TableHead className="text-right">기존 CCTV(대)</TableHead>
              <TableHead className="text-right">현재 검거율</TableHead>
              <TableHead className="text-right">예상 검거율</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.district}>
                <TableCell className="font-medium">{row.district}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {row.added_cctv.toLocaleString("ko-KR")}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {row.current_cctv.toLocaleString("ko-KR")}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatRate(row.current_arrest_rate)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatRate(row.expected_arrest_rate)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs break-keep text-foreground">
        {result.strategy_label}: {result.strategy_description}
      </p>
      <p className="text-[11px] break-keep text-muted-foreground">
        가정: 예상 검거율 = 현재 검거율 + b·ln((기존+추가)/기존), b = {result.model_coefficient} (25개 구의 검거율과
        인구 1만 명당 CCTV 로그 회귀, 상관계수 {result.model_correlation}). 단면 자료의 상관에서 얻은 추정치이며 인과 효과는
        아닙니다.
      </p>
    </div>
  );
}
