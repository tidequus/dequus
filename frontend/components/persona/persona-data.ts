// /persona 페이지 카드 목록. 아직 동작하는 기능이 없으므로 모두 "준비 중"이고 링크를 걸지 않는다.
// 기능이 생기면 href를 넣으면 카드가 "시작하기" 링크로 바뀐다.

export type PersonaVisual =
  | "saju"
  | "personality"
  | "tarot"
  | "compatibility"
  | "dream"
  | "numerology"
  | "zodiac"
  | "career"
  | "self";

export type PersonaItem = {
  id: string;
  title: string;
  description: string;
  visual: PersonaVisual;
  href?: string;
};

export const PERSONA_ITEMS: PersonaItem[] = [
  { id: "saju", title: "사주팔자", description: "생년월일시 기반 운세 해석", visual: "saju" },
  { id: "personality", title: "성격 유형 검사", description: "성향 기반 성격 분류", visual: "personality" },
  { id: "tarot", title: "AI 타로", description: "카드 추첨 및 상징 해석", visual: "tarot" },
  { id: "compatibility", title: "AI 궁합", description: "두 사람의 유형과 관계 탐색", visual: "compatibility" },
  { id: "dream", title: "꿈 해몽", description: "꿈의 내용을 자연어로 해석", visual: "dream" },
  { id: "numerology", title: "수비학", description: "생년월일 기반 숫자 계산", visual: "numerology" },
  { id: "zodiac", title: "별자리 운세", description: "생일 기반 서양 별자리 해석", visual: "zodiac" },
  { id: "career", title: "직업 유형 검사", description: "흥미와 관심사 기반 유형 탐색", visual: "career" },
  { id: "self", title: "AI 성격 탐색", description: "질문과 답변을 통한 자기 탐색", visual: "self" },
];
