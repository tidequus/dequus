"use client";

import { useEffect, useState } from "react";
import { ApiError, getTitanicModelScores, getTitanicPredictions } from "@/lib/api";
import type { ModelScoresResponse, PredictionResponse } from "@/lib/api";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchPredictions() {
      try {
        const data = await getTitanicPredictions();
        if (active) setPrediction(data);
      } catch (error) {
        if (active) {
          setLoadError(
            errorMessage(error, "예측 결과를 불러오지 못했습니다. 백엔드 연결을 확인하세요.")
          );
        }
      }
    }

    fetchPredictions();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-label="생존 예측" className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight">05 생존 예측</h2>

      {loadError ? (
        <p className="text-sm text-destructive">{loadError}</p>
      ) : !prediction ? (
        <p className="text-sm text-muted-foreground">예측 중...</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            test.csv 승객을 {prediction.strategy_name} 모델로 예측한 결과
          </p>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "예측 인원", value: `${prediction.total_count}명` },
              { label: "생존 예측", value: `${prediction.survivor_count}명` },
              { label: "사망 예측", value: `${prediction.death_count}명` },
              { label: "예측 생존율", value: `${prediction.survival_rate}%` },
            ].map((stat) => (
              <Card key={stat.label} size="sm">
                <CardHeader>
                  <CardDescription>{stat.label}</CardDescription>
                  <CardTitle className="text-2xl font-bold">{stat.value}</CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">
              앞 {prediction.preview_rows.length}명 미리보기
            </p>
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-28">승객 번호</TableHead>
                    <TableHead>이름</TableHead>
                    <TableHead className="w-24">예측</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {prediction.preview_rows.map((row) => (
                    <TableRow key={row.passenger_id}>
                      <TableCell className="tabular-nums">{row.passenger_id}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell
                        className={
                          row.survived === 1
                            ? "font-semibold text-emerald-500"
                            : "font-semibold text-destructive"
                        }
                      >
                        {row.survived === 1 ? "생존" : "사망"}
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
