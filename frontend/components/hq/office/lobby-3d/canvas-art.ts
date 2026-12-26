/**
 * 3D 층 화면에 쓰는 캔버스 그림 (three.js 없음): 하늘·구름, 벽 화면·간판, 배지.
 * 그린 캔버스는 office-lobby-3d가 텍스처로 만든다.
 */
import type { Panel } from "../office-floors";

export const SANS = '"Segoe UI", system-ui, "Malgun Gothic", sans-serif';

function clouds(c: CanvasRenderingContext2D, w: number, h: number, seed: number, count: number, low: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++) {
    const cx = rnd() * w;
    const cy = low * h + rnd() * (1 - low) * h;
    const r = (0.04 + rnd() * 0.06) * w;
    c.fillStyle = `rgba(255,255,255,${0.75 + rnd() * 0.25})`;
    for (const [dx, dy, k] of [[-1, 0.2, 0.7], [0, 0, 1], [1, 0.15, 0.8], [0.5, -0.4, 0.75], [-0.5, -0.35, 0.65]] as const) {
      c.beginPath();
      c.arc(cx + dx * r, cy + dy * r, r * k, 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** 하늘 화면: 그라데이션과 구름. castle이면 성과 앞쪽 구름을 더 그린다 */
export function drawSky(c: CanvasRenderingContext2D, w: number, h: number, castle: boolean, seed: number) {
  const q = c.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, "#7d9ff4");
  q.addColorStop(0.55, "#bcd0ff");
  q.addColorStop(1, "#f1e7ff");
  c.fillStyle = q;
  c.fillRect(0, 0, w, h);
  clouds(c, w, h, seed, 9, 0.45);
  if (castle) {
    const base = h * 0.78;
    const towers: [number, number, number][] = [
      [0.5, 0.42, 0.07], [0.42, 0.3, 0.05], [0.58, 0.3, 0.05], [0.36, 0.2, 0.04], [0.64, 0.2, 0.04], [0.47, 0.36, 0.035], [0.53, 0.36, 0.035],
    ];
    c.fillStyle = "#e9e5ff";
    c.fillRect(w * 0.33, base - h * 0.14, w * 0.34, h * 0.14);
    for (const [x, tall, tw] of towers) {
      const tx = x * w;
      const top = base - tall * h - h * 0.14;
      c.fillStyle = "#f3f0ff";
      c.fillRect(tx - (tw * w) / 2, top, tw * w, base - top);
      c.fillStyle = "#8e91e6";
      c.beginPath();
      c.moveTo(tx - (tw * w) / 2 - 4, top);
      c.lineTo(tx, top - tall * h * 0.45);
      c.lineTo(tx + (tw * w) / 2 + 4, top);
      c.fill();
      c.fillStyle = "#ffd98f";
      c.fillRect(tx - 4, top + 18, 8, 14);
    }
    clouds(c, w, h, seed + 7, 12, 0.8);
  }
}

export function badge(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  c.font = `700 ${size}px ${SANS}`;
  const bw = c.measureText(text).width + size;
  c.fillStyle = "#ffe7b0";
  c.beginPath();
  c.roundRect(x - bw, y, bw, size * 1.7, size * 0.85);
  c.fill();
  c.fillStyle = "#9a6412";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, x - bw / 2, y + size * 0.85);
}
export function skyFill(c: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string) {
  const q = c.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, top);
  q.addColorStop(1, bottom);
  c.fillStyle = q;
  c.fillRect(0, 0, w, h);
}
/** 벽 화면·간판 그림. 채용 화면에는 마리 그림(mari)을 넣는다 */
export function drawPanel(c: CanvasRenderingContext2D, w: number, h: number, art: Panel["art"], mari: HTMLImageElement) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (art === "learning-sign" || art === "careers-sign") {
    const q = c.createLinearGradient(0, 0, w, 0);
    q.addColorStop(0, "#5f7ce8");
    q.addColorStop(1, "#8aa6ff");
    c.fillStyle = q;
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 8, (h - 8) / 2);
    c.fill();
    c.strokeStyle = "#ffffff";
    c.lineWidth = Math.max(4, h * 0.06);
    c.stroke();
    // 아이콘: 학사모 또는 서류 가방
    const ix = h * 0.62;
    const iy = h / 2;
    const r = h * 0.26;
    c.fillStyle = "#ffffff";
    if (art === "learning-sign") {
      c.beginPath();
      c.moveTo(ix - r * 1.3, iy - r * 0.2);
      c.lineTo(ix, iy - r * 0.8);
      c.lineTo(ix + r * 1.3, iy - r * 0.2);
      c.lineTo(ix, iy + r * 0.4);
      c.closePath();
      c.fill();
      c.fillRect(ix - r * 0.7, iy, r * 1.4, r * 0.7);
    } else {
      c.fillRect(ix - r * 1.1, iy - r * 0.55, r * 2.2, r * 1.4);
      c.strokeStyle = "#ffffff";
      c.lineWidth = r * 0.22;
      c.strokeRect(ix - r * 0.45, iy - r * 0.95, r * 0.9, r * 0.5);
    }
    c.fillStyle = "#ffffff";
    c.font = `700 ${Math.round(h * 0.42)}px ${SANS}`;
    c.fillText(art === "learning-sign" ? "Learning Center" : "Careers", w / 2 + h * 0.35, h / 2 + 2);
    return;
  }
  if (art === "world-map") {
    // 5층 전략 회의실: 점으로 그린 대륙 윤곽과 위경선 (장식 그림. 지점·수치 표시 없음)
    skyFill(c, w, h, "#24306a", "#33427a");
    c.strokeStyle = "rgba(201,184,255,0.22)";
    c.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) {
      c.beginPath();
      c.moveTo(0, (h * i) / 6);
      c.lineTo(w, (h * i) / 6);
      c.stroke();
    }
    for (let i = 1; i < 12; i++) {
      c.beginPath();
      c.moveTo((w * i) / 12, 0);
      c.lineTo((w * i) / 12, h);
      c.stroke();
    }
    // 대륙: 겹친 타원 안의 점 (가로·세로 비율로 위치를 정한다)
    const lands: [number, number, number, number][] = [
      [0.2, 0.32, 0.11, 0.14], [0.26, 0.5, 0.05, 0.1], [0.3, 0.7, 0.05, 0.14],
      [0.49, 0.3, 0.06, 0.1], [0.52, 0.58, 0.07, 0.17], [0.66, 0.3, 0.16, 0.14], [0.72, 0.52, 0.05, 0.08], [0.82, 0.74, 0.06, 0.07],
    ];
    const step = Math.max(6, w / 90);
    for (let y = step; y < h; y += step) {
      for (let x = step; x < w; x += step) {
        if (!lands.some(([lx, ly, rx, ry]) => ((x / w - lx) / rx) ** 2 + ((y / h - ly) / ry) ** 2 < 1)) continue;
        c.fillStyle = "rgba(255,217,143,0.85)";
        c.beginPath();
        c.arc(x, y, step * 0.28, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.font = `700 ${Math.round(h * 0.07)}px ${SANS}`;
    c.fillText("GLOBAL STRATEGY", w / 2, h * 0.92);
    return;
  }
  if (art === "dream" || art === "career-menu") {
    skyFill(c, w, h, "#5d78e6", "#8fa9ff");
    c.strokeStyle = "rgba(255,255,255,0.85)";
    c.lineWidth = w * 0.025;
    c.beginPath();
    c.roundRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12, w * 0.08);
    c.stroke();
    c.fillStyle = "#ffffff";
    if (art === "dream") {
      // 구름 아이콘과 문구
      for (const [dx, dy, rr] of [[-0.12, 0.02, 0.1], [0, -0.04, 0.13], [0.13, 0.02, 0.09]] as const) {
        c.beginPath();
        c.arc(w * (0.5 + dx), h * (0.22 + dy), w * rr, 0, Math.PI * 2);
        c.fill();
      }
      c.font = `700 ${Math.round(w * 0.13)}px ${SANS}`;
      ["Dream", "Your Career", "with", "TIDEQUUS"].forEach((line, i) => c.fillText(line, w / 2, h * (0.45 + i * 0.12)));
    } else {
      c.textAlign = "left";
      c.font = `700 ${Math.round(w * 0.12)}px ${SANS}`;
      ["Recruit", "Internship", "Career", "Growth"].forEach((line, i) => {
        const y = h * (0.2 + i * 0.19);
        c.beginPath();
        c.roundRect(w * 0.16, y - w * 0.07, w * 0.14, w * 0.14, w * 0.03);
        c.fill();
        c.fillText(line, w * 0.36, y);
      });
    }
    return;
  }
  // 강의 화면 / 채용 화면: 하늘색 화면, 제목, 예시 표시
  skyFill(c, w, h, "#a9c4ff", "#eef2ff");
  c.fillStyle = "rgba(255,255,255,0.85)";
  for (const [x, y, rr] of [[0.15, 0.85, 0.09], [0.28, 0.9, 0.07], [0.8, 0.88, 0.1]] as const) {
    c.beginPath();
    c.arc(w * x, h * y, w * rr, 0, Math.PI * 2);
    c.fill();
  }
  badge(c, "예시 화면", w * 0.95, h * 0.07, Math.round(h * 0.07));
  c.textAlign = "left";
  c.textBaseline = "middle";
  if (art === "lecture") {
    c.fillStyle = "#2f3d9e";
    c.font = `800 ${Math.round(h * 0.12)}px ${SANS}`;
    c.fillText("Learning Board", w * 0.07, h * 0.2);
    c.font = `600 ${Math.round(h * 0.075)}px ${SANS}`;
    ["강의 일정이 이곳에 표시됩니다", "학습 자료가 이곳에 표시됩니다", "스터디 공지가 이곳에 표시됩니다"].forEach((line, i) => {
      const y = h * (0.42 + i * 0.15);
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.roundRect(w * 0.07, y - h * 0.06, w * 0.86, h * 0.12, h * 0.04);
      c.fill();
      c.fillStyle = "#4a4675";
      c.fillText(line, w * 0.11, y);
    });
  } else {
    c.fillStyle = "#2f3d9e";
    c.font = `800 ${Math.round(h * 0.15)}px ${SANS}`;
    c.fillText("Join", w * 0.08, h * 0.3);
    c.fillText("Our Team", w * 0.08, h * 0.48);
    c.fillStyle = "#4a4675";
    c.font = `600 ${Math.round(h * 0.07)}px ${SANS}`;
    c.fillText("채용 공고가 등록되면", w * 0.08, h * 0.66);
    c.fillText("이곳에 안내됩니다", w * 0.08, h * 0.76);
    const s = h * 0.72;
    c.drawImage(mari, w * 0.95 - (s * mari.width) / mari.height, h * 0.22, (s * mari.width) / mari.height, s);
  }
}
