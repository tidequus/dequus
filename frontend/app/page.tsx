import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function MainPage() {
  return (
    <div className="w-full bg-background px-6 py-4 md:px-10 md:py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            placeholder="search"
            aria-label="search"
            className="h-11 rounded-full border-foreground/60 pl-10 text-sm"
          />
        </div>

        <section
          aria-label="배너 영역"
          className="h-28 w-full border border-foreground/60 bg-muted/20 md:h-32"
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.55fr_1fr]">
          <section
            aria-label="메인 콘텐츠 영역"
            className="min-h-[340px] border border-foreground/60 bg-background md:min-h-[420px]"
          />

          <aside
            aria-label="보조 콘텐츠 영역"
            className="min-h-[340px] border border-foreground/60 bg-background md:min-h-[420px]"
          />
        </div>
      </div>
    </div>
  );
}
