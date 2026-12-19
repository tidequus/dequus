import { ArrowRight, Server, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { agentLabel, type OfficeAgent } from "./agents";

type AgentPanelProps = {
  agent: OfficeAgent;
  onClose: () => void;
  onEnter: (agent: OfficeAgent) => void;
};

/** 선택한 에이전트의 하는 일 / 별명·부서 / 코드 이름 / 들어가기 버튼 */
export function AgentPanel({ agent, onClose, onEnter }: AgentPanelProps) {
  const label = agentLabel(agent);
  return (
    <aside
      aria-label={`${label} 정보`}
      className="animate-in rounded-2xl border border-border bg-card/95 p-5 text-card-foreground shadow-xl backdrop-blur-xl fade-in slide-in-from-bottom-2"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <span aria-hidden="true" className="size-3.5 rounded-full shadow-sm" style={{ backgroundColor: agent.color }} />
          {agent.department}
        </span>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="닫기">
          <X aria-hidden="true" />
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `color-mix(in oklch, ${agent.color} 22%, transparent)`, color: agent.color }}
        >
          {agent.kind === "orchestrator" ? (
            <Sparkles className="size-6" />
          ) : agent.kind === "infra" ? (
            <Server className="size-6" />
          ) : (
            <span className="text-lg font-black">{label.slice(0, 1)}</span>
          )}
        </span>
        <div>
          <h2 className="text-xl leading-tight font-black">{label}</h2>
          <p className="text-xs font-semibold text-muted-foreground">{agent.role}</p>
        </div>
      </div>

      <dl className="mb-4 space-y-2 rounded-xl border border-border bg-secondary/60 p-3 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">하는 일</dt>
          <dd className="font-bold">{agent.role}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">별명 · 부서</dt>
          <dd className="font-bold">
            {label} · {agent.department}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">코드 이름</dt>
          <dd>
            <code className="font-mono font-semibold">{agent.code}</code>
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">이동 경로</dt>
          <dd>
            <code className="font-mono text-[11px]">{agent.route}</code>
          </dd>
        </div>
      </dl>

      <Button type="button" className="w-full" onClick={() => onEnter(agent)}>
        {label} 화면으로 들어가기
        <ArrowRight aria-hidden="true" />
      </Button>
    </aside>
  );
}
