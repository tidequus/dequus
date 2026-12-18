"use client";

import { useState } from "react";
import { List, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AllocationSettings } from "@/components/cctv/allocation-settings";
import { CrimeMap } from "@/components/cctv/crime-map";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

// 09 섹션 아래쪽 보기 전환 탭. 자치구 지도 외에는 아직 내용이 없다.
const VIEW_TABS = [
  { value: "map", label: "자치구 지도", subViews: [] },
  {
    value: "correlation",
    label: "범죄 상관관계",
    subViews: ["범죄 유형 간 관계", "인구·CCTV와 발생", "인구·CCTV와 검거율", "인구 보정 전후"],
  },
  { value: "heatmap", label: "유형별 히트맵", subViews: ["유형별 검거율", "유형별 발생 지수"] },
];

/** 탭 안의 버튼형 하위 보기. 선택한 버튼은 채운 색으로 표시한다. */
function SubViews({ views }: { views: string[] }) {
  const [active, setActive] = useState(views[0]);
  return (
    <div className="space-y-3">
      <div role="group" aria-label="보기 선택" className="flex flex-wrap gap-2">
        {views.map((view) => (
          <Button
            key={view}
            type="button"
            variant={view === active ? "default" : "outline"}
            aria-pressed={view === active}
            onClick={() => setActive(view)}
            className="rounded-lg font-semibold"
          >
            {view}
          </Button>
        ))}
      </div>
      <div className="rounded-xl border border-border p-4">
        <p className="text-sm text-muted-foreground">{active} · 준비 중입니다.</p>
      </div>
    </div>
  );
}

type SectionId =
  | "collect"
  | "explore"
  | "preprocess"
  | "compare"
  | "architecture"
  | "geocoding"
  | "patterns"
  | "algorithms"
  | "folium";

type SectionItem = { id: SectionId; number: string; label: string };

const SECTION_GROUPS: { title: string; items: SectionItem[] }[] = [
  {
    title: "데이터 준비",
    items: [
      { id: "collect", number: "01", label: "데이터 수집" },
      { id: "explore", number: "02", label: "데이터 탐색" },
      { id: "geocoding", number: "03", label: "Geocoding API 실습 (선택)" },
    ],
  },
  {
    title: "데이터 분석 및 설계",
    items: [
      { id: "preprocess", number: "04", label: "데이터 진단 및 전처리" },
      { id: "compare", number: "05", label: "자치구별 지표 비교" },
      { id: "architecture", number: "06", label: "프로젝트 아키텍처" },
    ],
  },
  {
    title: "최적화 및 시각화",
    items: [
      { id: "patterns", number: "07", label: "추천 디자인 패턴" },
      { id: "algorithms", number: "08", label: "Strategy 패턴에 추가할 최적화 알고리즘" },
      { id: "folium", number: "09", label: "Folium 지도 시각화" },
    ],
  },
];

const SECTIONS = SECTION_GROUPS.flatMap((group) => group.items);

export function CctvDashboard() {
  const [tocOpen, setTocOpen] = useState(true);
  const [section, setSection] = useState<SectionId>("collect");
  const current = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex justify-end">
        <Button
          className="rounded-xl"
          onClick={() => setTocOpen((open) => !open)}
          aria-expanded={tocOpen}
          aria-controls="cctv-toc"
        >
          {tocOpen ? <X /> : <List />}
          {tocOpen ? "목차 닫기" : "목차 열기"}
        </Button>
      </div>

      {tocOpen && (
        <Card id="cctv-toc" className="p-6">
          <nav aria-label="프로젝트 목차" className="grid gap-6 md:grid-cols-3">
            {SECTION_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <p className="text-sm font-semibold">{group.title}</p>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const active = item.id === section;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setSection(item.id)}
                          aria-current={active ? "step" : undefined}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors",
                            active
                              ? "bg-muted font-semibold text-foreground"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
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
        <div className="rounded-xl border border-border p-4">
          <h2 className="text-lg font-semibold tracking-tight">
            {current.number} {current.label}
          </h2>
          {current.id === "folium" ? (
            <div className="mt-4 space-y-4">
              <AllocationSettings />
              <Tabs defaultValue="map" className="gap-4">
                <TabsList variant="line" className="h-auto w-full justify-start gap-0 rounded-none border-b border-border p-0">
                  {VIEW_TABS.map((tab) => (
                    <TabsTrigger
                      key={tab.value}
                      value={tab.value}
                      className="flex-none rounded-none px-4 py-2.5 data-active:font-semibold group-data-horizontal/tabs:after:bottom-[-1px]"
                    >
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
                <TabsContent value="map">
                  <CrimeMap />
                </TabsContent>
                {VIEW_TABS.filter((tab) => tab.value !== "map").map((tab) => (
                  <TabsContent key={tab.value} value={tab.value}>
                    <SubViews views={tab.subViews} />
                  </TabsContent>
                ))}
              </Tabs>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">준비 중입니다.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
