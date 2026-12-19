"""CSV parsing, validation, profiling, missingness, and summary statistics."""

from __future__ import annotations

import io
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import HTTPException, status

from app.config import settings
from app.models.schemas import (
    ColumnProfile,
    DatasetPreviewResponse,
    DatasetProfile,
    DatasetSummary,
    NumericStats,
)


def _safe_float(val: Any, decimals: int = 6) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, decimals)


def _json_safe_cell(val: Any) -> Any:
    if val is None:
        return None
    if isinstance(val, (float, np.floating)):
        if np.isnan(val) or np.isinf(val):
            return None
        return round(float(val), 6)
    if isinstance(val, (int, np.integer)):
        return int(val)
    if isinstance(val, (bool, np.bool_)):
        return bool(val)
    if pd.isna(val):
        return None
    return str(val)


def read_csv_bytes_safely(raw_bytes: bytes) -> pd.DataFrame:
    """Parse uploaded CSV bytes with encoding fallback and strict error handling."""
    if not raw_bytes or len(raw_bytes.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded CSV file is empty.",
        )
    if len(raw_bytes) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_MB} MB.",
        )

    last_error: Exception | None = None
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            df = pd.read_csv(io.BytesIO(raw_bytes), encoding=encoding, low_memory=False)
            break
        except Exception as exc:  # noqa: BLE001
            last_error = exc
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse CSV file: {last_error}",
        )

    if df.empty or len(df.columns) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The CSV file contains no data rows or columns.",
        )
    if len(df) > settings.MAX_ROWS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Dataset has {len(df):,} rows, exceeding the {settings.MAX_ROWS:,}-row analysis limit.",
        )

    # Clean whitespace from headers and ensure no blank header names
    cleaned_cols: list[str] = []
    seen: dict[str, int] = {}
    for idx, col in enumerate(df.columns):
        base = str(col).strip() or f"column_{idx + 1}"
        if base in seen:
            seen[base] += 1
            base = f"{base}_{seen[base]}"
        else:
            seen[base] = 0
        cleaned_cols.append(base)
    df.columns = cleaned_cols
    return df


def load_dataframe(path: Path) -> pd.DataFrame:
    """Load a stored CSV dataset from disk."""
    raw = path.read_bytes()
    return read_csv_bytes_safely(raw)


def _is_time_column(series: pd.Series, col_name: str) -> bool:
    """Detect whether a column is a credible timestamp/datetime series."""
    if pd.api.types.is_numeric_dtype(series) or pd.api.types.is_bool_dtype(series):
        return False
    non_null = series.dropna().astype(str).str.strip()
    if len(non_null) < 5:
        return False
    name_hint = any(token in col_name.lower() for token in ("time", "date", "timestamp", "ts", "utc", "epoch"))
    sample = non_null.head(80)
    try:
        parsed = pd.to_datetime(sample, errors="coerce", format="mixed")
    except (ValueError, TypeError):
        return False
    valid_ratio = float(parsed.notna().mean())
    if name_hint and valid_ratio >= 0.7:
        return True
    if valid_ratio >= 0.9:
        # Guard against pure integer-like strings parsed strangely
        has_date_sep = sample.str.contains(r"[-/:T]", regex=True).mean() >= 0.7
        return bool(has_date_sep)
    return False


def _is_binary_label_candidate(series: pd.Series, col_name: str) -> bool:
    """Detect optional binary ground-truth anomaly label columns."""
    non_null = series.dropna()
    if len(non_null) < 10:
        return False
    uniques = set(str(v).strip().lower() for v in non_null.unique())
    if len(uniques) != 2:
        return False
    recognized = [
        {"0", "1"},
        {"0.0", "1.0"},
        {"true", "false"},
        {"normal", "anomaly"},
        {"normal", "outlier"},
        {"inlier", "outlier"},
        {"no", "yes"},
    ]
    if uniques in recognized:
        return True
    name_hint = any(tok in col_name.lower() for tok in ("label", "anomaly", "outlier", "target", "class", "is_anom"))
    return bool(name_hint)


