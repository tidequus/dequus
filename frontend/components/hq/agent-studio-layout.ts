import { AGENTS, agentLabel, type DepartmentName, type OfficeAgent } from "@/components/admin-office/agents";
import type { OfficePerson } from "./office/office-engine";
import type { Pt } from "./office/office-floors";

/**
 * 4층 AI Agent Studio 배치. 에이전트의 정체(code·이름·역할·화면 주소)는 레지스트리(agents.ts)에서만 가져오고,
 * 여기서는 서 있을 구역과 자리만 정한다. 구역은 화면 분류일 뿐 권한·DB 접근을 주지 않는다.
 */
export type StudioZone = "hub" | "collaboration" | "tools" | "vault" | "sandbox" | "security";

export const STUDIO_ZONE_LABELS: Record<StudioZone, string> = {
  hub: "Orchestration Hub",
  collaboration: "Agent Collaboration",
  tools: "Tool & System Integration",
  vault: "Secure Data Vault",
  sandbox: "Agent Sandbox",
  security: "Security Monitoring",
};

/** 부서별 기본 구역 */
const DEPARTMENT_ZONES: Record<DepartmentName, StudioZone> = {
  총괄실: "hub",
  운영실: "hub",
  리서치실: "collaboration",
  영업실: "collaboration",
  공학실: "tools",
  개발실: "tools",
  데이터실: "vault",
  크리에이티브실: "sandbox",
  인프라실: "vault",
};

/** 부서 기본값과 다른 구역에 서는 에이전트 (하는 일 기준) */
const CODE_ZONES: Partial<Record<string, StudioZone>> = {
  app_dev: "sandbox",
  tester: "sandbox",
  deployer: "sandbox",
  security_watcher: "security",
  cost_manager: "security",
};

/**
 * 구역별 서 있을 자리 (방 좌표, 레지스트리 순서대로 채운다). 4층 평면(office-floors.ts)의 가구 발자리·통로·보안 출입구와
 * 허브 홀로그램·샌드박스 캡슐·모니터 벽 뒤(가려지는 곳)를 피하고, 이름표가 겹치지 않게 한 줄 안에서는 150 이상 띄우고 줄끼리는 앞뒤로 엇갈리게 했다.
 */
const ZONE_SPOTS: Record<StudioZone, readonly Pt[]> = {
  hub: [[1440, 985], [1904, 985], [2090, 1000]],
  collaboration: [[420, 575], [600, 555], [780, 575], [1110, 600], [230, 690], [950, 690], [1270, 690], [890, 830], [1120, 830], [1300, 830]],
  tools: [[2090, 600], [2270, 600], [2180, 720], [2360, 720], [2090, 840], [2270, 840]],
  vault: [[1420, 650], [1550, 700], [1794, 700], [1924, 650]],
  sandbox: [[230, 1100], [430, 1100], [630, 1100], [830, 1100], [1000, 990], [1060, 1140], [1230, 1040]],
  security: [[2420, 1080], [3130, 1040]],
};

/** 에이전트 캐릭터 크기: 오너·접속자보다 작게 해 여러 명이 한 공간에 서도 가구와 통로를 가리지 않게 한다 */
const AGENT_SIZE = 0.62;

export type StudioAgent = {
  agent: OfficeAgent;
  zone: StudioZone;
  /** 3D 공간에 서는 자리. 캐릭터가 없는 에이전트(kind "infra": 금고의 서버 랙 자체를 누른다)나 자리가 모자라면 null */
  at: Pt | null;
};

/** 레지스트리의 에이전트마다 한 번씩: 같은 code는 한 번만 넣고, 레지스트리에 없는 에이전트는 만들지 않는다 */
export function studioRoster(): StudioAgent[] {
  const seen = new Set<string>();
  const used: Partial<Record<StudioZone, number>> = {};
  return AGENTS.flatMap((agent): StudioAgent[] => {
    if (seen.has(agent.code)) return [];
    seen.add(agent.code);
    const zone = CODE_ZONES[agent.code] ?? DEPARTMENT_ZONES[agent.department];
    if (agent.kind === "infra") return [{ agent, zone, at: null }];
    const index = used[zone] ?? 0;
    used[zone] = index + 1;
    return [{ agent, zone, at: ZONE_SPOTS[zone][index] ?? null }];
  });
}

/**
 * 3D 캐릭터 목록: 자리가 있는 에이전트만, 캐릭터 id = 레지스트리 code.
 * 모든 에이전트는 1층 안내 NPC와 같은 공식 마리 그림에 금메달 목걸이를 건다 (왕관은 오너 용이만). 외형은 모두 같고 이름표·부서 색·구역으로 구분한다.
 */
export function studioPeople(roster: StudioAgent[]): OfficePerson[] {
  return roster.flatMap(({ agent, at }) => {
    if (!at) return [];
    return [
      {
        id: agent.code,
        name: agentLabel(agent),
        sprite: { kind: "mari" },
        medal: true,
        tagColor: agent.color,
        subtitle: `${agent.role} · ${agent.department}`,
        at,
        size: AGENT_SIZE,
      },
    ];
  });
}
