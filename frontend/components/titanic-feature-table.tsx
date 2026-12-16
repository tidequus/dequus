"use client";

import { useEffect, useState } from "react";
import { Lock, SlidersHorizontal } from "lucide-react";
import { ApiError, getTitanicFeatures, preprocessTitanic } from "@/lib/api";
import type {
  FeatureProfile,
  FeatureProfileResponse,
  MeasurementScale,
  PclassScale,
  PreprocessResponse,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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

const DATA_TYPE_LABELS: Record<FeatureProfile["data_type"], string> = {
  integer: "정수",
  float: "실수",
  string: "문자열",
};

const SCALE_LABELS: Record<MeasurementScale, string> = {
  nominal: "명목",
  ordinal: "서열",
  interval: "등간",
  ratio: "비율",
};

function scaleCategory(scale: MeasurementScale) {
  return scale === "nominal" || scale === "ordinal" ? "범주형" : "수치형";
}

function formatCell(value: string | number | null | undefined) {
  return value === null || value === undefined ? "—" : String(value);
}

type TitanicFeatureTableProps = {
  onResultChange: (result: PreprocessResponse | null) => void;
};

export function TitanicFeatureTable({ onResultChange }: TitanicFeatureTableProps) {
  const [profile, setProfile] = useState<FeatureProfileResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [used, setUsed] = useState<Record<string, boolean>>({});
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [hideExcluded, setHideExcluded] = useState(false);
  const [pclassScale, setPclassScale] = useState<PclassScale>("ordinal");
  const [scaleDialogOpen, setScaleDialogOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchFeatures() {
      try {
        const data = await getTitanicFeatures();
        if (!active) return;
        const allFeatures = [...data.original_features, ...data.derived_features];
        setProfile(data);
        setUsed(
          Object.fromEntries([
            ...data.original_features
              .filter((feature) => !feature.is_target)
              .map((feature) => [feature.key, true]),
            ...data.derived_features.map((feature) => [feature.key, false]),
          ])
        );
        setMethods(
          Object.fromEntries(
            allFeatures.map((feature) => [feature.key, feature.default_method ?? ""])
          )
        );
      } catch {
        if (active) setLoadFailed(true);
      }
    }

    fetchFeatures();
    return () => {
      active = false;
    };
  }, []);

  if (loadFailed) {
    return (
      <p className="text-sm text-destructive">
        피처 정보를 불러오지 못했습니다. 백엔드 연결을 확인하세요.
      </p>
    );
  }
  if (!profile) {
    return <p className="text-sm text-muted-foreground">불러오는 중...</p>;
  }

  const originals = profile.original_features;
  const derived = profile.derived_features;
  const selectable = originals.filter((feature) => !feature.is_target);
  const selectedCount = selectable.filter((feature) => used[feature.key]).length;
  const targetCount = originals.length - selectable.length;
  const derivedSelectedCount = derived.filter((feature) => used[feature.key]).length;
  const visibleOriginals = hideExcluded
    ? originals.filter((feature) => feature.is_target || used[feature.key])
    : originals;

  function selectAll() {
    setUsed((previous) => ({
      ...previous,
      ...Object.fromEntries(selectable.map((feature) => [feature.key, true])),
    }));
  }

  function selectRecommended() {
    setUsed((previous) => ({
      ...previous,
      ...Object.fromEntries(
        selectable.map((feature) => [feature.key, feature.recommended])
      ),
    }));
  }

  async function applyPreprocess() {
    setApplying(true);
    setApplyError("");
    try {
      const response = await preprocessTitanic({
        columns: selectable
          .filter((feature) => used[feature.key])
          .map((feature) => ({ key: feature.key, method: methods[feature.key] })),
        pclass_scale: pclassScale,
      });
      onResultChange(response);
    } catch (error) {
      onResultChange(null);
      setApplyError(
        error instanceof ApiError && typeof error.detail === "string"
          ? error.detail
          : "전처리에 실패했습니다. 백엔드 연결과 선택값을 확인하세요."
      );
    } finally {
      setApplying(false);
    }
  }

  function renderRow(feature: FeatureProfile) {
    const label = `${feature.korean_name}(${feature.column_name})`;
    const isUsed = feature.is_target || used[feature.key];
    const scale: MeasurementScale =
      feature.key === "pclass" ? pclassScale : feature.scale;

    return (
      <TableRow
        key={feature.key}
        className={isUsed ? "" : "text-muted-foreground"}
      >
        <TableCell>
          {feature.is_target ? (
            <Lock aria-label="정답 컬럼" className="size-4 text-muted-foreground" />
          ) : (
            <Checkbox
              checked={used[feature.key]}
              onCheckedChange={(checked) =>
                setUsed((previous) => ({ ...previous, [feature.key]: checked === true }))
              }
              aria-label={`${label} 사용`}
            />
          )}
        </TableCell>
        <TableCell className="font-medium">{label}</TableCell>
        <TableCell className="text-muted-foreground">
          {DATA_TYPE_LABELS[feature.data_type]}
        </TableCell>
        <TableCell>
          {SCALE_LABELS[scale]}
          <span className="text-xs text-muted-foreground">
            {" "}
            · {scaleCategory(scale)}
          </span>
        </TableCell>
        <TableCell className="tabular-nums">
          {feature.missing_count === null
            ? "—"
            : `${feature.missing_count}건 · ${feature.missing_rate}%`}
        </TableCell>
        <TableCell className="tabular-nums">
          {feature.outlier_count === null ? (
            "—"
          ) : (
            <div>
              <div>{feature.outlier_count}건</div>
              <div className="text-xs text-muted-foreground">
                {feature.outlier_lower} 미만 · {feature.outlier_upper} 초과
              </div>
            </div>
          )}
        </TableCell>
        <TableCell>
          {feature.is_target ? (
            <span className="font-semibold">정답 컬럼</span>
          ) : feature.method_options.length > 1 ? (
            <Select
              value={methods[feature.key]}
              onValueChange={(method) =>
                setMethods((previous) => ({ ...previous, [feature.key]: method }))
              }
              disabled={!isUsed}
            >
              <SelectTrigger size="sm" className="w-32" aria-label={`${label} 처리 방법`}>
                <SelectValue placeholder="방법 선택" />
              </SelectTrigger>
              <SelectContent>
                {feature.method_options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            feature.method_options[0]?.label
          )}
        </TableCell>
      </TableRow>
    );
  }

  return (
    <section aria-label="데이터 진단 및 전처리" className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">
          02 데이터 진단 및 전처리
        </h2>
        <p className="text-xs text-muted-foreground">
          검색 조건과 관계없이 train.csv 전체를 사용합니다. 나이와 운임은 결측을 뺀
          값 중 Q1 − 1.5 × IQR 미만 또는 Q3 + 1.5 × IQR 초과를 이상치 후보로
          표시합니다. IQR은 3사분위수와 1사분위수의 차이입니다.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
        <div className="space-y-1">
          <p className="text-sm font-medium">측정 척도 · 명-서-등-비 (NOIR)</p>
          <p className="text-xs text-muted-foreground">
            원본에는 등간척도가 없습니다. 객실 등급은 분석 목적에 따라 순서를
            반영하거나 그룹만 구분할 수 있습니다.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setScaleDialogOpen(true)}>
          <SlidersHorizontal />
          측정 척도 설정
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          원본 {originals.length}개 ·{" "}
          <span className="font-semibold text-foreground">
            선택 피처 {selectedCount}개
          </span>{" "}
          · 제외 {selectable.length - selectedCount}개 · 정답 {targetCount}개
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={selectAll}>
            전체 선택
          </Button>
          <Button variant="outline" size="sm" onClick={selectRecommended}>
            추천 선택
          </Button>
          <div className="flex items-center gap-2 pl-1">
            <Checkbox
              id="hide-excluded"
              checked={hideExcluded}
              onCheckedChange={(checked) => setHideExcluded(checked === true)}
            />
            <Label htmlFor="hide-excluded" className="text-xs font-normal">
              제외한 컬럼 숨기기
            </Label>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-12">사용</TableHead>
              <TableHead>컬럼</TableHead>
              <TableHead>자료형</TableHead>
              <TableHead>측정 척도</TableHead>
              <TableHead>결측 건수·비율</TableHead>
              <TableHead>이상치 후보</TableHead>
              <TableHead className="w-40">처리 방법</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleOriginals.map(renderRow)}
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableCell colSpan={7} className="text-xs">
                <span className="font-semibold">
                  파생 피처 · {derivedSelectedCount}개 선택
                </span>{" "}
                <span className="text-muted-foreground">
                  연습용 선택입니다. 전처리 결과에는 반영되지 않습니다.
                </span>
              </TableCell>
            </TableRow>
            {derived.map(renderRow)}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        추천 선택은 승객 번호, 이름, 승차권 번호, 객실 번호를 제외합니다. 체크를
        해제한 열은 학습 입력과 결과 표에서 빠지며 원본은 유지됩니다.
      </p>

      <div className="flex justify-end">
        <Button onClick={applyPreprocess} disabled={applying || selectedCount === 0}>
          {applying ? "적용 중..." : "전처리 적용"}
        </Button>
      </div>

      {applyError && <p className="text-sm text-destructive">{applyError}</p>}

      <Dialog open={scaleDialogOpen} onOpenChange={setScaleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>측정 척도 설정</DialogTitle>
            <DialogDescription>
              객실 등급을 순서가 있는 서열 척도로 볼지, 그룹만 구분하는 명목 척도로
              볼지 고릅니다. 명목 척도로 적용하면 1·2·3등석이 각각의 열로
              나뉩니다(원-핫 인코딩).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="pclass-scale">객실 등급(Pclass)</Label>
            <Select
              value={pclassScale}
              onValueChange={(value) => setPclassScale(value as PclassScale)}
            >
              <SelectTrigger id="pclass-scale" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ordinal">서열 척도 · 순서 반영</SelectItem>
                <SelectItem value="nominal">명목 척도 · 그룹만 구분</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function TitanicPreprocessResult({ result }: { result: PreprocessResponse }) {
  return (
    <section aria-label="전처리 결과" className="space-y-2">
      <h2 className="text-lg font-semibold tracking-tight">03 전처리 결과</h2>
      <p className="text-sm font-medium">
        {result.row_count}행
        {result.dropped_row_count > 0 && ` (결측 행 ${result.dropped_row_count}개 삭제)`}{" "}
        · 컬럼 {result.columns.length}개
        <span className="text-xs font-normal text-muted-foreground">
          {" "}
          · 앞 {result.preview_rows.length}행 미리보기
        </span>
      </p>
      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {result.columns.map((column) => (
                <TableHead key={column.key}>
                  <div>{`${column.korean_name}(${column.column_name})`}</div>
                  <div className="text-xs font-normal text-muted-foreground">
                    결측 {column.missing_count}건
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.preview_rows.map((row, index) => (
              <TableRow key={index}>
                {result.columns.map((column) => (
                  <TableCell key={column.key} className="tabular-nums">
                    {formatCell(row[column.column_name])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
