"""에디터에서 만든 파일에 naming_convention 규칙을 적용하는 감시 스크립트.

backend/ 아래를 주기적으로 살펴, 시작 이후 새로 생긴 빈 .py 파일에 scaffold()를 적용한다.
표준 라이브러리만 사용한다. VS Code는 .vscode/tasks.json이 폴더를 열 때 자동 실행한다.
직접 실행: python .claude/hooks/watch_py_class.py
"""

import os
import time
from pathlib import Path

from scaffold_py_class import scaffold

PROJECT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_DIR / "backend"
POLL_SECONDS = 0.5
SKIP_DIRS = {"__pycache__", "node_modules", "venv", "site-packages"}


def list_py_files() -> set[Path]:
    found: set[Path] = set()
    for root, dirs, files in os.walk(BACKEND_DIR):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".")]
        found.update(Path(root) / name for name in files if name.endswith(".py"))
    return found


def main() -> None:
    known = list_py_files()
    print(f"[naming_convention] watching {BACKEND_DIR} ({len(known)} .py files)", flush=True)
    while True:
        time.sleep(POLL_SECONDS)
        current = list_py_files()
        for path in sorted(current - known):
            try:
                class_name = scaffold(path, PROJECT_DIR)
            except OSError as error:
                print(f"[naming_convention] {path.name}: {error}", flush=True)
                continue
            if class_name:
                print(f"[naming_convention] {path.relative_to(PROJECT_DIR)} -> class {class_name}", flush=True)
        known = current


if __name__ == "__main__":
    main()
