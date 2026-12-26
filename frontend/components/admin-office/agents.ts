// 에이전트 명단 (레지스트리). admin-office-kit의 agents.json을 옮겼다. 4층 AI Agent Studio 배치(agent-studio-layout.ts)와 /admin/agents/{code}가 쓴다.
// 이동 경로는 /admin/agents/{code} (총괄 orchestrator, 서버실 infra)로 통일하되,
// 화면이 이미 있는 에이전트는 READY_ROUTES의 주소로 바로 간다 (예: 메일 관리자 → /admin/mail).

export type DepartmentName =
  | "총괄실"
  | "리서치실"
  | "운영실"
  | "공학실"
  | "영업실"
  | "데이터실"
  | "크리에이티브실"
  | "개발실"
  | "인프라실";

/** orchestrator = 총괄 용, agent = 말 에이전트, infra = 서버실(캐릭터 없이 4층 금고의 서버 랙이 선택 대상) */
export type AgentKind = "orchestrator" | "agent" | "infra";

export type OfficeAgent = {
  code: string;
  role: string;
  nickname: string | null;
  department: DepartmentName;
  color: string;
  route: string;
  kind: AgentKind;
};

export const DEPARTMENT_COLORS: Record<DepartmentName, string> = {
  총괄실: "#4b74ff",
  리서치실: "#f2a65a",
  운영실: "#f2c46d",
  공학실: "#5fc6a8",
  영업실: "#a78bfa",
  데이터실: "#7fa7e0",
  크리에이티브실: "#f4a6c8",
  개발실: "#f19a8f",
  인프라실: "#8a8fa8",
};

type AgentSource = Omit<OfficeAgent, "route" | "color">;

const AGENT_SOURCES: AgentSource[] = [
  {
    code: "orchestrator",
    role: "총괄 에이전트",
    nickname: "용마",
    department: "총괄실",
    kind: "orchestrator",
  },
  // 리서치실
  {
    code: "web_searcher",
    role: "웹 검색",
    nickname: "찾음",
    department: "리서치실",
    kind: "agent",
  },
  {
    code: "paper_reader",
    role: "논문 리더",
    nickname: "책갈피",
    department: "리서치실",
    kind: "agent",
  },
  {
    code: "patent_checker",
    role: "특허·상표",
    nickname: "도장",
    department: "리서치실",
    kind: "agent",
  },
  {
    code: "persona_manager",
    role: "페르소나",
    nickname: "파수",
    department: "리서치실",
    kind: "agent",
  },
  // 운영실
  {
    code: "mail_manager",
    role: "메일 관리자",
    nickname: "나래",
    department: "운영실",
    kind: "agent",
  },
  {
    code: "schedule_keeper",
    role: "일정 비서",
    nickname: "때맞춤",
    department: "운영실",
    kind: "agent",
  },
  // 공학실
  {
    code: "machine_analyst",
    role: "전기 머신 해석",
    nickname: "번개",
    department: "공학실",
    kind: "agent",
  },
  {
    code: "rectifier_designer",
    role: "정류기 설계",
    nickname: "한결",
    department: "공학실",
    kind: "agent",
  },
  // 영업실
  {
    code: "customer_analyst",
    role: "고객 분석",
    nickname: "눈썰미",
    department: "영업실",
    kind: "agent",
  },
  {
    code: "quote_calculator",
    role: "견적 계산",
    nickname: "셈이",
    department: "영업실",
    kind: "agent",
  },
  {
    code: "proposal_writer",
    role: "제안서",
    nickname: "말씨",
    department: "영업실",
    kind: "agent",
  },
  {
    code: "competitor_analyst",
    role: "경쟁사 비교",
    nickname: "저울",
    department: "영업실",
    kind: "agent",
  },
  // 데이터실
  {
    code: "data_cleaner",
    role: "데이터 정제",
    nickname: "말끔",
    department: "데이터실",
    kind: "agent",
  },
  {
    code: "visualizer",
    role: "시각화",
    nickname: "그림자",
    department: "데이터실",
    kind: "agent",
  },
  {
    code: "predictor",
    role: "예측 모델",
    nickname: "미리",
    department: "데이터실",
    kind: "agent",
  },
  {
    code: "map_analyst",
    role: "지도 분석",
    nickname: "길잡이",
    department: "데이터실",
    kind: "agent",
  },
  // 크리에이티브실
  {
    code: "designer",
    role: "디자인",
    nickname: "고운",
    department: "크리에이티브실",
    kind: "agent",
  },
  {
    code: "saju_reader",
    role: "사주 풀이",
    nickname: "별님",
    department: "크리에이티브실",
    kind: "agent",
  },
  {
    code: "copywriter",
    role: "카피라이터",
    nickname: "글결",
    department: "크리에이티브실",
    kind: "agent",
  },
  {
    code: "translator",
    role: "번역",
    nickname: "다리",
    department: "크리에이티브실",
    kind: "agent",
  },
  // 개발실
  {
    code: "frontend_dev",
    role: "프론트엔드",
    nickname: "화면",
    department: "개발실",
    kind: "agent",
  },
  {
    code: "backend_dev",
    role: "백엔드",
    nickname: "뿌리",
    department: "개발실",
    kind: "agent",
  },
  // 인프라실: 캐릭터 없이 4층 보안 데이터 금고의 서버 랙이 선택 대상
  {
    code: "infra",
    role: "서버·인프라 관리",
    nickname: "인프라실",
    department: "인프라실",
    kind: "infra",
  },
  // 나중에 추가된 에이전트 (4층 배치는 agent-studio-layout.ts가 부서·하는 일로 정한다)
  { code: "market_researcher", role: "시장 조사", nickname: null, department: "리서치실", kind: "agent" },
  { code: "sales_mailer", role: "영업 메일", nickname: null, department: "영업실", kind: "agent" },
  { code: "numerical_solver", role: "수치 계산", nickname: null, department: "공학실", kind: "agent" },
  { code: "drawing_reader", role: "도면 판독", nickname: null, department: "공학실", kind: "agent" },
  { code: "app_dev", role: "앱 개발", nickname: null, department: "개발실", kind: "agent" },
  { code: "tester", role: "테스트", nickname: null, department: "개발실", kind: "agent" },
  { code: "deployer", role: "배포", nickname: null, department: "개발실", kind: "agent" },
  { code: "security_watcher", role: "보안 감시", nickname: null, department: "운영실", kind: "agent" },
  { code: "cost_manager", role: "비용 관리", nickname: null, department: "운영실", kind: "agent" },
];

// 이미 만들어진 화면이 있는 에이전트는 "준비 중" 페이지를 거치지 않고 그 화면으로 바로 간다.
const READY_ROUTES: Partial<Record<string, string>> = {
  mail_manager: "/admin/mail",
  persona_manager: "/admin/persona",
};

export const AGENTS: OfficeAgent[] = AGENT_SOURCES.map((agent) => ({
  ...agent,
  color: DEPARTMENT_COLORS[agent.department],
  route: READY_ROUTES[agent.code] ?? `/admin/agents/${agent.code}`,
}));

export function findAgent(code: string): OfficeAgent | undefined {
  return AGENTS.find((agent) => agent.code === code);
}

/** 상세 패널·들어가기 버튼에 쓰는 이름. 별명이 없으면 하는 일 */
export function agentLabel(agent: OfficeAgent): string {
  return agent.nickname ?? agent.role;
}
