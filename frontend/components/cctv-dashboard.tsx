"use client";

import { useState } from "react";
import { List, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AllocationSettings } from "@/components/cctv/allocation-settings";
import { CrimeMap } from "@/components/cctv/crime-map";
import { cn } from "@/lib/utils";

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
              <CrimeMap />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">준비 중입니다.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
