"""Unit tests for CSV parsing, validation, missingness, and dataset profiling."""

from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.services.data_service import preview_dataframe, profile_dataframe, read_csv_bytes_safely
from app.utils.demo_generator import generate_synthetic_sensor_dataset
from app.utils.security import sanitize_display_name, validate_csv_filename, validate_safe_id


def _dummy_record() -> dict:
    return {
        "dataset_id": "ds_test1234",
        "display_name": "test_dataset",
        "original_filename": "test.csv",
        "data_source": "uploaded",
        "is_demo": False,
        "file_size_bytes": 100,
        "created_at": "2026-03-01T00:00:00Z",
        "notes": None,
    }


def test_empty_csv_rejected() -> None:
    with pytest.raises(HTTPException) as exc:
        read_csv_bytes_safely(b"   \n  ")
    assert exc.value.status_code == 400


def test_non_csv_filename_rejected() -> None:
    with pytest.raises(HTTPException) as exc:
        validate_csv_filename("../../evil.exe")
    assert exc.value.status_code == 400


def test_filename_sanitization_strips_paths() -> None:
    assert sanitize_display_name(r"C:\Users\alice\data\sensor.csv") == "sensor.csv"
    assert sanitize_display_name("../../secret/run.csv") == "run.csv"


def test_safe_id_rejects_traversal() -> None:
    with pytest.raises(HTTPException):
        validate_safe_id("../etc/passwd")
    assert validate_safe_id("ds_demo_telemetry") == "ds_demo_telemetry"


def test_profile_detects_types_missing_and_constant_columns() -> None:
    df = generate_synthetic_sensor_dataset(output_path=None, n_samples=120, seed=7)
    profile = profile_dataframe(df, _dummy_record())

    assert profile.row_count == 120
    assert "timestamp" in profile.time_columns
    assert "calibration_status" not in profile.usable_numeric_columns
    assert "sensor_node" not in profile.usable_numeric_columns
    assert "temperature_c" in profile.usable_numeric_columns
    assert len(profile.usable_numeric_columns) == 6
    assert any(c.name == "calibration_status" and c.is_constant for c in profile.columns)


def test_preview_pagination_and_json_safety() -> None:
    df = generate_synthetic_sensor_dataset(output_path=None, n_samples=50, seed=1)
    preview = preview_dataframe(df, "ds_test1234", offset=5, limit=10)
    assert len(preview.rows) == 10
    assert preview.rows[0]["__row_id"] == 5
    assert preview.total_rows == 50