def compute_numeric_stats(series: pd.Series, column_name: str) -> NumericStats:
    """Compute robust and classical descriptive statistics for a numeric series."""
    numeric = pd.to_numeric(series, errors="coerce")
    valid = numeric.dropna()
    missing_count = int(numeric.isna().sum())
    if len(valid) == 0:
        return NumericStats(
            column=column_name,
            count=0,
            missing_count=missing_count,
            mean=0.0,
            std=0.0,
            min=0.0,
            q1=0.0,
            median=0.0,
            q3=0.0,
            iqr=0.0,
            max=0.0,
            skewness=None,
        )
    q1 = float(valid.quantile(0.25))
    q3 = float(valid.quantile(0.75))
    std_val = float(valid.std(ddof=1)) if len(valid) > 1 else 0.0
    skew_val = _safe_float(valid.skew(), 4) if len(valid) > 2 and std_val > 0 else 0.0
    return NumericStats(
        column=column_name,
        count=int(len(valid)),
        missing_count=missing_count,
        mean=round(float(valid.mean()), 4),
        std=round(std_val, 4),
        min=round(float(valid.min()), 4),
        q1=round(q1, 4),
        median=round(float(valid.median()), 4),
        q3=round(q3, 4),
        iqr=round(q3 - q1, 4),
        max=round(float(valid.max()), 4),
        skewness=skew_val,
    )


def profile_dataframe(df: pd.DataFrame, record: dict[str, Any]) -> DatasetProfile:
    """Inspect schema, missingness, feature usability, and summary statistics."""
    row_count, col_count = df.shape
    total_cells = max(row_count * col_count, 1)
    missing_cell_count = int(df.isna().sum().sum())

    columns: list[ColumnProfile] = []
    numeric_stats: list[NumericStats] = []
    time_columns: list[str] = []
    usable_numeric_columns: list[str] = []
    excluded_columns: list[dict[str, str]] = []
    label_candidates: list[str] = []
    warnings: list[str] = []

    for col in df.columns:
        series = df[col]
        missing_count = int(series.isna().sum())
        missing_pct = round((missing_count / max(row_count, 1)) * 100.0, 2)
        non_null = series.dropna()
        unique_count = int(non_null.nunique())
        is_constant = unique_count <= 1
        samples = [str(v)[:32] for v in non_null.head(3).tolist()]

        is_bool = pd.api.types.is_bool_dtype(series)
        coerced_numeric = pd.to_numeric(series, errors="coerce") if not is_bool else pd.Series(dtype=float)
        non_null_count = max(int(series.notna().sum()), 1)
        numeric_ratio = float(coerced_numeric.notna().sum()) / non_null_count if not is_bool and len(non_null) > 0 else 0.0
        is_numeric = (pd.api.types.is_numeric_dtype(series) and not is_bool) or (numeric_ratio >= 0.9 and not is_bool)

        time_candidate = False
        label_candidate = _is_binary_label_candidate(series, col)
        if label_candidate:
            label_candidates.append(col)

        is_usable = False
        exclusion_reason: str | None = None

        if is_constant:
            kind = "constant"
            exclusion_reason = "Constant or empty column (zero variance)."
            excluded_columns.append({"column": col, "reason": exclusion_reason})
        elif is_bool:
            kind = "boolean"
            exclusion_reason = "Boolean column excluded from continuous anomaly features."
            excluded_columns.append({"column": col, "reason": exclusion_reason})
        elif is_numeric:
            numeric_valid = coerced_numeric.dropna()
            if numeric_valid.nunique() <= 1:
                kind = "constant"
                exclusion_reason = "Constant numeric column (zero variance)."
                excluded_columns.append({"column": col, "reason": exclusion_reason})
            elif len(numeric_valid) < max(5, int(0.2 * row_count)):
                kind = "numeric"
                exclusion_reason = "Too few valid numeric observations (<20% populated)."
                excluded_columns.append({"column": col, "reason": exclusion_reason})
            else:
                kind = "numeric"
                is_usable = True
                usable_numeric_columns.append(col)
                numeric_stats.append(compute_numeric_stats(coerced_numeric, col))
        elif _is_time_column(series, col):
            kind = "datetime"
            time_candidate = True
            time_columns.append(col)
            exclusion_reason = "Timestamp column (used for ordering/time-series plots, not as a model feature)."
            excluded_columns.append({"column": col, "reason": exclusion_reason})
        else:
            kind = "categorical"
            exclusion_reason = "Non-numeric categorical/text column excluded from numerical ML models."
            excluded_columns.append({"column": col, "reason": exclusion_reason})

        columns.append(
            ColumnProfile(
                name=col,
                dtype=str(series.dtype),
                kind=kind,
                missing_count=missing_count,
                missing_pct=missing_pct,
                unique_count=unique_count,
                is_constant=is_constant,
                is_usable_feature=is_usable,
                is_time_candidate=time_candidate,
                is_binary_label_candidate=label_candidate,
                exclusion_reason=exclusion_reason,
                sample_values=samples,
            )
        )

    if row_count < settings.MIN_ANALYSIS_ROWS:
        warnings.append(
            f"Dataset contains only {row_count} rows; at least {settings.MIN_ANALYSIS_ROWS} rows are required for reliable anomaly detection."
        )
    if len(usable_numeric_columns) == 0:
        warnings.append("No usable non-constant numeric columns were detected in this dataset.")
    elif len(usable_numeric_columns) == 1:
        warnings.append("Only one numeric feature detected. Univariate Z-score is most direct; multivariate models can still run.")
    if missing_cell_count > 0:
        warnings.append(
            f"Detected {missing_cell_count} missing cell(s) ({round(missing_cell_count / total_cells * 100, 2)}%). Configure an imputation strategy before running analysis."
        )
    constant_cols = [c.name for c in columns if c.kind == "constant"]
    if constant_cols:
        warnings.append(f"Excluded constant column(s): {', '.join(constant_cols)}.")

    return DatasetProfile(
        dataset_id=record["dataset_id"],
        display_name=record["display_name"],
        original_filename=record["original_filename"],
        data_source=record["data_source"],
        is_demo=bool(record["is_demo"]),
        row_count=row_count,
        column_count=col_count,
        numeric_column_count=len(usable_numeric_columns),
        missing_cell_count=missing_cell_count,
        missing_cell_pct=round((missing_cell_count / total_cells) * 100.0, 2),
        file_size_bytes=record["file_size_bytes"],
        created_at=record["created_at"],
        notes=record.get("notes"),
        columns=columns,
        numeric_stats=numeric_stats,
        time_columns=time_columns,
        usable_numeric_columns=usable_numeric_columns,
        excluded_columns=excluded_columns,
        label_candidate_columns=label_candidates,
        warnings=warnings,
    )


