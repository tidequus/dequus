import { AddressBook } from "@/components/admin/address-book";
import { SessionGate } from "@/components/session-gate";

export default function AddressBookPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-8 md:px-10">
      <SessionGate require="admin" next="/admin/mail/address-book">
        <AddressBook />
      </SessionGate>
    </div>
  );
}
