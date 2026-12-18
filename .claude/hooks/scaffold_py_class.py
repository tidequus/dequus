"""PostToolUse(Write) 훅: .claude/rules/naming_convention.md 규칙 적용.

Claude가 backend/ 아래에 빈 .py 파일을 만들면 스네이크 표기 파일명을 파스칼 표기
클래스명으로 바꿔 기본 클래스(__init__ = pass)를 채운다.
제외: __init__.py, test_*.py, *_controller.py, 내용이 이미 있는 파일.
에디터에서 만든 파일은 watch_py_class.py가 같은 scaffold()로 처리한다.
"""

import json
import os
import sys
from pathlib import Path


def scaffold(path: Path, project_dir: Path) -> str | None:
    """규칙에 맞으면 클래스를 채우고 클래스명을 반환한다. 대상이 아니면 None."""
    path = path.resolve()
    backend_dir = (project_dir / "backend").resolve()
    if path.suffix != ".py" or backend_dir not in path.parents:
        return None

    stem = path.stem
    if stem == "__init__" or stem.startswith("test_") or stem.endswith(("_controller", "-controller")):
        return None
    if not path.is_file() or path.read_text(encoding="utf-8").strip():
        return None

    class_name = "".join(part.capitalize() for part in stem.split("_") if part)
    if not class_name.isidentifier():
        return None

    path.write_text(f"class {class_name}:\n    def __init__(self):\n        pass\n", encoding="utf-8")
    return class_name


def main() -> None:
    payload = json.load(sys.stdin)
    file_path = payload.get("tool_input", {}).get("file_path")
    project_dir = os.environ.get("CLAUDE_PROJECT_DIR") or payload.get("cwd")
    if not file_path or not project_dir:
        return

    class_name = scaffold(Path(file_path), Path(project_dir))
    if class_name:
        message = f"naming_convention: {Path(file_path).name} -> class {class_name}"
        print(json.dumps({"systemMessage": message}, ensure_ascii=False))


if __name__ == "__main__":
    main()
