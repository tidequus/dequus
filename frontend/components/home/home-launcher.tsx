"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "cn";
import { DragonIcon, HorseIcon, MagnifierIcon } from "@/components/home/brand-icons";
import { HomeBackground } from "@/components/home/home-background";
import { Input } from "@/components/ui/input";

type Project = {
  name: string;
  description: string;
  /** 없으면 "준비 중"으로 표시하고 이동하지 않는다. */
  href?: string;
  maneClassName: string;
  tileClassName: string;
};

const PROJECTS: Project[] = [
  {
    name: "타이타닉",
    description: "승객 생존 예측",
    href: "/titanic",
    maneClassName: "fill-orange-400 stroke-orange-400",
    tileClassName: "bg-orange-100 dark:bg-[#3a2c2a]",
  },
  {
    name: "CCTV 분석",
    description: "서울 범죄 분석",
    href: "/cctv",
    maneClassName: "fill-emerald-400 stroke-emerald-400",
    tileClassName: "bg-emerald-100 dark:bg-[#4a9484]",
  },
];

function ProjectTile({ project }: { project: Project }) {
  return (
    <>
      <span
        className={cn(
          "flex size-11 items-end justify-center overflow-hidden rounded-xl transition-transform group-[a]:group-hover:-translate-y-1 sm:size-14",
          project.tileClassName,
          !project.href && "opacity-55"
        )}
      >
        <HorseIcon className="size-[88%]" maneClassName={project.maneClassName} />
      </span>
      <span className="text-sm font-semibold">{project.name}</span>
      <span className="-mt-1.5 text-xs text-muted-foreground">{project.description}</span>
    </>
  );
}

const TILE_CLASS = "group flex flex-col items-center w-24 gap-2 rounded-2xl p-1 text-center";

export function HomeLauncher() {
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const projects = PROJECTS.filter((project) => project.name.toLowerCase().includes(keyword));

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-10 pt-[6svh] pb-24 md:pt-[10svh]">
      <HomeBackground />
      <div className="relative w-full max-w-[806px]">
        <span className="pointer-events-none absolute top-1/2 left-1.5 flex size-11 -translate-y-1/2 items-end justify-center overflow-hidden rounded-full bg-[#e4ebff] dark:bg-[#24407a]">
          <DragonIcon className="size-[94%]" />
        </span>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="프로젝트 검색"
          className="h-14.25 rounded-full bg-background pr-15 pl-16 text-base md:text-base dark:bg-card"
        />
        <MagnifierIcon className="pointer-events-none absolute top-1/2 right-5 size-6 -translate-y-1/2 text-muted-foreground" />
      </div>

      <section aria-label="프로젝트" className="w-full">
        {projects.length > 0 ? (
          <ul className="flex flex-wrap justify-center gap-x-2 gap-y-6 sm:gap-x-4">
            {projects.map((project) => (
              <li key={project.name}>
                {project.href ? (
                  <Link
                    href={project.href}
                    className={cn(TILE_CLASS, "outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}
                  >
                    <ProjectTile project={project} />
                  </Link>
                ) : (
                  <div className={TILE_CLASS}>
                    <ProjectTile project={project} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center break-keep text-muted-foreground">
            찾는 프로젝트가 없어요. 다른 이름으로 검색해 보세요.
          </p>
        )}
      </section>
    </div>
  );
}
