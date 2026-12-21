from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "crime.csv"

# 1번째 줄이 한글 헤더, 2번째 줄(0부터 1)은 영문 코드 헤더(yr, signgu, ...)라 건너뛴다
CODE_HEADER_ROW = 1
YEAR_COLUMN = "기준년"
DISTRICT_COLUMN = "시군구"
CRIME_COLUMN = "발생(건)"
ARREST_COLUMN = "검거(건)"
TARGET_YEAR = "2021"


class CrimeDataError(Exception):
    """서버 데이터 파일(crime.csv) 문제. 사용자 입력 오류와 구분해 5xx로 응답한다."""


class CrimeModel:

    def __init__(self, path: Path = DATA_PATH):
        self.path = path

    def load(self) -> pd.DataFrame:
        """2021년 범죄 발생·검거 건수를 범죄 종류를 합쳐 구별로 district, crime_count, arrest_count 컬럼으로 반환한다."""
        try:
            df = pd.read_csv(self.path, skiprows=[CODE_HEADER_ROW], encoding="utf-8-sig", dtype=str)
        except (OSError, UnicodeDecodeError, pd.errors.ParserError) as error:
            raise CrimeDataError(f"{self.path.name} 파일을 읽을 수 없습니다.") from error

        required_columns = (YEAR_COLUMN, DISTRICT_COLUMN, CRIME_COLUMN, ARREST_COLUMN)
        missing_columns = [column for column in required_columns if column not in df.columns]
        if missing_columns:
            raise CrimeDataError(f"{self.path.name} 파일에 필요한 컬럼이 없습니다: {', '.join(missing_columns)}")

        df = df[df[YEAR_COLUMN].str.strip() == TARGET_YEAR]
        crime_counts = pd.to_numeric(df[CRIME_COLUMN], errors="coerce")
        arrest_counts = pd.to_numeric(df[ARREST_COLUMN], errors="coerce")
        if df.empty or crime_counts.isna().any() or arrest_counts.isna().any():
            raise CrimeDataError(f"{self.path.name} 파일의 {TARGET_YEAR}년 발생·검거 건수를 읽을 수 없습니다.")

        return (
            pd.DataFrame({
                "district": df[DISTRICT_COLUMN].str.strip(),
                "crime_count": crime_counts.astype(int),
                "arrest_count": arrest_counts.astype(int),
            })
            .groupby("district", as_index=False, sort=False)
            .sum()
        )
