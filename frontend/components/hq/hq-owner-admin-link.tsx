"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHqData } from "@/components/hq/use-hq-data";
import type { HqMe } from "@/lib/hq-api";

/** /hq에서 오너에게만 보이는 관리자 화면(/admin) 링크. 오너 여부는 서버(/hq/me)의 역할 목록으로 판단한다. */
export function HqOwnerAdminLink() {
  const me = useHqData<HqMe>("/me");
  if (!me.data?.roles.some((role) => role.role_key === "owner")) return null;
  return (
    <div className="flex justify-end">
      <Button asChild variant="outline">
        <Link href="/admin">
          <ShieldCheck aria-hidden="true" />
          관리자 화면
        </Link>
      </Button>
    </div>
  );
}
