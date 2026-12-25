/**
 * 2층 중앙 쇼케이스 화면.
 * 지금은 예시 데이터를 보여 준다. 나중에 백엔드 API의 실제 프로젝트 목록을 같은 모양(ShowcaseItem)으로 넘기면 된다.
 */

export interface ShowcaseItem {
  title: string;
  team: string;
  summary: string;
  tags: string[];
}

/** 화면 자리 채움용 예시. 실제 프로젝트·성과·수상 실적이 아니다 (화면에도 "예시"로 표시한다). */
export const SAMPLE_SHOWCASE: ShowcaseItem[] = [
  { title: "프로젝트 전시 자리", team: "예시 팀 A", summary: "학우들의 프로젝트가 등록되면 이곳에 소개됩니다.", tags: ["Web", "AI"] },
  { title: "발표 일정 안내 자리", team: "예시 팀 B", summary: "프로젝트 발표 일정이 정해지면 이곳에 안내됩니다.", tags: ["발표", "데모"] },
  { title: "교육 과정 소개 자리", team: "TIDEQUUS 교육", summary: "진행 중인 교육 과정을 이곳에서 소개할 예정입니다.", tags: ["Learn", "Grow"] },
];

export interface ShowcaseView {
  items: ShowcaseItem[];
  /** 지금 보여 줄 항목 번호 (항목 수로 나눈 나머지를 쓴다) */
  index: number;
  /** true면 "예시" 표시를 붙인다 */
  sample: boolean;
  /** TIDEQUUS 공식 심볼 그림 (못 불러왔으면 null) */
  symbol: HTMLImageElement | null;
}

function wrap(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (c.measureText(line + ch).width > width && line) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

/** w×h 그림판에 쇼케이스 화면을 그린다 */
export function drawShowcase(c: CanvasRenderingContext2D, w: number, h: number, view: ShowcaseView): void {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#7fa6f6");
  sky.addColorStop(0.6, "#bcd3ff");
  sky.addColorStop(1, "#eef0ff");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  // 아래쪽 도시 실루엣과 구름
  c.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 14; i++) {
    const bw = w * (0.035 + ((i * 7) % 5) * 0.006);
    const bh = h * (0.14 + ((i * 11) % 7) * 0.035);
    c.fillRect(w * 0.02 + i * w * 0.07, h - bh, bw, bh);
  }
  c.fillStyle = "rgba(255,255,255,0.9)";
  for (const [x, y, r] of [[0.1, 0.9, 0.06], [0.2, 0.94, 0.05], [0.82, 0.92, 0.07], [0.93, 0.88, 0.05]] as const) {
    c.beginPath();
    c.arc(w * x, h * y, w * r, 0, Math.PI * 2);
    c.fill();
  }

  // 왼쪽: 심볼과 이름
  const left = w * 0.27;
  if (view.symbol) {
    const s = h * 0.36;
    c.drawImage(view.symbol, left - (s * view.symbol.width) / view.symbol.height / 2, h * 0.14, (s * view.symbol.width) / view.symbol.height, s);
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.shadowColor = "rgba(59,79,201,0.55)";
  c.shadowBlur = 14;
  c.font = `800 ${Math.round(h * 0.13)}px system-ui, "Segoe UI", sans-serif`;
  c.fillText("TIDEQUUS", left, h * 0.62);
  c.shadowBlur = 0;
  c.fillStyle = "#3b4fc9";
  c.font = `700 ${Math.round(h * 0.055)}px system-ui, "Segoe UI", sans-serif`;
  c.fillText("Learn · Grow · Dream", left, h * 0.73);

  // 오른쪽: 쇼케이스 카드
  const items = view.items;
  const x0 = w * 0.52;
  const y0 = h * 0.12;
  const cw = w * 0.44;
  const ch = h * 0.72;
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.beginPath();
  c.roundRect(x0, y0, cw, ch, h * 0.05);
  c.fill();
  c.textAlign = "left";
  c.fillStyle = "#6b78d6";
  c.font = `700 ${Math.round(h * 0.045)}px system-ui, "Malgun Gothic", sans-serif`;
  c.fillText("SHOWCASE", x0 + cw * 0.07, y0 + ch * 0.13);
  if (view.sample) {
    const label = "예시 화면";
    c.font = `700 ${Math.round(h * 0.04)}px system-ui, "Malgun Gothic", sans-serif`;
    const lw = c.measureText(label).width + h * 0.06;
    c.fillStyle = "#ffe7b0";
    c.beginPath();
    c.roundRect(x0 + cw * 0.93 - lw, y0 + ch * 0.07, lw, h * 0.075, h * 0.037);
    c.fill();
    c.fillStyle = "#9a6412";
    c.textAlign = "center";
    c.fillText(label, x0 + cw * 0.93 - lw / 2, y0 + ch * 0.07 + h * 0.0375);
    c.textAlign = "left";
  }
  const item = items.length ? items[((view.index % items.length) + items.length) % items.length] : undefined;
  if (item) {
    c.fillStyle = "#2f2a78";
    c.font = `800 ${Math.round(h * 0.07)}px system-ui, "Malgun Gothic", sans-serif`;
    c.fillText(item.title, x0 + cw * 0.07, y0 + ch * 0.32);
    c.fillStyle = "#6b6396";
    c.font = `600 ${Math.round(h * 0.045)}px system-ui, "Malgun Gothic", sans-serif`;
    c.fillText(item.team, x0 + cw * 0.07, y0 + ch * 0.45);
    c.fillStyle = "#4a4675";
    c.font = `500 ${Math.round(h * 0.045)}px system-ui, "Malgun Gothic", sans-serif`;
    wrap(c, item.summary, cw * 0.86)
      .slice(0, 2)
      .forEach((line, i) => c.fillText(line, x0 + cw * 0.07, y0 + ch * (0.6 + i * 0.1)));
    let tx = x0 + cw * 0.07;
    c.font = `700 ${Math.round(h * 0.038)}px system-ui, "Malgun Gothic", sans-serif`;
    for (const tag of item.tags) {
      const tw = c.measureText(tag).width + h * 0.05;
      c.fillStyle = "#e5eaff";
      c.beginPath();
      c.roundRect(tx, y0 + ch * 0.8, tw, h * 0.07, h * 0.035);
      c.fill();
      c.fillStyle = "#4c5fd6";
      c.fillText(tag, tx + h * 0.025, y0 + ch * 0.8 + h * 0.035);
      tx += tw + h * 0.02;
    }
  }
  // 넘김 점
  items.forEach((_, i) => {
    c.fillStyle = item && i === ((view.index % items.length) + items.length) % items.length ? "#4c5fd6" : "rgba(76,95,214,0.3)";
    c.beginPath();
    c.arc(x0 + cw / 2 + (i - (items.length - 1) / 2) * h * 0.05, y0 + ch + h * 0.06, h * 0.014, 0, Math.PI * 2);
    c.fill();
  });
}
