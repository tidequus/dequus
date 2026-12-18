"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { ApiError, getSeoulCrimeMap } from "@/lib/api";
import type { CrimeMapDistrict, CrimeMapMetricKey, CrimeMapResponse } from "@/lib/api";

// seoul_crime_map.html(Folium)과 같은 5분위 색 (낮음 → 높음)
const LEVEL_COLORS = ["#fee0d2", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"];
const SELECTED_BAR_COLOR = "#de2d26";
const POLICE_COLOR = "#1c1917";
const SELECTED_STROKE = "#292524";
const VIEW_WIDTH = 600;
const VIEW_PADDING = 0.03;
const DEFAULT_DISTRICT = "마포구";
const METRIC_UNITS: Record<CrimeMapMetricKey, string> = {
  crime: "건",
  crime_per_10k: "건",
  arrest: "건",
  cctv: "대",
  population: "명",
};

type MapState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: CrimeMapResponse };

/** 경위도를 SVG 좌표로 바꾸는 화면용 투영. 서울 중심 위도의 cos로 가로를 보정한다. */
function createProjection(districts: CrimeMapDistrict[]) {
  const points = districts.flatMap((district) => district.rings.flat());
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const minLongitude = Math.min(...longitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLatitude = Math.min(...latitudes);
  const xScale = Math.cos((((maxLatitude + minLatitude) / 2) * Math.PI) / 180);
  const scale = VIEW_WIDTH / ((Math.max(...longitudes) - minLongitude) * xScale);

  return {
    height: (maxLatitude - minLatitude) * scale,
    project: (longitude: number, latitude: number): [number, number] => [
      (longitude - minLongitude) * xScale * scale,
      (maxLatitude - latitude) * scale,
    ],
  };
}

function formatValue(key: CrimeMapMetricKey, value: number) {
  const number = key === "crime_per_10k" ? value.toFixed(1) : value.toLocaleString("ko-KR");
  return `${number}${METRIC_UNITS[key]}`;
}

// 긴 산식 설명은 패널에서 줄인다. 예: "인구 1만 명당 범죄 (2021 범죄 ÷ 2025 인구)" → "인구 1만 명당 범죄"
function shortLabel(label: string) {
  return label.includes("÷") ? label.replace(/ \(.*\)$/, "") : label;
}

export function CrimeMap() {
  const [state, setState] = useState<MapState>({ status: "loading" });
  const [metric, setMetric] = useState<CrimeMapMetricKey>("crime");
  const [selectedName, setSelectedName] = useState(DEFAULT_DISTRICT);

  useEffect(() => {
    let active = true;
    getSeoulCrimeMap()
      .then((data) => {
        if (active) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message =
          error instanceof ApiError
            ? (error.detail ?? error.message)
            : "백엔드에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.";
        setState({ status: "error", message });
      });
    return () => {
      active = false;
    };
  }, []);

  const shapes = useMemo(() => {
    if (state.status !== "ready") return null;
    const { height, project } = createProjection(state.data.districts);
    const toPoint = (longitude: number, latitude: number) =>
      project(longitude, latitude).map((value) => value.toFixed(1)).join(" ");
    const padding = VIEW_WIDTH * VIEW_PADDING;
    const maxima = Object.fromEntries(
      state.data.metrics.map(({ key }) => [key, Math.max(...state.data.districts.map((district) => district[key]))])
    ) as Record<CrimeMapMetricKey, number>;

    return {
      viewBox: `${-padding} ${-padding} ${VIEW_WIDTH + padding * 2} ${(height + padding * 2).toFixed(1)}`,
      maxima,
      districts: state.data.districts.map((district) => ({
        district,
        path: district.rings
          .map((ring) => `M${ring.map(([longitude, latitude]) => toPoint(longitude, latitude)).join("L")}Z`)
          .join(""),
      })),
      stations: state.data.police_stations.map((station) => {
        const [x, y] = project(station.longitude, station.latitude);
        return { ...station, x, y };
      }),
    };
  }, [state]);

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">지도 데이터를 불러오는 중입니다…</p>;
  }
  if (state.status === "error" || !shapes) {
    return (
      <p role="alert" className="text-sm text-destructive">
        지도를 불러오지 못했습니다. {state.status === "error" ? state.message : ""}
      </p>
    );
  }

  const { metrics } = state.data;
  const selected = state.data.districts.find((district) => district.name === selectedName) ?? null;
  // 선택한 구를 마지막에 그려 굵은 테두리가 이웃 구에 가리지 않게 한다.
  const ordered = [...shapes.districts].sort(
    (a, b) => Number(a.district.name === selectedName) - Number(b.district.name === selectedName)
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[1fr_16rem]">
        <div className="rounded-xl border border-border p-3 sm:p-4">
          <svg
            viewBox={shapes.viewBox}
            className="mx-auto w-full max-w-2xl select-none"
            role="group"
            aria-label={`서울 자치구 ${shortLabel(metrics.find((item) => item.key === metric)?.label ?? "")} 지도`}
          >
            {ordered.map(({ district, path }) => {
              const isSelected = district.name === selectedName;
              return (
                <path
                  key={district.name}
                  d={path}
                  fill={LEVEL_COLORS[district.levels[metric]]}
                  fillRule="evenodd"
                  stroke={isSelected ? SELECTED_STROKE : "#ffffff"}
                  strokeWidth={isSelected ? 3 : 1.2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  tabIndex={0}
                  role="button"
                  aria-label={district.name}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedName(district.name)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedName(district.name);
                    }
                  }}
                  className="cursor-pointer outline-none transition-[fill] hover:brightness-95 focus-visible:brightness-90"
                />
              );
            })}
            {shapes.stations.map((station) => (
              <circle
                key={station.district}
                cx={station.x}
                cy={station.y}
                r={3.6}
                fill={POLICE_COLOR}
                className="pointer-events-none"
              >
                <title>{`${station.district} 경찰서`}</title>
              </circle>
            ))}
          </svg>
        </div>

        <aside className="rounded-xl border border-border p-4" aria-live="polite">
          {selected ? (
            <>
              <h3 className="text-sm font-semibold">{selected.name}</h3>
              <ul className="mt-3 space-y-1">
                {metrics.map((item) => {
                  const isActive = item.key === metric;
                  const ratio = shapes.maxima[item.key] > 0 ? selected[item.key] / shapes.maxima[item.key] : 0;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => setMetric(item.key)}
                        aria-pressed={isActive}
                        className="w-full rounded-lg px-1.5 py-2 text-left text-xs transition-colors hover:bg-muted/60"
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn(isActive ? "font-semibold text-foreground" : "text-muted-foreground")}>
                            {shortLabel(item.label)}
                          </span>
                          <span className={cn("tabular-nums", isActive && "font-semibold")}>
                            {formatValue(item.key, selected[item.key])}
                          </span>
                        </span>
                        <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <span
                            className={cn("block h-full rounded-full", !isActive && "bg-slate-500")}
                            style={{
                              width: `${Math.round(ratio * 100)}%`,
                              backgroundColor: isActive ? SELECTED_BAR_COLOR : undefined,
                            }}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs break-keep text-muted-foreground">
                막대 길이는 25개 구 중 최댓값 대비 비율입니다. 지표를 누르면 지도 색이 바뀝니다.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">지도에서 구를 선택하세요.</p>
          )}
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span>낮음</span>
          {LEVEL_COLORS.map((color) => (
            <span key={color} className="h-3 w-5 rounded-sm" style={{ backgroundColor: color }} />
          ))}
          <span>높음</span>
          <span className="ml-1">(5분위)</span>
        </div>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: POLICE_COLOR }} />
          경찰서 위치
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Folium 지도와 같은 자치구별 지표입니다. 범죄·검거는 2021년, CCTV·인구는 2025년 기준입니다.
      </p>
    </div>
  );
}
