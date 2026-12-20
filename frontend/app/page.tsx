import { TidequusHome } from "@/components/home/tidequus-home";

// 홈 화면. 서버 컴포넌트로 두고, 화면 내용(검색·앱 타일·용과 말 무대)은 TidequusHome이 그린다.
// 메타데이터(title, description, og)는 app/layout.tsx에 있는 것을 그대로 쓴다.
export default function MainPage() {
  return <TidequusHome />;
}
