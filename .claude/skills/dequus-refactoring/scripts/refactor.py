"""Move an MVC-style feature folder under backend/ into the hexagonal + clean + DDD layout.

Run the dequus-clean scaffold first. Without --apply this only prints the plan.
Files are moved, never overwritten. Imports and file paths are listed for review, not rewritten.
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

# Old folder name -> new folder (relative to the feature). Based on backend/spokes/workspace/seoul.
MOVES: dict[str, str] = {
    "controller": "adapter/inbound/api/v1/controller",
    "router": "adapter/inbound/api/v1/router",
    "schema": "adapter/inbound/api/v1/schema",
    "repository": "adapter/outbound/repositories",
    "repositories": "adapter/outbound/repositories",
    "model": "domain/model",
    "builder": "domain/builder",
    "handler": "domain/handler",
    "strategy": "domain/strategies",
    "strategies": "domain/strategies",
    "service": "use_cases/service",
}
KEPT = {"data", "__pycache__"}  # data stays at the feature root, as in titanic and seoul.
LAYOUT_ROOTS = {"adapter", "domain", "use_cases"}  # created by dequus-clean
TESTS_DIR = "tests"  # created here only when test_*.py files are moved into it
NAME_PATTERN = re.compile(r"^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$")
REVIEW_PATTERN = re.compile(r"^\s*from \.|Path\(__file__\)|parents\[")


def is_link(path: Path) -> bool:
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or bool(is_junction and is_junction())


def project_root() -> Path:
    for candidate in Path(__file__).resolve().parents:
        if (candidate / ".git").exists():
            return candidate
    raise ValueError("Project root (.git) not found; pass --root.")


def resolve_target(root: Path, target: str) -> Path:
    backend = (root / "backend").resolve(strict=True)
    candidate = root / target
    if not candidate.is_dir() or is_link(candidate):
        raise ValueError(f"Target must be an existing real folder: {target}")
    resolved = candidate.resolve(strict=True)
    if resolved == backend or not resolved.is_relative_to(backend):
        raise ValueError(f"Target must be a folder under backend/: {target}")
    if not NAME_PATTERN.match(resolved.name):
        raise ValueError(f"Folder name must be English snake_case: {resolved.name}")
    missing = [name for name in sorted(LAYOUT_ROOTS) if not (resolved / name).is_dir()]
    if missing:
        raise ValueError(f"Run the dequus-clean scaffold first (missing: {', '.join(missing)})")
    return resolved


def build_plan(target: Path) -> tuple[list[tuple[Path, Path]], list[Path], list[Path]]:
    """Return (moves, folders to create, unmapped items left in place)."""
    moves: list[tuple[Path, Path]] = []
    folders: list[Path] = []
    unmapped: list[Path] = []
    for item in sorted(target.iterdir()):
        if item.name in KEPT or item.name in LAYOUT_ROOTS or item.name in (TESTS_DIR, "__init__.py"):
            continue
        if item.is_file() and item.suffix == ".py" and item.name.startswith("test_"):
            moves.append((item, target / TESTS_DIR / item.name))
        elif item.is_dir() and item.name in MOVES:
            destination = target / MOVES[item.name]
            folders.append(destination)
            for source in sorted(item.rglob("*")):
                if "__pycache__" in source.parts or source.is_dir() or source.name == "__init__.py":
                    continue
                moves.append((source, destination / source.relative_to(item)))
        else:
            unmapped.append(item)
    return moves, folders, unmapped


def validate(moves: list[tuple[Path, Path]]) -> None:
    seen: set[Path] = set()
    for source, destination in moves:
        if is_link(source):
            raise ValueError(f"Refusing to move a link: {source}")
        if destination.exists() or destination in seen:
            raise ValueError(f"Destination already exists (nothing moved): {destination}")
        seen.add(destination)


def ensure_packages(target: Path, destination_dirs: set[Path]) -> list[Path]:
    """Every folder from the feature down to each destination gets an empty __init__.py."""
    created: list[Path] = []
    for directory in sorted(destination_dirs):
        current = directory
        while current != target.parent:
            current.mkdir(parents=True, exist_ok=True)
            init = current / "__init__.py"
            if not init.exists():
                with init.open("x", encoding="utf-8", newline="\n"):
                    pass
                created.append(init)
            current = current.parent
    return created


def remove_emptied(target: Path) -> list[Path]:
    """Remove old folders that only hold __init__.py files and caches after the move."""
    removed: list[Path] = []
    for name in MOVES:
        folder = target / name
        if not folder.is_dir() or name in LAYOUT_ROOTS:
            continue
        leftovers = [
            path for path in folder.rglob("*")
            if path.is_file() and path.name != "__init__.py" and "__pycache__" not in path.parts
        ]
        if not leftovers:
            shutil.rmtree(folder)
            removed.append(folder)
    return removed


def review_lines(root: Path, target: Path, moved: list[Path]) -> list[str]:
    """Lines that may need a fix: relative imports and file paths in moved files, and old absolute imports anywhere."""
    lines: list[str] = []
    for path in moved:
        if path.suffix != ".py":
            continue
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if REVIEW_PATTERN.search(line):
                lines.append(f"{path.relative_to(root).as_posix()}:{number}: {line.strip()}")
    old = "|".join(re.escape(name) for name in MOVES)
    absolute = re.compile(rf"\b{re.escape(target.name)}\.({old})\b")
    for path in sorted((root / "backend").rglob("*.py")):
        if "__pycache__" in path.parts:
            continue
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            if absolute.search(line) and ("import" in line):
                lines.append(f"{path.relative_to(root).as_posix()}:{number}: {line.strip()}")
    return sorted(set(lines))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, help="Existing folder under backend/, e.g. backend/seoul")
    parser.add_argument("--apply", action="store_true", help="Move files (without it, print the plan only)")
    parser.add_argument("--root", type=Path, help="Explicit project root (optional, for testing)")
    args = parser.parse_args()
    try:
        root = (args.root if args.root is not None else project_root()).resolve(strict=True)
        target = resolve_target(root, args.target.strip().strip("/\\"))
        moves, folders, unmapped = build_plan(target)
        validate(moves)
        def rel(path: Path) -> str:
            return path.relative_to(root).as_posix()

        print(f"Target: {rel(target)} ({'APPLY' if args.apply else 'PLAN ONLY'})")
        for source, destination in moves:
            print(f"MOVE     {rel(source)} -> {rel(destination)}")
        for item in unmapped:
            print(f"UNMAPPED {rel(item)} (left in place)")
        if not args.apply:
            print(f"Plan: {len(moves)} moves, {len(unmapped)} unmapped. Re-run with --apply to move.")
            return 0
        created = ensure_packages(target, set(folders) | {d.parent for _, d in moves})
        for source, destination in moves:
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(source), str(destination))
        removed = remove_emptied(target)
        for init in created:
            print(f"CREATED  {rel(init)}")
        for folder in removed:
            print(f"REMOVED  {rel(folder)} (emptied old folder)")
        for line in review_lines(root, target, [d for _, d in moves]):
            print(f"REVIEW   {line}")
        print(f"Done: {len(moves)} moved, {len(created)} __init__.py created, {len(removed)} old folders removed.")
        return 0
    except (ValueError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
