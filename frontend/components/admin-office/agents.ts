// 관리자 AI 사무실의 에이전트 명단. admin-office-kit의 agents.json을 옮겼고, 2D 위치는 새 사무실 그림(office-2d.webp)에 맞췄다.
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

/** orchestrator = 총괄 용, agent = 말 에이전트, infra = 서버실(캐릭터 없이 방 전체가 선택 대상) */
export type AgentKind = "orchestrator" | "agent" | "infra";

export type PositionPercent = { x: number; y: number };

/** 그림 대비 % 단위 상자: 왼쪽 위 x·y, 너비 w, 높이 h */
export type LabelBox = { x: number; y: number; w: number; h: number };

/** 3D 장면의 자리: 방 가운데 기준 x·z 거리와 바라보는 각도(라디안) */
export type AgentSeat = { x: number; z: number; facing: number };

export type OfficeAgent = {
  code: string;
  role: string;
  nickname: string | null;
  department: DepartmentName;
  color: string;
  route: string;
  kind: AgentKind;
  /** 2D 사무실 그림(office-2d.webp) 위 캐릭터 얼굴 위치 (그림 대비 %). 캐릭터 클릭 영역·스포트라이트 기준. 아직 그림에 없으면 null */
  position_percent: PositionPercent | null;
  /** 2D 그림에 그려진 말풍선 자리 (그림 대비 %). 그림 속 글자 일부에 오타가 있어 이 자리에 올바른 이름의 명패를 정확히 겹친다 */
  label_box: LabelBox | null;
  /** 3D 장면 자리. 아직 그림에 없으면 null */
  seat: AgentSeat | null;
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

/** 하도(河圖)처럼 3×3 배치: [열, 행], 가운데가 [0, 0] */
export const ROOM_CELLS: Record<DepartmentName, readonly [number, number]> = {
  총괄실: [0, 0],
  리서치실: [-1, -1],
  운영실: [0, -1],
  공학실: [1, -1],
  영업실: [-1, 0],
  데이터실: [1, 0],
  크리에이티브실: [-1, 1],
  인프라실: [0, 1],
  개발실: [1, 1],
};

type AgentSource = Omit<OfficeAgent, "route" | "color">;

const AGENT_SOURCES: AgentSource[] = [
  {
    code: "orchestrator",
    role: "총괄 에이전트",
    nickname: "용마",
    department: "총괄실",
    kind: "orchestrator",
    position_percent: { x: 54.7, y: 41.3 },
    label_box: { x: 47.95, y: 30.85, w: 14.24, h: 3.81 },
    seat: { x: 0, z: -1.2, facing: 0.25 },
  },
  // 리서치실 (위 왼쪽)
  {
    code: "web_searcher",
    role: "웹 검색",
    nickname: "찾음",
    department: "리서치실",
    kind: "agent",
    position_percent: { x: 19.8, y: 23.8 },
    label_box: { x: 14.08, y: 15.93, w: 9.82, h: 3.65 },
    seat: { x: -1.5, z: -1.3, facing: 0.65 },
  },
  {
    code: "paper_reader",
    role: "논문 리더",
    nickname: "책갈피",
    department: "리서치실",
    kind: "agent",
    position_percent: { x: 29.2, y: 19.9 },
    label_box: { x: 23.81, y: 11.97, w: 10.72, h: 3.65 },
    seat: { x: 1.3, z: -1.4, facing: 0.4 },
  },
  {
    code: "patent_checker",
    role: "특허·상표",
    nickname: "도장",
    department: "리서치실",
    kind: "agent",
    position_percent: { x: 37.4, y: 23.3 },
    label_box: { x: 34.78, y: 15.38, w: 10.47, h: 3.50 },
    seat: { x: 1.5, z: 1.2, facing: -0.2 },
  },
  {
    code: "persona_manager",
    role: "페르소나",
    nickname: "파수",
    department: "리서치실",
    kind: "agent",
    position_percent: { x: 28.4, y: 29.5 },
    label_box: { x: 23.98, y: 22.46, w: 10.64, h: 3.50 },
    seat: { x: -1.4, z: 1.3, facing: 0.9 },
  },
  // 운영실 (위 가운데)
  {
    code: "mail_manager",
    role: "메일 관리자",
    nickname: "나래",
    department: "운영실",
    kind: "agent",
    position_percent: { x: 44.3, y: 12.4 },
    label_box: { x: 37.32, y: 5.05, w: 11.87, h: 3.57 },
    seat: { x: -1.5, z: -0.4, facing: 0.15 },
  },
  {
    code: "schedule_keeper",
    role: "일정 비서",
    nickname: "때맞춤",
    department: "운영실",
    kind: "agent",
    position_percent: { x: 57.4, y: 12.4 },
    label_box: { x: 53.11, y: 5.05, w: 10.56, h: 3.57 },
    seat: { x: 1.5, z: -0.4, facing: -0.15 },
  },
  // 공학실 (위 오른쪽)
  {
    code: "machine_analyst",
    role: "전기 머신 해석",
    nickname: "번개",
    department: "공학실",
    kind: "agent",
    position_percent: { x: 71.5, y: 21.4 },
    label_box: { x: 64.32, y: 14.06, w: 13.18, h: 3.57 },
    seat: { x: -1.4, z: -0.3, facing: -0.5 },
  },
  {
    code: "rectifier_designer",
    role: "정류기 설계",
    nickname: "한결",
    department: "공학실",
    kind: "agent",
    position_percent: { x: 80.7, y: 24.8 },
    label_box: { x: 75.94, y: 17.17, w: 11.46, h: 3.50 },
    seat: { x: 1.4, z: 0.5, facing: -0.8 },
  },
  // 영업실 (가운데 왼쪽)
  {
    code: "customer_analyst",
    role: "고객 분석",
    nickname: "눈썰미",
    department: "영업실",
    kind: "agent",
    position_percent: { x: 20.0, y: 40.9 },
    label_box: { x: 13.50, y: 33.18, w: 11.29, h: 3.65 },
    seat: { x: -1.3, z: -1.4, facing: 1.0 },
  },
  {
    code: "quote_calculator",
    role: "견적 계산",
    nickname: "셈이",
    department: "영업실",
    kind: "agent",
    position_percent: { x: 11.1, y: 45.5 },
    label_box: { x: 5.07, y: 37.76, w: 10.64, h: 3.65 },
    seat: { x: -1.6, z: 1.1, facing: 1.25 },
  },
  {
    code: "proposal_writer",
    role: "제안서",
    nickname: "말씨",
    department: "영업실",
    kind: "agent",
    position_percent: { x: 29.1, y: 44.4 },
    label_box: { x: 25.70, y: 36.83, w: 9.08, h: 3.57 },
    seat: { x: 1.3, z: -1.1, facing: 1.4 },
  },
  {
    code: "competitor_analyst",
    role: "경쟁사 비교",
    nickname: "저울",
    department: "영업실",
    kind: "agent",
    position_percent: { x: 19.7, y: 51.1 },
    label_box: { x: 15.38, y: 43.75, w: 11.95, h: 3.57 },
    seat: { x: 1.1, z: 1.4, facing: 1.7 },
  },
  // 데이터실 (가운데 오른쪽)
  {
    code: "data_cleaner",
    role: "데이터 정제",
    nickname: "말끔",
    department: "데이터실",
    kind: "agent",
    position_percent: { x: 72.5, y: 44.8 },
    label_box: { x: 64.48, y: 36.91, w: 11.78, h: 3.65 },
    seat: { x: -1.3, z: -1.2, facing: -1.3 },
  },
  {
    code: "visualizer",
    role: "시각화",
    nickname: "그림자",
    department: "데이터실",
    kind: "agent",
    position_percent: { x: 81.3, y: 41.1 },
    label_box: { x: 75.04, y: 33.33, w: 9.17, h: 3.57 },
    seat: { x: 1.4, z: -1.3, facing: -1.1 },
  },
  {
    code: "predictor",
    role: "예측 모델",
    nickname: "미리",
    department: "데이터실",
    kind: "agent",
    position_percent: { x: 90.0, y: 45.5 },
    label_box: { x: 85.35, y: 37.84, w: 10.47, h: 3.57 },
    seat: { x: 1.4, z: 1.2, facing: -1.8 },
  },
  {
    code: "map_analyst",
    role: "지도 분석",
    nickname: "길잡이",
    department: "데이터실",
    kind: "agent",
    position_percent: { x: 82.7, y: 51.5 },
    label_box: { x: 75.37, y: 43.82, w: 10.64, h: 3.65 },
    seat: { x: -1.2, z: 1.3, facing: -1.6 },
  },
  // 크리에이티브실 (아래 왼쪽)
  {
    code: "designer",
    role: "디자인",
    nickname: "고운",
    department: "크리에이티브실",
    kind: "agent",
    position_percent: { x: 19.2, y: 65.0 },
    label_box: { x: 13.09, y: 57.19, w: 9.66, h: 3.65 },
    seat: { x: -1.5, z: -1.2, facing: 2.0 },
  },
  {
    code: "saju_reader",
    role: "사주 풀이",
    nickname: "별님",
    department: "크리에이티브실",
    kind: "agent",
    position_percent: { x: 28.3, y: 61.1 },
    label_box: { x: 24.22, y: 53.15, w: 11.13, h: 3.57 },
    seat: { x: 1.3, z: -1.3, facing: 2.3 },
  },
  {
    code: "copywriter",
    role: "카피라이터",
    nickname: "글결",
    department: "크리에이티브실",
    kind: "agent",
    position_percent: { x: 37.5, y: 66.6 },
    label_box: { x: 33.31, y: 58.90, w: 12.03, h: 3.65 },
    seat: { x: 1.4, z: 1.2, facing: 2.6 },
  },
  {
    code: "translator",
    role: "번역",
    nickname: "다리",
    department: "크리에이티브실",
    kind: "agent",
    position_percent: { x: 28.8, y: 71.9 },
    label_box: { x: 25.37, y: 64.10, w: 8.10, h: 3.65 },
    seat: { x: -1.3, z: 1.3, facing: 2.2 },
  },
  // 개발실 (아래 오른쪽)
  {
    code: "frontend_dev",
    role: "프론트엔드",
    nickname: "화면",
    department: "개발실",
    kind: "agent",
    position_percent: { x: 72.4, y: 61.1 },
    label_box: { x: 67.02, y: 53.69, w: 11.54, h: 3.57 },
    seat: { x: -1.3, z: -0.3, facing: -2.4 },
  },
  {
    code: "backend_dev",
    role: "백엔드",
    nickname: "뿌리",
    department: "개발실",
    kind: "agent",
    position_percent: { x: 82.3, y: 65.5 },
    label_box: { x: 77.50, y: 57.34, w: 9.00, h: 3.57 },
    seat: { x: 1.3, z: 0.5, facing: -2.6 },
  },
  // 인프라실 (아래 가운데): 서버 랙이 있는 방 전체
  {
    code: "infra",
    role: "서버·인프라 관리",
    nickname: "인프라실",
    department: "인프라실",
    kind: "infra",
    position_percent: { x: 50.5, y: 76.5 },
    label_box: { x: 43.29, y: 65.81, w: 14.73, h: 3.57 },
    seat: { x: 0, z: 0, facing: 0 },
  },
  // 아직 그림에 자리가 없는 에이전트: 페이지만 있고 장면에는 나오지 않는다.
  { code: "market_researcher", role: "시장 조사", nickname: null, department: "리서치실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "sales_mailer", role: "영업 메일", nickname: null, department: "영업실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "numerical_solver", role: "수치 계산", nickname: null, department: "공학실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "drawing_reader", role: "도면 판독", nickname: null, department: "공학실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "app_dev", role: "앱 개발", nickname: null, department: "개발실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "tester", role: "테스트", nickname: null, department: "개발실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "deployer", role: "배포", nickname: null, department: "개발실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "security_watcher", role: "보안 감시", nickname: null, department: "운영실", kind: "agent", position_percent: null, label_box: null, seat: null },
  { code: "cost_manager", role: "비용 관리", nickname: null, department: "운영실", kind: "agent", position_percent: null, label_box: null, seat: null },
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

/** 장면(3D·2D)에 자리가 있는 에이전트 */
export const SEATED_AGENTS = AGENTS.filter((agent) => agent.seat !== null);

export function findAgent(code: string): OfficeAgent | undefined {
  return AGENTS.find((agent) => agent.code === code);
}

/** 상세 패널·들어가기 버튼에 쓰는 이름. 별명이 없으면 하는 일 */
export function agentLabel(agent: OfficeAgent): string {
  return agent.nickname ?? agent.role;
}

/** 명패 말풍선: "별명 · 부서" (예: 나래 · 운영실). 별명이 부서 이름과 같으면(인프라실) 부서만 */
export function agentIdentity(agent: OfficeAgent): string {
  const name = agentLabel(agent);
  return name === agent.department ? agent.department : `${name} · ${agent.department}`;
}
