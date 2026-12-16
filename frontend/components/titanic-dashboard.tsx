"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { List, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTitanicSummary } from "@/lib/api";
import type { PreprocessResponse, TitanicSummary } from "@/lib/api";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  TitanicFeatureTable,
  TitanicPreprocessResult,
} from "@/components/titanic-feature-table";
import {
  TitanicModelScores,
  TitanicPredictions,
} from "@/components/titanic-model-sections";
import { cn } from "@/lib/utils";

type SectionId = "explore" | "preprocess" | "result" | "training" | "prediction";

const SECTION_GROUPS: {
  title: string;
  items: { id: SectionId; number: string; label: string }[];
}[] = [
  {
    title: "데이터 준비",
    items: [
      { id: "explore", number: "01", label: "데이터 탐색" },
      { id: "preprocess", number: "02", label: "데이터 진단 및 전처리" },
      { id: "result", number: "03", label: "전처리 결과 (적용 후)" },
    ],
  },
  {
    title: "모델 학습과 예측",
    items: [
      { id: "training", number: "04", label: "모델 학습" },
      { id: "prediction", number: "05", label: "생존 예측" },
    ],
  },
];

type SummaryKey = keyof TitanicSummary;

type SummaryStat = {
  key: SummaryKey;
  label: string;
  unit: string;
  value: number | string;
};

const INITIAL_SUMMARY_STATS: SummaryStat[] = [
  { key: "count", label: "학습 데이터", unit: "명", value: "-" },
  { key: "test_count", label: "테스트 데이터", unit: "명", value: "-" },
  { key: "survivor_count", label: "학습 데이터 생존자", unit: "명", value: "-" },
  { key: "survival_rate", label: "학습 데이터 생존율", unit: "%", value: "-" },
];

const SUMMARY_LINKS: Record<SummaryKey, string> = {
  count: "/titanic/train",
  test_count: "/titanic/test",
  survivor_count: "/titanic/survivors",
  survival_rate: "",
};

export function TitanicDashboard() {
  const [summaryStats, setSummaryStats] = useState<SummaryStat[]>(
    INITIAL_SUMMARY_STATS
  );
  const [tocOpen, setTocOpen] = useState(true);
  const [section, setSection] = useState<SectionId>("explore");
  // 04·05는 학습을 실행하므로 처음 열 때만 요청하고, 이후에는 결과를 유지한다.
  const [visited, setVisited] = useState<SectionId[]>(["explore"]);
  const [preprocessResult, setPreprocessResult] =
    useState<PreprocessResponse | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchTitanicSummary() {
      try {
        const summary = await getTitanicSummary();
        if (!active) return;

        setSummaryStats(
          INITIAL_SUMMARY_STATS.map((stat) => {
            const value: unknown = summary[stat.key];
            return typeof value === "number" ? { ...stat, value } : stat;
          })
        );
      } catch {
        // 백엔드 미연결 시 초기값 유지
      }
    }

    fetchTitanicSummary();
    return () => {
      active = false;
    };
  }, []);

  function openSection(id: SectionId) {
    setSection(id);
    setVisited((previous) => (previous.includes(id) ? previous : [...previous, id]));
  }

  function handlePreprocessResult(result: PreprocessResponse | null) {
    setPreprocessResult(result);
    if (result) openSection("result");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex justify-end">
        <Button
          className="rounded-xl"
          onClick={() => setTocOpen((open) => !open)}
          aria-expanded={tocOpen}
          aria-controls="titanic-toc"
        >
          {tocOpen ? <X /> : <List />}
          {tocOpen ? "목차 닫기" : "목차 열기"}
        </Button>
      </div>

      {tocOpen && (
        <Card id="titanic-toc" className="p-6">
          <nav aria-label="프로젝트 목차" className="grid gap-6 md:grid-cols-2">
            {SECTION_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <p className="text-sm font-semibold">{group.title}</p>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const disabled = item.id === "result" && !preprocessResult;
                    const active = item.id === section;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => openSection(item.id)}
                          disabled={disabled}
                          aria-current={active ? "step" : undefined}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors",
                            active
                              ? "bg-muted font-semibold text-foreground"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                            disabled &&
                              "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground"
                          )}
                        >
                          <span className="tabular-nums">{item.number}</span>
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </Card>
      )}

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-7 shrink-0"
            >
              <path d="M7 7.5V3.5" />
              <path d="M9.5 7.5V4.5" />
              <path d="M4.5 13.5V7.5h7v6" />
              <path d="M11.5 10.5H15v3" />
              <path d="M2.5 13.5H15l1.5-1.3h5l-3.5 5.3H5L2.5 13.5Z" />
              <path d="M2.5 19.5Q4.1 20.8 5.7 19.5T8.9 19.5T12.1 19.5T15.3 19.5T18.5 19.5T21.5 19.5" />
            </svg>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                타이타닉 생존자 예측
              </h1>
              <p className="text-sm text-muted-foreground">
                Titanic · Machine Learning Project
              </p>
            </div>
          </div>

          <span className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
            실습 프로젝트 01
          </span>
        </div>

        <Separator className="my-4" />

        {/* 섹션 전환 시 입력값·결과가 유지되도록 언마운트하지 않고 숨긴다. */}
        <div className="rounded-xl border border-border p-4" hidden={section !== "explore"}>
          <h2 className="text-lg font-semibold tracking-tight">01 데이터 탐색</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {summaryStats.map((stat) => (
              <Card key={stat.key} size="sm">
                <CardHeader>
                  <CardDescription>{stat.label}</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {SUMMARY_LINKS[stat.key] ? (
                      <Link href={SUMMARY_LINKS[stat.key]} className="hover:underline">
                        {stat.value}
                        {typeof stat.value === "number" && stat.unit}
                      </Link>
                    ) : (
                      <>
                        {stat.value}
                        {typeof stat.value === "number" && stat.unit}
                      </>
                    )}
                  </CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border p-4" hidden={section !== "preprocess"}>
          <TitanicFeatureTable onResultChange={handlePreprocessResult} />
        </div>

        {preprocessResult && (
          <div className="rounded-xl border border-border p-4" hidden={section !== "result"}>
            <TitanicPreprocessResult result={preprocessResult} />
          </div>
        )}

        {visited.includes("training") && (
          <div className="rounded-xl border border-border p-4" hidden={section !== "training"}>
            <TitanicModelScores />
          </div>
        )}

        {visited.includes("prediction") && (
          <div className="rounded-xl border border-border p-4" hidden={section !== "prediction"}>
            <TitanicPredictions />
          </div>
        )}
      </Card>
    </div>
  );
}
