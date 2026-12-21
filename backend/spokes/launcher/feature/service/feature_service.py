from io import BytesIO
from pathlib import Path

import pandas as pd

ALLOWED_EXTENSIONS = (".csv", ".xlsx", ".xls")
# CSV는 UTF-8(BOM 허용)을 먼저 시도하고, 공공데이터에 흔한 cp949로 다시 읽는다.
CSV_ENCODINGS = ("utf-8-sig", "cp949")
PREVIEW_ROW_COUNT = 20


def _format_cell(value) -> str | None:
    """빈 칸은 None, 정수로 표현되는 실수(26321.0)는 정수 문자열로 바꾼다."""
    if pd.isna(value):
        return None
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


class FeatureService:
    def __init__(self):
        self.data_dir = Path(__file__).resolve().parent.parent / "data"

    def _read_table(self, file_name: str, content: bytes) -> pd.DataFrame:
        """CSV는 전체, 엑셀은 첫 번째 시트를 읽는다. 읽지 못하면 ValueError로 알린다."""
        if file_name.lower().endswith(".csv"):
            for encoding in CSV_ENCODINGS:
                try:
                    return pd.read_csv(BytesIO(content), encoding=encoding)
                except UnicodeDecodeError:
                    continue
                except Exception as error:
                    raise ValueError(f"{file_name} 파일을 CSV로 읽을 수 없습니다.") from error
            raise ValueError(f"{file_name} 파일의 인코딩을 알 수 없습니다. UTF-8 또는 CP949로 저장해 주세요.")

        try:
            return pd.read_excel(BytesIO(content), sheet_name=0)
        except Exception as error:
            raise ValueError(f"{file_name} 파일을 엑셀로 읽을 수 없습니다.") from error

    def preview_file(self, file_name: str, content: bytes) -> dict:
        """파일을 저장하지 않고 크기와 앞 20행을 반환한다. 잘못된 파일은 ValueError로 알린다."""
        # 경로 구분자를 제거해 data 폴더 밖으로 저장되지 않도록 파일명만 남긴다.
        safe_name = Path(file_name.replace("\\", "/")).name
        if not safe_name.lower().endswith(ALLOWED_EXTENSIONS):
            raise ValueError("CSV 또는 엑셀(.xlsx, .xls) 파일만 업로드할 수 있습니다.")
        if not content:
            raise ValueError("빈 파일은 업로드할 수 없습니다.")

        table = self._read_table(safe_name, content)
        return {
            "file_name": safe_name,
            "size_bytes": len(content),
            "row_count": len(table),
            "column_count": len(table.columns),
            "columns": [str(column) for column in table.columns],
            "preview_rows": [
                [_format_cell(value) for value in row]
                for row in table.head(PREVIEW_ROW_COUNT).itertuples(index=False)
            ],
        }

    def save_file(self, file_name: str, content: bytes) -> dict:
        # 읽을 수 없는 파일은 저장하지 않는다.
        preview = self.preview_file(file_name, content)

        self.data_dir.mkdir(parents=True, exist_ok=True)
        (self.data_dir / preview["file_name"]).write_bytes(content)
        return preview
