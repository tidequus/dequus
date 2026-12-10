// 백엔드(FastAPI) 기본 주소. 배포 환경에서는 NEXT_PUBLIC_API_URL로 지정한다.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://api.tidequus.com"
    : "http://127.0.0.1:8080");
