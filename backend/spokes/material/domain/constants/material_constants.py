class MaterialConstants:
    """3층 업무 자료(파일 + 업무 맥락) 정책 값.

    근거: design/hq/3f-headquarters-redesign-plan.md 13~15장 (Owner 결정 D3·D4·D9·D10, P3~P6).
    숫자 기준(크기·항목 수·비율)과 PDF 검사 단어는 15.2절의 제안값이며 Owner 결정 P-3 전까지 잠정 적용한다.
    """

    TEAM_FLOOR = 3
    BUCKET = "hq-materials"  # 비공개 버킷. 백엔드만 서비스 키로 읽고 쓴다 (설계 13장)
    MAX_BYTES = 4 * 1024 * 1024  # Vercel 요청 본문 4.5MB 안
    MAX_FILENAME = 120

    # 공개 범위: private(오너만) → team(3층 구성원 모두) / members(지정한 구성원만) → withdrawn(회수)
    VISIBILITIES: tuple[str, ...] = ("private", "team", "members", "withdrawn")
    MAX_RECIPIENTS = 4  # 3층 구성원은 오너 외 최대 4명 (P1)
    MALWARE_SCAN = "not_scanned"  # 승인된 검사 엔진이 생기기 전까지 이 값 하나만 쓴다 (13.1)

    TITLE_MAX = 80
    DESCRIPTION_MAX = 500
    WORK_AREA_MAX = 40
    GUIDANCE_MAX = 2000

    # 확장자 → 보낼 Content-Type (서버가 내용으로 형식을 확인한 뒤에만 쓴다)
    MIME_BY_EXTENSION: dict[str, str] = {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "txt": "text/plain; charset=utf-8",
        "md": "text/markdown; charset=utf-8",
        "csv": "text/csv; charset=utf-8",
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    }
    TEXT_EXTENSIONS: tuple[str, ...] = ("txt", "md", "csv")
    OOXML_MAIN_PART: dict[str, str] = {"docx": "word/document.xml", "xlsx": "xl/workbook.xml", "pptx": "ppt/presentation.xml"}

    # 항상 막는 형식 (D9). 목록 밖의 확장자도 모두 거부한다
    BLOCKED_EXTENSIONS: frozenset[str] = frozenset((
        "exe dll so dylib msi com scr bat cmd ps1 psm1 vbs vbe js mjs jse wsf hta sh bash zsh py rb pl php jar apk "
        "html htm xhtml svg xml zip rar 7z tar gz bz2 xz iso img docm xlsm pptm dotm xltm potm doc xls ppt lnk url rtf chm"
    ).split())

    # OOXML(ZIP) 구조 기준 (15.2 제안값)
    ZIP_MAX_ENTRIES = 1000
    ZIP_MAX_TOTAL = 50 * 1024 * 1024
    ZIP_MAX_RATIO = 100
    # 매크로·ActiveX·삽입 개체. printerSettings*.bin 같은 일반 설정 파일은 막지 않는다
    OOXML_BLOCKED_PARTS: tuple[str, ...] = ("vbaproject.bin", "activex/", "embeddings/", "oleobject")
    # PDF 원문에서 찾으면 거부하는 이름. /OpenAction·/AA는 보통 PDF에도 흔해 넣지 않았다 (조사 I-4)
    PDF_BLOCKED_NAMES: tuple[str, ...] = ("JavaScript", "JS", "Launch", "EmbeddedFile", "RichMedia", "XFA")
    IMAGE_MAX_SIDE = 8192
    IMAGE_MAX_PIXELS = 40_000_000
