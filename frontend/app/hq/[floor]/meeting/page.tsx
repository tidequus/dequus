import { redirect } from "next/navigation";

// 중앙 회의실은 3층 Team Headquarters 안으로 옮겼다. 예전 주소는 3층으로 보낸다. 그 밖의 주소는 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ floor: "3" }];
}

export default function HqMeetingPage() {
  redirect("/hq/3");
}
