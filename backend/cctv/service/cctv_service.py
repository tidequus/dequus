import csv
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

DATA_FILE = "cctv_in_seoul.csv"

# CSV 한글 헤더 → 응답에 쓰는 영어 snake_case 키
COLUMN_MAP = {
    "기관명": "district",
    "소계": "total_count",
    "2013년도 이전": "before_2013",
    "2014년": "year_2014",
    "2015년": "year_2015",
    "2016년": "year_2016",
}


class CctvDataError(Exception):
    """서버 데이터 파일(CSV) 문제. 사용자 입력 오류(ValueError)와 구분해 5xx로 응답한다."""


class CctvService:

    def _load_csv(self, filename: str) -> tuple[list[str], list[dict[str, str]]]:
        csv_path = Path(__file__).resolve().parent.parent / "data" / filename
        try:
            with csv_path.open("r", encoding="utf-8-sig", newline="") as file:
                reader = csv.DictReader(file)
                rows = list(reader)
                columns = list(reader.fieldnames or [])
        except (OSError, UnicodeDecodeError, csv.Error) as error:
            logger.exception("Failed to read %s", csv_path)
            raise CctvDataError(f"{filename} 파일을 읽을 수 없습니다.") from error

        if not columns:
            raise CctvDataError(f"{filename} 파일에 헤더가 없습니다.")
        for line_number, row in enumerate(rows, start=2):
            if None in row.values():
                raise CctvDataError(f"{filename} 파일 {line_number}번째 줄의 값 개수가 헤더와 다릅니다.")

        unmapped_columns = [column for column in columns if column not in COLUMN_MAP]
        if unmapped_columns:
            raise CctvDataError(f"{filename} 파일에 알 수 없는 헤더가 있습니다: {', '.join(unmapped_columns)}")
        columns = [COLUMN_MAP[column] for column in columns]
        rows = [{COLUMN_MAP[column]: value for column, value in row.items()} for row in rows]
        return columns, rows

    def get_summary(self) -> dict:
        """데이터 크기와 컬럼 목록을 반환한다."""
        columns, rows = self._load_csv(DATA_FILE)
        summary = {
            "row_count": len(rows),
            "column_count": len(columns),
            "columns": columns,
        }
        logger.info("Cctv summary: %d rows, %d columns", len(rows), len(columns))
        return summary

    def get_rows(self, requested_columns: list[str], limit: int) -> dict:
        """선택한 컬럼만 앞에서부터 limit행 반환한다. 잘못된 입력은 ValueError로 알린다."""
        columns, rows = self._load_csv(DATA_FILE)

        unknown_columns = [column for column in requested_columns if column not in columns]
        if unknown_columns:
            raise ValueError(f"알 수 없는 컬럼입니다: {', '.join(unknown_columns)}")
        if len(set(requested_columns)) != len(requested_columns):
            raise ValueError("중복된 컬럼이 있습니다.")

        return {
            "row_count": len(rows),
            "columns": requested_columns,
            "rows": [
                {column: row[column] for column in requested_columns}
                for row in rows[:limit]
            ],
        }
