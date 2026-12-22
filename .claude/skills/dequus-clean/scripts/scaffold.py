"""Scaffold a hexagonal + clean + DDD feature package into an existing folder under backend/.

Creates missing folders, an empty __init__.py in every folder, and one default class per file.
Existing files are never modified.
"""

from __future__ import annotations

import argparse
import ast
import re
import sys
from pathlib import Path

# Folder -> file name templates ("{name}" is the feature folder name). Based on backend/spokes/workspace/titanic.
LAYOUT: dict[str, tuple[str, ...]] = {
    "adapter/inbound/agent": ("{name}_agent_controller.py", "{name}_agent_keywords.py", "{name}_agent_presenter.py"),
    "adapter/inbound/api/v1/presenter": ("{name}_presenter.py",),
    "adapter/inbound/api/v1/router": ("{name}_router.py",),
    "adapter/inbound/api/v1/schema": ("{name}_schema.py",),
    "adapter/inbound/api/v1/view_model": ("{name}_view_model.py",),
    "adapter/inbound/grpc": (),
    "adapter/inbound/websocket": (),
    "adapter/outbound/mapper": ("{name}_mapper.py",),
    "adapter/outbound/orm": ("{name}_orm.py",),
    "adapter/outbound/repositories": ("supabase_{name}_repository.py",),
    "domain/constants": (),
    "domain/entities": ("{name}_entity.py",),
    "domain/strategies": (),
    "domain/vos": (),
    "use_cases/dtos": ("{name}_dto.py", "{name}_input_dto.py", "{name}_output_dto.py"),
    "use_cases/interactor": ("{name}_interactor.py",),
    "use_cases/ports": ("{name}_input_port.py", "{name}_output_port.py", "{name}_repository_port.py"),
    "use_cases/ports/input": ("{name}_use_case.py",),
    "use_cases/ports/output": (),
}
TESTS_DIR = "tests"  # created only with --tests, when the feature has something to test

NAME_PATTERN = re.compile(r"^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$")
DATA_DIRS = {"data", "derived_data", "geo_data"}


def is_link(path: Path) -> bool:
    """Symlinks and Windows junctions are refused so writes never escape the project."""
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or bool(is_junction and is_junction())


def project_root() -> Path:
    """Walk up from this script to the folder that contains .git."""
    for candidate in Path(__file__).resolve().parents:
        if (candidate / ".git").exists():
            return candidate
    raise ValueError("Project root (.git) not found; pass --root.")


def class_name(file_name: str) -> str:
    """abc_dto.py -> AbcDto (abbreviations keep only the first letter upper: cctv -> Cctv)."""
    return "".join(part.capitalize() for part in Path(file_name).stem.split("_"))


def class_source(file_name: str) -> str:
    return f"class {class_name(file_name)}:\n    def __init__(self):\n        pass\n"


def resolve_target(root: Path, target: str) -> Path:
    """The target must be an existing folder inside <root>/backend (the user creates it first)."""
    backend = (root / "backend").resolve(strict=True)
    candidate = root / target
    if not candidate.is_dir():
        raise ValueError(f"Target folder not found (create it first): {target}")
    if is_link(candidate):
        raise ValueError(f"Target must be a real folder, not a link: {target}")
    resolved = candidate.resolve(strict=True)
    if resolved == backend or not resolved.is_relative_to(backend):
        raise ValueError(f"Target must be a folder under backend/: {target}")
    if DATA_DIRS.intersection(resolved.relative_to(backend).parts):
        raise ValueError(f"Target must not be inside a data folder: {target}")
    if not NAME_PATTERN.match(resolved.name):
        raise ValueError(f"Folder name must be English snake_case (e.g. abc, crime_rate): {resolved.name}")
    return resolved


def scaffold(backend: Path, target: Path, with_tests: bool = False) -> tuple[list[Path], list[Path]]:
    name = target.name
    layout = {**LAYOUT, TESTS_DIR: ()} if with_tests else LAYOUT

    # Every folder from backend/ (exclusive) down to each leaf becomes a package, parents first.
    directories: list[Path] = []
    for parent in reversed(target.relative_to(backend).parents):
        if parent != Path("."):
            directories.append(backend / parent)
    directories.append(target)
    for relative in layout:
        current = target
        for part in Path(relative).parts:
            current = current / part
            if current not in directories:
                directories.append(current)

    plan: dict[Path, str] = {directory / "__init__.py": "" for directory in directories}
    for relative, templates in layout.items():
        for template in templates:
            file_name = template.format(name=name)
            plan[target / relative / file_name] = class_source(file_name)

    # Validate everything before touching the filesystem.
    for directory in directories:
        if is_link(directory) or (directory.exists() and not directory.is_dir()):
            raise ValueError(f"Directory conflict: {directory}")
    for path, source in plan.items():
        if is_link(path) or (path.exists() and not path.is_file()):
            raise ValueError(f"File conflict: {path}")
        ast.parse(source, filename=str(path))

    created: list[Path] = []
    skipped: list[Path] = []
    for directory in directories:
        directory.mkdir(exist_ok=True)
    for path, source in plan.items():
        if path.exists():
            skipped.append(path)
            continue
        # Exclusive creation: never truncate an existing file.
        try:
            with path.open("x", encoding="utf-8", newline="\n") as handle:
                handle.write(source)
            created.append(path)
        except FileExistsError:
            skipped.append(path)
    return created, skipped


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, help="Existing project-relative folder under backend/, e.g. backend/spokes/abc")
    parser.add_argument("--tests", action="store_true", help="Also create tests/ (only when there is something to test)")
    parser.add_argument("--root", type=Path, help="Explicit project root (optional, for testing)")
    args = parser.parse_args()
    try:
        root = (args.root if args.root is not None else project_root()).resolve(strict=True)
        target = resolve_target(root, args.target.strip().strip("/\\"))
        created, skipped = scaffold((root / "backend").resolve(strict=True), target, args.tests)
        print(f"Target: {target.relative_to(root).as_posix()}")
        for path in created:
            print(f"CREATED  {path.relative_to(root).as_posix()}")
        for path in skipped:
            print(f"SKIPPED  {path.relative_to(root).as_posix()} (existing file preserved)")
        print(f"Done: {len(created)} created, {len(skipped)} preserved.")
        return 0
    except (ValueError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
