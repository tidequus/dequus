import json
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
MERGE_PATH = DATA_DIR / "derived_data" / "_merge.csv"
GEO_PATH = DATA_DIR / "geo_data" / "seoul.json"

# _merge.csv 헤더(일부 한글)를 API 영문 필드로 매핑한다.
MERGE_COLUMNS = {
    "district": "district",
    "범죄": "crime",
    "검거": "arrest",
    "cctv_count": "cctv",
    "population": "population",
    # seoul_crime_map.html의 경찰서 점도 이 구별 좌표로 찍혀 있다
    "latitude": "latitude",
    "longitude": "longitude",
}

# seoul_crime_map.html(Folium)의 지표 레이어와 같은 순서·이름
METRICS = (
    ("crime", "범죄 건수 (2021)"),
    ("crime_per_10k", "인구 1만 명당 범죄 (2021 범죄 ÷ 2025 인구)"),
    ("arrest", "검거 건수 (2021)"),
    ("cctv", "CCTV 수 (2025)"),
    ("population", "인구 (2025)"),
)
LEVEL_COUNT = 5


class CrimeMapDataError(Exception):
    """서버 데이터 파일 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class CrimeMapService:

    def __init__(self):
        pass

    def build_crime_map(self) -> dict:
        """구 경계, 구별 지표와 지표별 5분위 단계, 경찰서 좌표를 지도 응답으로 조합한다."""
        stats = self._read_stats()
        rings, names_eng = self._read_geo()

        unmatched = set(stats["district"]) ^ set(rings)
        if unmatched:
            raise CrimeMapDataError(f"지표와 구 경계의 자치구가 일치하지 않습니다: {', '.join(sorted(unmatched))}")

        stats["crime_per_10k"] = (stats["crime"] / stats["population"] * 10000).round(1)
        for key, _ in METRICS:
            # 값 순위를 5등분한다 (25개 구 → 단계마다 5개 구)
            ranks = stats[key].rank(method="first").astype(int) - 1
            stats[f"level_{key}"] = ranks * LEVEL_COUNT // len(stats)

        districts = [
            {
                "name": row.district,
                "name_eng": names_eng[row.district],
                "crime": int(row.crime),
                "crime_per_10k": float(row.crime_per_10k),
                "arrest": int(row.arrest),
                "cctv": int(row.cctv),
                "population": int(row.population),
                "levels": {key: int(getattr(row, f"level_{key}")) for key, _ in METRICS},
                "rings": rings[row.district],
            }
            for row in stats.itertuples(index=False)
        ]
        return {
            "metrics": [{"key": key, "label": label} for key, label in METRICS],
            "districts": districts,
            "police_stations": stats[["district", "latitude", "longitude"]].to_dict(orient="records"),
        }

    def _read_csv(self, path: Path, columns) -> pd.DataFrame:
        try:
            df = pd.read_csv(path, encoding="utf-8-sig")
        except (OSError, UnicodeDecodeError, pd.errors.ParserError) as error:
            raise CrimeMapDataError(f"{path.name} 파일을 읽을 수 없습니다.") from error
        missing_columns = [column for column in columns if column not in df.columns]
        if missing_columns:
            raise CrimeMapDataError(f"{path.name} 파일에 필요한 컬럼이 없습니다: {', '.join(missing_columns)}")
        return df

    def _read_stats(self) -> pd.DataFrame:
        df = self._read_csv(MERGE_PATH, MERGE_COLUMNS)[list(MERGE_COLUMNS)].rename(columns=MERGE_COLUMNS)
        df["district"] = df["district"].astype(str).str.strip()
        for column in ("crime", "arrest", "cctv", "population", "latitude", "longitude"):
            df[column] = pd.to_numeric(df[column], errors="coerce")
        if df.empty or df.isna().any().any() or (df["population"] <= 0).any() or df["district"].duplicated().any():
            raise CrimeMapDataError(f"{MERGE_PATH.name} 파일의 구별 지표 값이 올바르지 않습니다.")
        return df

    def _read_geo(self) -> tuple[dict[str, list], dict[str, str]]:
        try:
            features = json.loads(GEO_PATH.read_text(encoding="utf-8"))["features"]
        except (OSError, UnicodeDecodeError, ValueError, KeyError) as error:
            raise CrimeMapDataError(f"{GEO_PATH.name} 파일을 읽을 수 없습니다.") from error

        rings: dict[str, list] = {}
        names_eng: dict[str, str] = {}
        for feature in features:
            properties = feature.get("properties", {})
            geometry = feature.get("geometry", {})
            name = properties.get("name")
            if not name or geometry.get("type") != "Polygon":
                raise CrimeMapDataError(f"{GEO_PATH.name} 파일의 구 경계 형식이 올바르지 않습니다.")
            rings[name] = geometry["coordinates"]
            names_eng[name] = properties.get("name_eng", "")
        return rings, names_eng
