"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getTitanicSummary } from "@/lib/api";
import type { TitanicSummary } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";

const STEPS = [
  "1. 데이터 탐색",
  "2. 전처리",
  "3. 모델 학습",
  "4. 생존 예측",
] as const;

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

const MODEL_SCORES = [
  { name: "Logistic Regression", accuracy: 79 },
  { name: "Decision Tree", accuracy: 77 },
  { name: "Random Forest", accuracy: 82 },
  { name: "KNN", accuracy: 75 },
] as const;

type Gender = "female" | "male";
type PassengerClass = "1" | "2" | "3";

function predictDummySurvival(
  gender: Gender,
  age: number,
  passengerClass: PassengerClass
): "생존" | "사망" {
  // 백엔드 연동 전 더미 예측 로직 (여성 또는 1·2등석 어린이는 생존으로 표시)
  if (gender === "female") {
    return passengerClass === "3" && age > 40 ? "사망" : "생존";
  }
  if (age <= 12 && passengerClass !== "3") {
    return "생존";
  }
  return "사망";
}

export function TitanicDashboard() {
  const [summaryStats, setSummaryStats] = useState<SummaryStat[]>(
    INITIAL_SUMMARY_STATS
  );
  const [gender, setGender] = useState<Gender>("female");
  const [age, setAge] = useState("25");
  const [passengerClass, setPassengerClass] = useState<PassengerClass>("1");
  const [prediction, setPrediction] = useState<"생존" | "사망">("생존");
  const [step, setStep] = useState<string>(STEPS[1]);
  const isPreprocessing = step === STEPS[1];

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

  function handlePredict(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAge = Number(age);
    const safeAge = Number.isFinite(numericAge) ? numericAge : 25;
    setPrediction(predictDummySurvival(gender, safeAge, passengerClass));
  }

  return (
    <Card className="mx-auto max-w-6xl p-6">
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

      <Tabs value={step} onValueChange={setStep}>
        <TabsList
          variant="line"
          aria-label="프로젝트 단계"
          className="grid h-auto w-full grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {STEPS.map((step) => (
            <TabsTrigger key={step} value={step} className="justify-start">
              {step}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <h2 className="mt-6 text-lg font-semibold tracking-tight">
        01 데이터 탐색
      </h2>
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

      {/* 탭 전환 시 선택값이 유지되도록 언마운트하지 않고 숨긴다. */}
      <div className="mt-6" hidden={!isPreprocessing}>
        <Separator className="mb-6" />
        <TitanicFeatureTable />
      </div>

      <div
        className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
        hidden={isPreprocessing}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              알고리즘 성능 비교
            </CardTitle>
            <CardDescription>정확도 · 예시 데이터</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {MODEL_SCORES.map((model) => (
              <div key={model.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span>{model.name}</span>
                  <span className="font-medium tabular-nums">
                    {model.accuracy}%
                  </span>
                </div>
                <Progress
                  value={model.accuracy}
                  aria-label={`${model.name} 정확도`}
                  className="h-2"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              나의 생존 가능성 예측
            </CardTitle>
            <CardDescription>내가 타이타닉에 탑승했다면?</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePredict} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="titanic-gender">성별</Label>
                <Select
                  value={gender}
                  onValueChange={(value) => setGender(value as Gender)}
                >
                  <SelectTrigger id="titanic-gender" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">여성</SelectItem>
                    <SelectItem value="male">남성</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="titanic-age">나이</Label>
                <Input
                  id="titanic-age"
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="titanic-pclass">객실 등급</Label>
                <Select
                  value={passengerClass}
                  onValueChange={(value) =>
                    setPassengerClass(value as PassengerClass)
                  }
                >
                  <SelectTrigger id="titanic-pclass" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1등석</SelectItem>
                    <SelectItem value="2">2등석</SelectItem>
                    <SelectItem value="3">3등석</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="h-10 w-full">
                생존 예측하기
              </Button>

              <div className="rounded-lg border border-border bg-muted/30 p-4 text-center">
                <p className="text-xs text-muted-foreground">예측 결과 예시</p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    prediction === "생존"
                      ? "text-emerald-500"
                      : "text-destructive"
                  }`}
                >
                  {prediction}
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Card>
  );
}
