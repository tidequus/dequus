import { CctvHero } from "@/components/cctv/cctv-hero";
import { CctvDashboard } from "@/components/cctv-dashboard";

export default function CctvPage() {
  return (
    <div className="flex-1 w-full px-6 py-4 md:px-10 md:py-6">
      <div className="space-y-6">
        <CctvHero />
        <CctvDashboard />
      </div>
    </div>
  );
}
