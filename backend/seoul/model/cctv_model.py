from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "cctv.xlsx"

# 엑셀 3번째 줄(0부터 2)이 헤더: 순번, 구분, 2015년 ~ 2025년
HEADER_ROW = 2
DISTRICT_COLUMN = "구분"
YEAR_COLUMN = "2025년"
TOTAL_LABEL = "계"


class CctvDataError(Exception):
    """서버 데이터 파일(cctv.xlsx) 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class CctvModel:

    def __init__(self, path: Path = DATA_PATH):
        self.path = path

    def load(self) -> pd.DataFrame:
        """구별 2025년 CCTV 개수를 district, cctv_count 컬럼으로 반환한다. 합계(계) 행은 제외한다."""
        try:
            df = pd.read_excel(self.path, header=HEADER_ROW)
        except (OSError, ValueError) as error:
            raise CctvDataError(f"{self.path.name} 파일을 읽을 수 없습니다.") from error

        missing_columns = [column for column in (DISTRICT_COLUMN, YEAR_COLUMN) if column not in df.columns]
        if missing_columns:
            raise CctvDataError(f"{self.path.name} 파일에 필요한 컬럼이 없습니다: {', '.join(missing_columns)}")

        df = df[[DISTRICT_COLUMN, YEAR_COLUMN]].dropna(subset=[DISTRICT_COLUMN])
        df[DISTRICT_COLUMN] = df[DISTRICT_COLUMN].astype(str).str.strip()
        df = df[df[DISTRICT_COLUMN] != TOTAL_LABEL]

        counts = pd.to_numeric(df[YEAR_COLUMN], errors="coerce")
        if df.empty or counts.isna().any():
            raise CctvDataError(f"{self.path.name} 파일의 {YEAR_COLUMN} CCTV 개수를 읽을 수 없습니다.")

        return pd.DataFrame({
            "district": df[DISTRICT_COLUMN],
            "cctv_count": counts.astype(int),
        }).reset_index(drop=True)
