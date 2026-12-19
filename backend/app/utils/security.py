"""Security utilities: safe identifiers, filename sanitization, and path containment."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

from fastapi import HTTPException, status

SAFE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{4,64}$")
ALLOWED_EXTENSIONS = {".csv"}


def generate_id(prefix: str) -> str:
    """Generate a compact, URL-safe unique identifier."""
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def validate_safe_id(identifier: str, label: str = "identifier") -> str:
    """Ensure a user-supplied ID cannot be used for path traversal."""
    if not SAFE_ID_PATTERN.match(identifier):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {label} format.",
        )
    return identifier


def sanitize_display_name(raw_name: str | None) -> str:
    """Return a clean human-readable display name without directory components."""
    if not raw_name:
        return "uploaded_dataset.csv"
    # Strip any path separators from either POSIX or Windows clients
    name = raw_name.replace("\\", "/").split("/")[-1].strip()
    name = re.sub(r"[^\w.\- ()]", "_", name)
    name = name[:120].strip("._ ")
    return name or "uploaded_dataset.csv"


def validate_csv_filename(raw_name: str | None) -> str:
    """Validate that an uploaded filename carries a .csv extension."""
    cleaned = sanitize_display_name(raw_name)
    suffix = Path(cleaned).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV (.csv) files are supported. Please upload a valid CSV file.",
        )
    return cleaned


def resolve_contained_path(base_dir: Path, filename: str) -> Path:
    """Resolve a path strictly inside base_dir, rejecting any traversal attempt."""
    base_resolved = base_dir.resolve()
    target = (base_resolved / filename).resolve()
    if base_resolved not in target.parents and target != base_resolved:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage reference.",
        )
    return target
