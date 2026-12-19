"""Disk-backed metadata and artifact registry for datasets and analysis runs."""

from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import HTTPException, status

from app.config import DATASETS_DIR, RESULTS_DIR, UPLOADS_DIR, settings
from app.utils.demo_generator import generate_synthetic_sensor_dataset
from app.utils.security import resolve_contained_path, validate_safe_id

_REGISTRY_LOCK = threading.RLock()
_DATASETS_INDEX = RESULTS_DIR / "datasets_index.json"
_ANALYSES_INDEX = RESULTS_DIR / "analyses_index.json"


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(".tmp")
    tmp_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    tmp_path.replace(path)


class StorageService:
    """Manages safe dataset CSV files and persisted analysis results."""

    def ensure_demo_dataset(self, force_regenerate: bool = False) -> dict[str, Any]:
        """Guarantee the synthetic scientific demonstration dataset exists."""
        demo_csv = DATASETS_DIR / settings.DEMO_FILENAME
        if force_regenerate or not demo_csv.exists():
            generate_synthetic_sensor_dataset(output_path=demo_csv, n_samples=480, seed=42)

        with _REGISTRY_LOCK:
            index = _read_json(_DATASETS_INDEX, {})
            existing = index.get(settings.DEMO_DATASET_ID)
            if existing and not force_regenerate:
                # Ensure path still exists
                if Path(demo_csv).exists():
                    return existing

            record = {
                "dataset_id": settings.DEMO_DATASET_ID,
                "display_name": settings.DEMO_DISPLAY_NAME,
                "original_filename": settings.DEMO_FILENAME,
                "data_source": "synthetic_demo",
                "is_demo": True,
                "storage_kind": "demo",
                "file_size_bytes": demo_csv.stat().st_size,
                "created_at": existing["created_at"] if existing else _utc_now(),
                "notes": (
                    "SYNTHETIC demonstration telemetry (480 rows, 15-min cadence, 6 numeric sensors, "
                    "1 categorical metadata column, 1 constant column, 7 missing cells, and 17 deliberately "
                    "injected abnormal observations). Not real laboratory data."
                ),
            }
            index[settings.DEMO_DATASET_ID] = record
            _write_json(_DATASETS_INDEX, index)
            return record

    def register_uploaded_dataset(
        self,
        dataset_id: str,
        display_name: str,
        original_filename: str,
        file_bytes: bytes,
    ) -> dict[str, Any]:
        validate_safe_id(dataset_id, "dataset_id")
        dest = resolve_contained_path(UPLOADS_DIR, f"{dataset_id}.csv")
        dest.write_bytes(file_bytes)

        record = {
            "dataset_id": dataset_id,
            "display_name": display_name,
            "original_filename": original_filename,
            "data_source": "uploaded",
            "is_demo": False,
            "storage_kind": "upload",
            "file_size_bytes": len(file_bytes),
            "created_at": _utc_now(),
            "notes": None,
        }
        with _REGISTRY_LOCK:
            index = _read_json(_DATASETS_INDEX, {})
            index[dataset_id] = record
            _write_json(_DATASETS_INDEX, index)
        return record

    def list_dataset_records(self) -> list[dict[str, Any]]:
        self.ensure_demo_dataset()
        with _REGISTRY_LOCK:
            index = _read_json(_DATASETS_INDEX, {})
        records = list(index.values())
        # Keep demo dataset first, then newest uploads
        records.sort(key=lambda r: (0 if r.get("is_demo") else 1, r.get("created_at", "")), reverse=False)
        demo = [r for r in records if r.get("is_demo")]
        uploads = sorted([r for r in records if not r.get("is_demo")], key=lambda r: r.get("created_at", ""), reverse=True)
        return demo + uploads

    def get_dataset_record(self, dataset_id: str) -> dict[str, Any]:
        validate_safe_id(dataset_id, "dataset_id")
        if dataset_id == settings.DEMO_DATASET_ID:
            return self.ensure_demo_dataset()
        with _REGISTRY_LOCK:
            index = _read_json(_DATASETS_INDEX, {})
        record = index.get(dataset_id)
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Dataset '{dataset_id}' was not found.",
            )
        return record

    def get_dataset_path(self, dataset_id: str) -> Path:
        record = self.get_dataset_record(dataset_id)
        if record.get("storage_kind") == "demo":
            path = resolve_contained_path(DATASETS_DIR, settings.DEMO_FILENAME)
        else:
            path = resolve_contained_path(UPLOADS_DIR, f"{dataset_id}.csv")
        if not path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Dataset file is unavailable in storage.",
            )
        return path

    def delete_dataset(self, dataset_id: str) -> None:
        validate_safe_id(dataset_id, "dataset_id")
        if dataset_id == settings.DEMO_DATASET_ID:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The built-in synthetic demonstration dataset cannot be deleted.",
            )
        with _REGISTRY_LOCK:
            index = _read_json(_DATASETS_INDEX, {})
            if dataset_id not in index:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Dataset '{dataset_id}' was not found.",
                )
            path = resolve_contained_path(UPLOADS_DIR, f"{dataset_id}.csv")
            if path.exists():
                path.unlink()
            del index[dataset_id]
            _write_json(_DATASETS_INDEX, index)

    def save_analysis_result(self, result: dict[str, Any]) -> None:
        analysis_id = validate_safe_id(result["analysis_id"], "analysis_id")
        dest = resolve_contained_path(RESULTS_DIR, f"{analysis_id}.json")
        _write_json(dest, result)
        with _REGISTRY_LOCK:
            index = _read_json(_ANALYSES_INDEX, {})
            index[analysis_id] = {
                "analysis_id": analysis_id,
                "dataset_id": result["dataset_id"],
                "dataset_name": result["dataset_name"],
                "is_demo": result["is_demo"],
                "algorithm": result["algorithm"],
                "algorithm_label": result["algorithm_label"],
                "created_at": result["created_at"],
                "total_observations": result["summary"]["total_observations"],
                "anomaly_count": result["summary"]["anomaly_count"],
                "anomaly_pct": result["summary"]["anomaly_pct"],
                "execution_time_ms": result["execution_time_ms"],
                "features": result["features"],
            }
            _write_json(_ANALYSES_INDEX, index)

    def list_analyses(self, limit: int = 30) -> list[dict[str, Any]]:
        with _REGISTRY_LOCK:
            index = _read_json(_ANALYSES_INDEX, {})
        items = list(index.values())
        items.sort(key=lambda r: r.get("created_at", ""), reverse=True)
        return items[:limit]

    def get_analysis_result(self, analysis_id: str) -> dict[str, Any]:
        validate_safe_id(analysis_id, "analysis_id")
        path = resolve_contained_path(RESULTS_DIR, f"{analysis_id}.json")
        if not path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Analysis run '{analysis_id}' was not found.",
            )
        return _read_json(path, {})


storage_service = StorageService()
