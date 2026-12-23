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

// 층 설명 문구 (화면 표시용). 층 이름은 백엔드 응답을 쓴다.
export const FLOOR_SUMMARIES: Record<number, string> = {
  1: "공지·공용 채팅·자기소개·Q&A",
  2: "과정별 강의실·프로젝트실·자료실",
  3: "부서·프로젝트 사무실, 게시판과 업무",
  4: "부서·팀원 관리, 업무 승인, 감사 로그",
  5: "핵심 사업 데이터·전략·AI 에이전트 관리",
};

// 페이지 제목용 층 이름 (서버 컴포넌트 메타데이터에서만 쓴다)
export const FLOOR_TITLES: Record<number, string> = {
  1: "웰컴 라운지",
  2: "교육 및 협업",
  3: "부서 및 프로젝트",
  4: "경영 및 관리자",
  5: "오너 프라이빗룸",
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

export const DEFAULT_CHARACTER: SimplifiedCharacterSpec = {
  base_key: "dragon",
  color_variant: "sky",
  expression: "smile",
  accessory: "none",
  prop: "none",
};
