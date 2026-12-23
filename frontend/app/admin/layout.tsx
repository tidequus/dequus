import { AdminOwnerGate } from "@/components/session-gate";

// /admin과 모든 하위 화면(agents, hq, mail, persona)은 오너만 연다. 판정은 서버(/hq/me)의 역할 목록으로 한다.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminOwnerGate>{children}</AdminOwnerGate>;
}
