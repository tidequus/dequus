"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, getTitanicModelScores, predictPassenger } from "@/lib/api";
import type {
  ModelScoresResponse,
  PassengerPredictionRequest,
  PassengerPredictionResponse,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function formatScore(value: number | null) {
  return value === null ? "—" : value.toFixed(4);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError && typeof error.detail === "string"
    ? error.detail
    : fallback;
}

export function TitanicModelScores() {
  const [report, setReport] = useState<ModelScoresResponse | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchScores() {
      try {
        const data = await getTitanicModelScores();
        if (active) setReport(data);
      } catch (error) {
        if (active) {
          setLoadError(
            errorMessage(error, "모델 성능을 불러오지 못했습니다. 백엔드 연결을 확인하세요.")
          );
        }
      }
    }

    fetchScores();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-label="모델 학습" className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight">04 모델 학습</h2>
      <div className="space-y-1">
        <h3 className="text-base font-semibold">알고리즘 성능 비교</h3>
        <p className="text-sm text-muted-foreground">교차검증 평균 정확도 · train.csv</p>
      </div>

      {loadError ? (
        <p className="text-sm text-destructive">{loadError}</p>
      ) : !report ? (
        <p className="text-sm text-muted-foreground">교차검증 중...</p>
      ) : (
        <>
          <div className="space-y-4">
            {report.scores.map((score) => {
              const percent = score.accuracy * 100;
              return (
                <div key={score.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span>{score.name}</span>
                    <span className="font-medium tabular-nums">{percent.toFixed(1)}%</span>
                  </div>
                  <Progress
                    value={percent}
                    aria-label={`${score.name} 정확도`}
                    className="h-2"
                  />
                </div>
              );
            })}
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-base font-semibold">기준 성능</h3>
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>항목</TableHead>
                    <TableHead>정확도 (평균 ± Fold 표준편차)</TableHead>
                    <TableHead>F1</TableHead>
                    <TableHead>ROC-AUC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  <TableRow>
                    <TableCell>train / test</TableCell>
                    <TableCell colSpan={3}>
                      {report.train_count}×{report.feature_count} / {report.test_count}×
                      {report.feature_count}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>label 분포</TableCell>
                    <TableCell colSpan={3}>
                      0: {report.death_count}, 1: {report.survivor_count}
                    </TableCell>
                  </TableRow>
                  {report.scores.map((score) => (
                    <TableRow key={score.name}>
                      <TableCell>{score.name}</TableCell>
                      <TableCell>
                        {formatScore(score.accuracy)} ± {formatScore(score.accuracy_std)}
                      </TableCell>
                      <TableCell>{formatScore(score.f1)}</TableCell>
                      <TableCell>{formatScore(score.roc_auc)}</TableCell>
                    </TableRow>
                  ))}
                  {report.baselines.map((baseline) => (
                    <TableRow key={baseline.name}>
                      <TableCell>기준선: {baseline.name}</TableCell>
                      <TableCell>{formatScore(baseline.accuracy)}</TableCell>
                      <TableCell>{formatScore(baseline.f1)}</TableCell>
                      <TableCell>{formatScore(baseline.roc_auc)}</TableCell>
                    </TableRow>
                  ))}
                  {report.prediction_counts.map((count) => (
                    <TableRow key={count.strategy_name}>
                      <TableCell>{count.strategy_name} 예측</TableCell>
                      <TableCell colSpan={3}>
                        생존 {count.survivor_count} / 사망 {count.death_count}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function TitanicPredictions() {
  const [gender, setGender] = useState<PassengerPredictionRequest["gender"]>("female");
  const [age, setAge] = useState("25");
  const [pclass, setPclass] = useState<PassengerPredictionRequest["pclass"]>(1);
  const [result, setResult] = useState<PassengerPredictionResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function clearResult() {
    setResult(null);
    setSubmitError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    clearResult();
    try {
      setResult(await predictPassenger({ gender, age: Number(age), pclass }));
    } catch (error) {
      setSubmitError(
        errorMessage(error, "예측하지 못했습니다. 입력값과 백엔드 연결을 확인하세요.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label="생존 예측" className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight">05 생존 예측</h2>
      <div className="space-y-1">
        <h3 className="text-base font-semibold">나의 생존 가능성 예측</h3>
        <p className="text-sm text-muted-foreground">내가 타이타닉에 탑승했다면?</p>
      </div>

      <form onSubmit={handleSubmit}>
        <FieldGroup className="gap-3">
          <Field className="gap-1.5">
            <FieldLabel htmlFor="predict-gender">성별</FieldLabel>
            <Select
              value={gender}
              onValueChange={(value) => {
                setGender(value === "male" ? "male" : "female");
                clearResult();
              }}
            >
              <SelectTrigger id="predict-gender" className="h-9 w-full rounded-xl bg-muted/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="female">여성</SelectItem>
                <SelectItem value="male">남성</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="predict-age">나이</FieldLabel>
            <Input
              id="predict-age"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step="any"
              required
              value={age}
              onChange={(event) => {
                setAge(event.target.value);
                clearResult();
              }}
              className="h-9 rounded-xl bg-muted/40"
            />
          </Field>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="predict-pclass">객실 등급</FieldLabel>
            <Select
              value={String(pclass)}
              onValueChange={(value) => {
                setPclass(value === "3" ? 3 : value === "2" ? 2 : 1);
                clearResult();
              }}
            >
              <SelectTrigger id="predict-pclass" className="h-9 w-full rounded-xl bg-muted/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1등석</SelectItem>
                <SelectItem value="2">2등석</SelectItem>
                <SelectItem value="3">3등석</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Button type="submit" disabled={submitting} className="h-11 w-full rounded-xl">
            {submitting ? "예측 중..." : "생존 예측하기"}
          </Button>
        </FieldGroup>
      </form>

      {submitError && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}

      {result && (
        <div
          aria-live="polite"
          className="rounded-xl border border-border bg-muted/40 p-4 text-center"
        >
          <p className="text-sm text-muted-foreground">
            예측 결과 ({result.strategy_name})
          </p>
          <p className="mt-1 text-2xl font-bold">
            {result.survived === 1 ? "생존" : "사망"}
          </p>
        </div>
      )}
    </section>
  );
}
