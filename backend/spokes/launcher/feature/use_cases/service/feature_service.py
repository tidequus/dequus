import os
import re
import tempfile
import unicodedata
from io import BytesIO
from pathlib import Path

import pandas as pd

ALLOWED_EXTENSIONS = (".csv", ".xlsx", ".xls")
# 서버가 받는 파일 크기 상한. 백엔드를 올리는 Vercel 함수의 요청 본문 한도(4.5MB)보다 작게 둔다.
# 지금 쓰는 데이터 파일(타이타닉·서울 CSV)은 모두 1MB 미만이다.
MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MAX_FILE_NAME_LENGTH = 120
# 파일 이름에 남기는 글자: 한글·영문·숫자·밑줄·하이픈·점·괄호·띄어쓰기. 나머지는 밑줄로 바꾼다.
FILE_NAME_UNSAFE = re.compile(r"[^0-9A-Za-z가-힣_\-. ()]")
WINDOWS_RESERVED_NAMES = {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(1, 10)), *(f"lpt{i}" for i in range(1, 10))}
# 확장자와 실제 내용이 맞는지 앞부분 바이트로 확인한다 (xlsx는 zip, xls는 OLE 문서, CSV는 NUL 없는 글자).
XLSX_SIGNATURE = b"PK\x03\x04"
XLS_SIGNATURE = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
CSV_SNIFF_BYTES = 4096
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


def normalize_file_name(file_name: str) -> str:
    """경로를 떼고 파일 이름만 남긴 뒤 안전한 글자로 바꾼다. 쓸 수 없는 이름이면 ValueError."""
    name = unicodedata.normalize("NFKC", file_name or "").replace("\\", "/")
    name = Path(name).name.strip()
    name = FILE_NAME_UNSAFE.sub("_", name)
    name = re.sub(r"\s+", " ", name).strip(" .")
    stem, _, extension = name.rpartition(".")
    if not stem or not extension:
        raise ValueError("CSV 또는 엑셀(.xlsx, .xls) 파일만 업로드할 수 있습니다.")
    if f".{extension.lower()}" not in ALLOWED_EXTENSIONS:
        raise ValueError("CSV 또는 엑셀(.xlsx, .xls) 파일만 업로드할 수 있습니다.")
    if stem.split(".")[0].strip().lower() in WINDOWS_RESERVED_NAMES:
        raise ValueError("쓸 수 없는 파일 이름입니다. 이름을 바꿔 주세요.")
    if len(name) > MAX_FILE_NAME_LENGTH:
        raise ValueError(f"파일 이름은 {MAX_FILE_NAME_LENGTH}자 이하로 해 주세요.")
    return name


def check_content_signature(file_name: str, content: bytes) -> None:
    """확장자와 파일 내용의 형식이 맞지 않으면 ValueError (이름만 바꾼 파일을 막는다)."""
    lower = file_name.lower()
    if lower.endswith(".xlsx") and not content.startswith(XLSX_SIGNATURE):
        raise ValueError("파일 내용이 엑셀(.xlsx) 형식이 아닙니다.")
    if lower.endswith(".xls") and not content.startswith(XLS_SIGNATURE):
        raise ValueError("파일 내용이 엑셀(.xls) 형식이 아닙니다.")
    if lower.endswith(".csv") and b"\x00" in content[:CSV_SNIFF_BYTES]:
        raise ValueError("파일 내용이 CSV(글자) 형식이 아닙니다.")


class FeatureService:
    def __init__(self, data_dir: Path | None = None):
        self.data_dir = data_dir or Path(__file__).resolve().parents[2] / "data"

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
        # 경로 구분자를 제거해 data 폴더 밖으로 저장되지 않도록 파일명만 남기고 안전한 글자로 바꾼다.
        safe_name = normalize_file_name(file_name)
        if not content:
            raise ValueError("빈 파일은 업로드할 수 없습니다.")
        if len(content) > MAX_UPLOAD_BYTES:
            raise ValueError(f"파일은 {MAX_UPLOAD_BYTES // (1024 * 1024)}MB 이하만 업로드할 수 있습니다.")
        check_content_signature(safe_name, content)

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

        data_dir = self.data_dir.resolve()
        target = (data_dir / preview["file_name"]).resolve()
        if target.parent != data_dir:
            raise ValueError("쓸 수 없는 파일 이름입니다. 이름을 바꿔 주세요.")
        data_dir.mkdir(parents=True, exist_ok=True)
        # 임시 파일에 다 쓴 뒤 한 번에 바꿔 끼운다. 중간에 실패하면 임시 파일을 지우고 기존 파일은 그대로 둔다.
        handle, temp_name = tempfile.mkstemp(prefix=".upload-", suffix=".part", dir=data_dir)
        try:
            with os.fdopen(handle, "wb") as file:
                file.write(content)
            os.replace(temp_name, target)
        except BaseException:
            Path(temp_name).unlink(missing_ok=True)
            raise
        return preview
