import hashlib
import io
import re
import struct
import unicodedata
import zipfile

from ..constants.material_constants import MaterialConstants as M

try:
    from shared.authz.domain.entities.authz_error import AuthzValidationError
except ImportError:
    from backend.shared.authz.domain.entities.authz_error import AuthzValidationError

PDF_BLOCKED = re.compile(rb"/(" + b"|".join(name.encode() for name in M.PDF_BLOCKED_NAMES) + rb")(?![A-Za-z0-9])")
EXTERNAL_RELATIONSHIP = re.compile(rb"<Relationship\b[^>]*>", re.IGNORECASE)
HYPERLINK_TYPE = b"/relationships/hyperlink"


class MaterialFile:
    """올릴 파일 하나. 만들 때 이름·크기·형식(내용의 시그니처)을 서버에서 확인한다.

    통과는 "구조 규칙을 지켰다"는 뜻일 뿐 악성코드 검사가 아니다 (설계 13.1, 15.1).
    """

    def __init__(self, filename: str, content: bytes):
        self.display_name, self.extension = self._clean_name(filename)
        if not content:
            raise AuthzValidationError("빈 파일은 올릴 수 없습니다.")
        if len(content) > M.MAX_BYTES:
            raise AuthzValidationError("파일은 4MB까지 올릴 수 있습니다.")
        self._check_content(self.extension, content)
        self.content = content
        self.size_bytes = len(content)
        self.mime = M.MIME_BY_EXTENSION[self.extension]
        self.sha256 = hashlib.sha256(content).hexdigest()

    # ------------------------------------------------------------------ 이름
    @staticmethod
    def _clean_name(filename: str) -> tuple[str, str]:
        name = unicodedata.normalize("NFC", (filename or "").replace("\\", "/").rsplit("/", 1)[-1]).strip()
        if not name or len(name) > M.MAX_FILENAME or any(unicodedata.category(ch)[0] == "C" for ch in name):
            raise AuthzValidationError("파일 이름이 비었거나 너무 길거나 쓸 수 없는 글자가 있습니다.")
        stem, dot, extension = name.rpartition(".")
        extension = extension.lower()
        if not dot or not stem.strip(" ."):
            raise AuthzValidationError("확장자가 있는 파일만 올릴 수 있습니다.")
        if extension in M.BLOCKED_EXTENSIONS or extension not in M.MIME_BY_EXTENSION:
            raise AuthzValidationError("올릴 수 없는 파일 형식입니다. PNG·JPEG·TXT·MD·CSV·PDF·DOCX·XLSX·PPTX만 올릴 수 있습니다.")
        return name, extension

    # ------------------------------------------------------------------ 내용
    @classmethod
    def _check_content(cls, extension: str, content: bytes) -> None:
        if extension == "png":
            cls._check_png(content)
        elif extension in ("jpg", "jpeg"):
            cls._check_jpeg(content)
        elif extension in M.TEXT_EXTENSIONS:
            cls._check_text(content)
        elif extension == "pdf":
            cls._check_pdf(content)
        else:
            cls._check_ooxml(extension, content)

    @staticmethod
    def _reject(reason: str) -> None:
        raise AuthzValidationError(f"파일 내용이 형식 규칙에 맞지 않습니다: {reason}")

    @classmethod
    def _check_size(cls, width: int, height: int) -> None:
        if not (0 < width <= M.IMAGE_MAX_SIDE and 0 < height <= M.IMAGE_MAX_SIDE) or width * height > M.IMAGE_MAX_PIXELS:
            cls._reject("이미지 크기가 허용 범위를 넘습니다.")

    @classmethod
    def _check_png(cls, content: bytes) -> None:
        if content[:8] != b"\x89PNG\r\n\x1a\n" or content[12:16] != b"IHDR" or len(content) < 24:
            cls._reject("PNG 시그니처가 아닙니다.")
        width, height = struct.unpack(">II", content[16:24])
        cls._check_size(width, height)

    @classmethod
    def _check_jpeg(cls, content: bytes) -> None:
        if content[:3] != b"\xff\xd8\xff":
            cls._reject("JPEG 시그니처가 아닙니다.")
        index = 2
        while index + 9 < len(content):
            if content[index] != 0xFF:
                index += 1
                continue
            marker = content[index + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7 or marker == 0xFF:
                index += 1 if marker == 0xFF else 2
                continue
            length = struct.unpack(">H", content[index + 2:index + 4])[0]
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                height, width = struct.unpack(">HH", content[index + 5:index + 9])
                cls._check_size(width, height)
                return
            index += 2 + length
        cls._reject("JPEG 이미지 크기 정보를 찾을 수 없습니다.")

    @classmethod
    def _check_text(cls, content: bytes) -> None:
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            cls._reject("UTF-8 글자가 아닙니다.")
        if any(ord(ch) < 32 and ch not in "\t\r\n" for ch in text) or "\x7f" in text:
            cls._reject("글자 파일에 제어 문자가 있습니다.")

    @classmethod
    def _check_pdf(cls, content: bytes) -> None:
        if b"%PDF-" not in content[:1024] or b"%%EOF" not in content[-1024:]:
            cls._reject("PDF 시그니처가 아닙니다.")
        if PDF_BLOCKED.search(content):
            cls._reject("PDF 안에 스크립트·실행·삽입 파일 항목이 있습니다.")

    @classmethod
    def _check_ooxml(cls, extension: str, content: bytes) -> None:
        if content[:4] != b"PK\x03\x04":
            cls._reject("Office 문서 시그니처가 아닙니다. (암호가 걸린 문서도 올릴 수 없습니다)")
        try:
            archive = zipfile.ZipFile(io.BytesIO(content))
            entries = archive.infolist()
        except (zipfile.BadZipFile, ValueError):
            cls._reject("Office 문서 구조를 읽을 수 없습니다.")
        names = {entry.filename for entry in entries}
        if "[Content_Types].xml" not in names or M.OOXML_MAIN_PART[extension] not in names:
            cls._reject("확장자와 문서 종류가 맞지 않습니다.")
        if len(entries) > M.ZIP_MAX_ENTRIES or sum(entry.file_size for entry in entries) > M.ZIP_MAX_TOTAL:
            cls._reject("문서 안 항목이 너무 많거나 큽니다.")
        for entry in entries:
            name = entry.filename
            lowered = name.lower()
            if entry.flag_bits & 0x1:
                cls._reject("암호가 걸린 항목이 있습니다.")
            if name.startswith("/") or "\\" in name or ".." in name.split("/"):
                cls._reject("문서 안 경로가 올바르지 않습니다.")
            if lowered.endswith((".zip", ".docx", ".xlsx", ".pptx")):
                cls._reject("문서 안에 다른 압축 파일이 있습니다.")
            if any(part in lowered for part in M.OOXML_BLOCKED_PARTS):
                cls._reject("매크로·ActiveX·삽입 개체가 있는 문서는 올릴 수 없습니다.")
            if entry.compress_size and entry.file_size / entry.compress_size > M.ZIP_MAX_RATIO:
                cls._reject("압축 비율이 비정상적으로 큽니다.")
            if lowered.endswith(".rels"):
                for relationship in EXTERNAL_RELATIONSHIP.findall(archive.read(entry)):
                    if b'TargetMode="External"' in relationship and HYPERLINK_TYPE not in relationship:
                        cls._reject("외부 파일을 불러오는 연결이 있습니다. (일반 하이퍼링크는 허용)")
