"use client";

import Image from "next/image";
import titanicHero from "@/assets/titanic-hero.jpg";
import { TitanicDashboard } from "@/components/titanic-dashboard";

export default function TitanicPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full space-y-6 bg-background px-6 py-4 md:px-10 md:py-6">
      <section aria-label="타이타닉 히어로 영역" className="mx-auto max-w-6xl">
        <div className="overflow-hidden rounded-2xl border border-border">
          <Image
            src={titanicHero}
            alt="타이타닉호 히어로 이미지"
            className="h-64 w-full object-cover md:h-96"
            priority
          />
        </div>
      </section>
      <TitanicDashboard />
    </div>
  );
}
