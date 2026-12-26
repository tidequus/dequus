import { TitanicHero } from "@/components/titanic/titanic-hero";
import { TitanicDashboard } from "@/components/titanic-dashboard";

export default function TitanicPage() {
  return (
    <div className="flex-1 w-full space-y-6 px-6 py-4 md:px-10 md:py-6">
      <TitanicHero />
      <TitanicDashboard />
    </div>
  );
}
