from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "population.csv"

# 1번째 줄이 한글 헤더, 2번째 줄(0부터 1)은 영문 코드 헤더(stats_yr, sigungu_nm, ...)라 건너뛴다
CODE_HEADER_ROW = 1
YEAR_COLUMN = "통계연도"
DISTRICT_COLUMN = "구명"
POPULATION_COLUMN = "인구수"
TOTAL_LABEL = "계"
TARGET_YEAR = "2025"


class PopulationDataError(Exception):
    """서버 데이터 파일(population.csv) 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class PopulationModel:

    def __init__(self, path: Path = DATA_PATH):
        self.path = path

    def load(self) -> pd.DataFrame:
        """2025년 구별 인구수(남녀 합계)를 district, population 컬럼으로 반환한다. 서울시 합계(계) 행은 제외한다."""
        try:
            df = pd.read_csv(self.path, skiprows=[CODE_HEADER_ROW], encoding="utf-8-sig", dtype=str)
        except (OSError, UnicodeDecodeError, pd.errors.ParserError) as error:
            raise PopulationDataError(f"{self.path.name} 파일을 읽을 수 없습니다.") from error

        required_columns = (YEAR_COLUMN, DISTRICT_COLUMN, POPULATION_COLUMN)
        missing_columns = [column for column in required_columns if column not in df.columns]
        if missing_columns:
            raise PopulationDataError(f"{self.path.name} 파일에 필요한 컬럼이 없습니다: {', '.join(missing_columns)}")

        df = df[df[YEAR_COLUMN].str.strip() == TARGET_YEAR]
        districts = df[DISTRICT_COLUMN].str.strip()
        df = df[districts != TOTAL_LABEL]

        populations = pd.to_numeric(df[POPULATION_COLUMN], errors="coerce")
        if df.empty or populations.isna().any():
            raise PopulationDataError(f"{self.path.name} 파일의 {TARGET_YEAR}년 인구수를 읽을 수 없습니다.")

        return pd.DataFrame({
            "district": df[DISTRICT_COLUMN].str.strip(),
            "population": populations.astype(int),
        }).reset_index(drop=True)
