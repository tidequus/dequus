// 가상 본사(/hq) 화면용 공용 타입·표시 문구. 실제 데이터와 권한은 백엔드 /hq API가 정한다.

export type HqRoleKey =
  | "owner"
  | "administrator"
  | "department_manager"
  | "team_leader"
  | "team_member"
  | "education_member"
  | "external_guest"
  | "ai_agent";

export type OfficeType =
  | "lounge"
  | "lecture_room"
  | "project_room"
  | "collaboration_room"
  | "archive"
  | "department"
  | "project"
  | "management"
  | "owner_room";

export type CharacterBase = "dragon" | "horse";
export type CharacterColor = "sky" | "mint" | "lavender" | "peach" | "cream";
export type CharacterExpression = "smile" | "joy" | "wink" | "calm";
export type CharacterAccessory = "none" | "glasses" | "ribbon" | "headset" | "cap";
export type CharacterProp = "none" | "laptop" | "book" | "coffee";

/** 단순화 캐릭터 레이어 선택값 (백엔드 characters.layers 옵션과 같은 값) */
export type SimplifiedCharacterSpec = {
  base_key: CharacterBase;
  color_variant: CharacterColor;
  expression: CharacterExpression;
  accessory: CharacterAccessory;
  prop: CharacterProp;
};

export const HQ_FLOOR_NUMBERS = [1, 2, 3, 4, 5] as const;

// 층 설명 문구 (화면 표시용)
export const FLOOR_SUMMARIES: Record<number, string> = {
  1: "안내와 공지",
  2: "회원 캐릭터 · 일반회원 정원 30명",
  3: "팀원 자리 · 오너 포함 정원 5명",
  4: "메일 관리자 · AI 에이전트",
  5: "총괄 에이전트 · 데이터 · 보안 자료",
};

// 화면에 보이는 층 이름. DB의 층 이름은 4단계에서 같은 이름으로 바꾼다 (design/hq/phase5/PROMPT.md 층 구성).
export const FLOOR_TITLES: Record<number, string> = {
  1: "공용 로비",
  2: "회원 라운지",
  3: "팀 작업장",
  4: "메일 · AI 에이전트실",
  5: "총괄 · 데이터 보안실",
};

// 건물 그림의 층 이름표 아랫줄: 들어갈 수 있는 사람 (판정은 서버가 한다)
export const FLOOR_ACCESS_NOTES: Record<number, string> = {
  1: "로그인한 모든 사람",
  2: "로그인한 모든 사람",
  3: "팀원 · 관리자 · 오너",
  4: "오너 전용",
  5: "오너 전용",
};

// 건물 그림 오른쪽 표지판 문구 (1F는 표지판이 없다)
export const FLOOR_SIGNS: Record<number, string> = {
  2: "공용 라운지 · 30석",
  3: "팀 전용 · 5명",
  4: "오너 전용",
  5: "오너 전용",
};

export const OFFICE_TYPE_LABELS: Record<OfficeType, string> = {
  lounge: "라운지",
  lecture_room: "강의실",
  project_room: "프로젝트실",
  collaboration_room: "협업실",
  archive: "자료실",
  department: "부서",
  project: "프로젝트",
  management: "관리",
  owner_room: "오너 전용",
};

export const OFFICE_TYPES_BY_FLOOR: Record<number, OfficeType[]> = {
  1: ["lounge"],
  2: ["lecture_room", "project_room", "collaboration_room", "archive"],
  3: ["department", "project"],
  4: ["management"],
  5: ["owner_room"],
};

export const ROLE_LABELS: Record<HqRoleKey, string> = {
  owner: "오너",
  administrator: "관리자",
  department_manager: "부서 책임자",
  team_leader: "팀장",
  team_member: "팀원",
  education_member: "교육 참여자",
  external_guest: "외부 방문자",
  ai_agent: "AI 에이전트",
};

export const CHARACTER_OPTIONS = {
  base_key: [
    { value: "dragon", label: "용" },
    { value: "horse", label: "말" },
  ],
  color_variant: [
    { value: "sky", label: "하늘" },
    { value: "mint", label: "민트" },
    { value: "lavender", label: "라벤더" },
    { value: "peach", label: "복숭아" },
    { value: "cream", label: "크림" },
  ],
  expression: [
    { value: "smile", label: "미소" },
    { value: "joy", label: "기쁨" },
    { value: "wink", label: "윙크" },
    { value: "calm", label: "차분" },
  ],
  // 캐릭터 고르기 화면에 보이는 표정. calm은 저장값으로만 남기고 smile 그림으로 보여 준다.
  expression_choices: [
    { value: "smile", label: "미소" },
    { value: "joy", label: "기쁨" },
    { value: "wink", label: "윙크" },
  ],
  accessory: [
    { value: "none", label: "없음" },
    { value: "glasses", label: "안경" },
    { value: "ribbon", label: "리본" },
    { value: "headset", label: "헤드셋" },
    { value: "cap", label: "모자" },
  ],
  prop: [
    { value: "none", label: "없음" },
    { value: "laptop", label: "노트북" },
    { value: "book", label: "책" },
    { value: "coffee", label: "커피" },
  ],
} as const;

// 색 선택은 그림 색이 아니라 이름표 색으로 쓴다 (그림은 원본 그대로)
export const NAME_TAG_COLORS: Record<CharacterColor, string> = {
  sky: "#7fb2ff",
  mint: "#5fc6a8",
  lavender: "#a78bfa",
  peach: "#ff9f7f",
  cream: "#e3b54f",
};

// 이름표 기본색은 라벤더 (화면 기본값·서버 기본값과 같다. 하늘색은 오너 자리 색과 겹친다)
export const DEFAULT_CHARACTER: SimplifiedCharacterSpec = {
  base_key: "dragon",
  color_variant: "lavender",
  expression: "smile",
  accessory: "none",
  prop: "none",
};
