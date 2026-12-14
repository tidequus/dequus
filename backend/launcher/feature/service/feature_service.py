from pathlib import Path

ALLOWED_EXTENSIONS = (".csv", ".xlsx", ".xls")


class FeatureService:
    def __init__(self):
        self.data_dir = Path(__file__).resolve().parent.parent / "data"

    def save_file(self, file_name: str, content: bytes) -> dict:
        # 경로 구분자를 제거해 data 폴더 밖으로 저장되지 않도록 파일명만 남긴다.
        safe_name = Path(file_name.replace("\\", "/")).name
        if not safe_name.lower().endswith(ALLOWED_EXTENSIONS):
            raise ValueError("CSV 또는 엑셀(.xlsx, .xls) 파일만 업로드할 수 있습니다.")
        if not content:
            raise ValueError("빈 파일은 업로드할 수 없습니다.")

        self.data_dir.mkdir(parents=True, exist_ok=True)
        (self.data_dir / safe_name).write_bytes(content)
        return {"file_name": safe_name, "size_bytes": len(content)}
