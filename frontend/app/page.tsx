import { TidequusHome } from "@/components/home/tidequus-home";

// 홈 화면. 서버 컴포넌트로 두고, 구름나라 광장 장면과 그 위의 시작하기·검색·앱 타일은 모두 TidequusHome이 그린다.
// 메타데이터(title, description, og)는 app/layout.tsx에 있는 것을 그대로 쓴다.
export default function MainPage() {
  return <TidequusHome />;
}
