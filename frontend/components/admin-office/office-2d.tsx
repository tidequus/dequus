import Image from "next/image";
import { cn } from "@/lib/utils";
import { agentLabel, type OfficeAgent } from "./agents";

type Office2DProps = {
  agents: OfficeAgent[];
  selectedCode: string | null;
  showNameplates: boolean;
  onSelect: (code: string) => void;
};

/** 3D를 띄울 수 없거나 2D 보기를 골랐을 때: 사무실 그림 위 position_percent 자리에 명패를 놓는다. */
export function Office2D({ agents, selectedCode, showNameplates, onSelect }: Office2DProps) {
  return (
    <div className="relative size-full">
      <Image
        src="/dequus/office-3d.jpg"
        alt="TIDEQUUS 용마 사무실 그림: 가운데 총괄 용과 둘레 여덟 방의 말 에이전트"
        fill
        sizes="(min-width: 768px) 768px, 100vw"
        className="object-contain"
        priority
      />
      {showNameplates &&
        agents.map((agent) => {
          if (!agent.position_percent) return null;
          const isSelected = selectedCode === agent.code;
          return (
            <button
              key={agent.code}
              type="button"
              onClick={() => onSelect(agent.code)}
              aria-pressed={isSelected}
              aria-label={`${agentLabel(agent)} (${agent.role})`}
              title={agent.role}
              className={cn(
                "absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-sm transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]",
                isSelected ? "text-[#1b1433]" : "bg-card text-foreground",
              )}
              style={{
                left: `${agent.position_percent.x}%`,
                top: `${agent.position_percent.y}%`,
                borderColor: agent.color,
                backgroundColor: isSelected ? agent.color : undefined,
              }}
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: isSelected ? "#ffffff" : agent.color }}
              />
              {agentLabel(agent)}
            </button>
          );
        })}
    </div>
  );
}
