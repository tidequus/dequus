import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ENTRANCE_ART, ENTRANCE_START_BUTTON, boxStyle } from "./hq-layout";

// /hq 첫 화면: 본사 입구 그림. 그림은 자르지 않고 비율대로 보여 주고,
// 그림 속 "지금 시작하기" 자리에 같은 모양의 실제 버튼을 겹쳐 그림 글자를 가린다.
// 로그인·권한 판단은 다음 화면(/hq/map)이 서버(/hq/me, /hq/floors)에 묻는다.
export function HqEntrance() {
  return (
    <div className="space-y-4">
      <h1 className="sr-only">TIDEQUUS 본사</h1>
      <section
        aria-label="TIDEQUUS 본사 입구"
        className="@container relative overflow-hidden rounded-[2rem] shadow-[0_24px_60px_rgba(90,80,170,0.18)] ring-1 ring-white/70 dark:shadow-[0_24px_60px_rgba(0,30,30,0.45)] dark:ring-white/10"
      >
        <Image
          src={ENTRANCE_ART.src}
          alt="구름 위 TIDEQUUS 본사 입구. 분수대 위에 용이와 마리가 앉아 있고, 오른쪽에 환영 안내판이 있습니다."
          width={ENTRANCE_ART.width}
          height={ENTRANCE_ART.height}
          priority
          sizes="(min-width: 80rem) 80rem, 100vw"
          className="block h-auto w-full"
        />
        <Link
          href="/hq/map"
          className="absolute flex items-center justify-center gap-[0.6cqw] rounded-full bg-linear-to-b from-[#5b8cff] to-[#3f6ef0] font-black text-white shadow-[0_0.4cqw_1.2cqw_rgba(40,70,190,0.35),inset_0_0.15cqw_0_rgba(255,255,255,0.45)] ring-[0.25cqw] ring-white transition-transform hover:-translate-y-0.5 focus-visible:ring-[0.5cqw] focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          style={{ ...boxStyle(ENTRANCE_START_BUTTON, 0.4), fontSize: "1.65cqw" }}
        >
          지금 시작하기
          <ChevronRight aria-hidden="true" className="size-[1.9cqw]" />
        </Link>
      </section>

      {/* 휴대폰에서는 그림 속 버튼이 작아서 아래에 큰 버튼을 함께 둔다 */}
      <Button asChild size="lg" className="h-14 w-full rounded-2xl text-lg font-black sm:hidden">
        <Link href="/hq/map">
          지금 시작하기
          <ChevronRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
