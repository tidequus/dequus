import { MailManager } from "@/components/admin/mail-manager";
import { SessionGate } from "@/components/session-gate";

export default function MailManagerPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
      <SessionGate require="admin" next="/admin/mail">
        <MailManager />
      </SessionGate>
    </div>
  );
}