def summarize_dataset(df: pd.DataFrame, record: dict[str, Any]) -> DatasetSummary:
    """Lightweight summary for dataset listing."""
    profile = profile_dataframe(df, record)
    return DatasetSummary(
        dataset_id=profile.dataset_id,
        display_name=profile.display_name,
        original_filename=profile.original_filename,
        data_source=profile.data_source,
        is_demo=profile.is_demo,
        row_count=profile.row_count,
        column_count=profile.column_count,
        numeric_column_count=profile.numeric_column_count,
        missing_cell_count=profile.missing_cell_count,
        missing_cell_pct=profile.missing_cell_pct,
        file_size_bytes=profile.file_size_bytes,
        created_at=profile.created_at,
        notes=profile.notes,
    )


def preview_dataframe(df: pd.DataFrame, dataset_id: str, offset: int = 0, limit: int = 50) -> DatasetPreviewResponse:
    """Return a JSON-safe paginated slice of rows."""
    safe_offset = max(0, offset)
    safe_limit = max(1, min(limit, settings.MAX_PREVIEW_ROWS))
    sliced = df.iloc[safe_offset : safe_offset + safe_limit]
    rows: list[dict[str, Any]] = []
    for rel_idx, row in enumerate(sliced.to_dict(orient="records")):
        clean_row = {"__row_id": safe_offset + rel_idx}
        for k, v in row.items():
            clean_row[k] = _json_safe_cell(v)
        rows.append(clean_row)
    return DatasetPreviewResponse(
        dataset_id=dataset_id,
        columns=list(df.columns),
        rows=rows,
        total_rows=int(len(df)),
        offset=safe_offset,
        limit=safe_limit,
    )
