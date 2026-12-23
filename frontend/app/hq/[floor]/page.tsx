import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HqFloorView } from "@/components/hq/hq-floor-view";
import { FLOOR_TITLES, HQ_FLOOR_NUMBERS } from "@/components/hq/hq-types";

// 1~5층만 미리 만든다. 그 밖의 주소는 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return HQ_FLOOR_NUMBERS.map((floorNumber) => ({ floor: String(floorNumber) }));
}

type FloorPageProps = { params: Promise<{ floor: string }> };

export async function generateMetadata({ params }: FloorPageProps): Promise<Metadata> {
  const { floor } = await params;
  const title = FLOOR_TITLES[Number(floor)];
  return { title: title ? `${floor}F ${title} · TIDEQUUS` : "가상 본사 · TIDEQUUS" };
}

export default async function HqFloorPage({ params }: FloorPageProps) {
  const { floor } = await params;
  const floorNumber = Number(floor);
  if (!FLOOR_TITLES[floorNumber]) notFound();

  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-linear-to-b from-[#e8f1ff] via-[#f3effe] to-[#fff6ea] px-4 py-8 sm:px-6 md:px-10 dark:from-background dark:via-background dark:to-background">
      <div className="mx-auto max-w-6xl">
        <HqFloorView key={floorNumber} floorNumber={floorNumber} />
      </div>
    </div>
  );
}
