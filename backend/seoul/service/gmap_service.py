import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
API_KEY_ENV = "GOOGLE_MAPS_API_KEY"
REQUEST_TIMEOUT_SECONDS = 10

# 서울특별시경찰청 산하 경찰서 31곳 (구와 1:1이 아니다. 예: 중구 = 중부·남대문, 강남구 = 강남·수서)
POLICE_STATIONS = [
    "중부", "종로", "남대문", "서대문", "혜화", "용산", "성북", "동대문",
    "마포", "영등포", "성동", "동작", "광진", "서부", "강북", "금천",
    "중랑", "강남", "관악", "강서", "강동", "종암", "구로", "서초",
    "양천", "송파", "노원", "방배", "은평", "도봉", "수서",
]


class GMapError(Exception):
    """Google Maps 호출 실패(키 누락, 네트워크 오류, 검색 결과 없음 등). 5xx로 응답한다."""


class GMapService:

    def __init__(self, api_key: str | None = None):
        self.api_key = api_key if api_key is not None else os.getenv(API_KEY_ENV, "")

    def geocode(self, query: str) -> dict:
        """주소·장소 이름 하나를 Google Geocoding API로 검색해 첫 번째 결과를 반환한다."""
        if not self.api_key:
            raise GMapError(f"{API_KEY_ENV} 환경변수가 설정되지 않았습니다.")

        params = urllib.parse.urlencode({"address": query, "language": "ko", "key": self.api_key})
        try:
            with urllib.request.urlopen(f"{GEOCODE_URL}?{params}", timeout=REQUEST_TIMEOUT_SECONDS) as response:
                body = json.loads(response.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            # 예외 메시지에 키가 담긴 URL이 섞일 수 있어 원인은 체인으로만 남긴다
            raise GMapError(f"'{query}' 위치를 조회하지 못했습니다.") from error

        status = body.get("status")
        if status != "OK" or not body.get("results"):
            detail = body.get("error_message", "")
            raise GMapError(f"'{query}' 위치 검색 실패: {status} {detail}".rstrip())
        return body["results"][0]

    def extract_policce_station(self) -> list[dict]:
        # 경찰서 위치 좌표 추출
        stations = []
        for name in POLICE_STATIONS:
            station_name = f"서울{name}경찰서"
            result = self.geocode(station_name)
            location = result["geometry"]["location"]
            stations.append({
                "station_name": station_name,
                "address": result.get("formatted_address", ""),
                "district": self._district_of(result),
                "latitude": location["lat"],
                "longitude": location["lng"],
            })
        return stations

    @staticmethod
    def _district_of(result: dict) -> str | None:
        """검색 결과 주소 구성요소에서 '…구'로 끝나는 자치구 이름을 찾는다."""
        for component in result.get("address_components", []):
            name = component.get("long_name", "")
            if "sublocality_level_1" in component.get("types", []) and name.endswith("구"):
                return name
        return None


def main() -> int:
    """경찰서별 위도·경도를 터미널에 출력한다. 실패하면 오류를 stderr에 쓰고 1을 반환한다."""
    try:
        stations = GMapService().extract_policce_station()
    except GMapError as error:
        print(f"오류: {error}", file=sys.stderr)
        return 1

    for station in stations:
        print(f"{station['station_name']}\t위도 {station['latitude']:.6f}\t경도 {station['longitude']:.6f}")
    return 0


if __name__ == "__main__":
    from pathlib import Path

    from dotenv import load_dotenv

    # backend/.env의 GOOGLE_MAPS_API_KEY를 읽는다 (FastAPI 실행 시에는 main.py가 읽는다)
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    sys.exit(main())
