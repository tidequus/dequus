import csv
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

DATA_FILE = "admin.csv"


class AdminDataError(Exception):
    """서버 데이터 파일(CSV) 문제. 사용자 입력 오류(ValueError)와 구분해 5xx로 응답한다."""


class AdminService:

    def _load_csv(self, filename: str) -> tuple[list[str], list[dict[str, str]]]:
        csv_path = Path(__file__).resolve().parent.parent / "data" / filename
        try:
            with csv_path.open("r", encoding="utf-8-sig", newline="") as file:
                reader = csv.DictReader(file)
                rows = list(reader)
                columns = list(reader.fieldnames or [])
        except (OSError, UnicodeDecodeError, csv.Error) as error:
            logger.exception("Failed to read %s", csv_path)
            raise AdminDataError(f"{filename} 파일을 읽을 수 없습니다.") from error

        if not columns:
            raise AdminDataError(f"{filename} 파일에 헤더가 없습니다.")
        for line_number, row in enumerate(rows, start=2):
            if None in row.values():
                raise AdminDataError(f"{filename} 파일 {line_number}번째 줄의 값 개수가 헤더와 다릅니다.")
        return columns, rows

    def get_summary(self) -> dict:
        """데이터 크기와 컬럼 목록을 반환한다."""
        columns, rows = self._load_csv(DATA_FILE)
        summary = {
            "row_count": len(rows),
            "column_count": len(columns),
            "columns": columns,
        }
        logger.info("Admin summary: %d rows, %d columns", len(rows), len(columns))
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
