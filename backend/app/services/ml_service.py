"""Machine learning anomaly detection, descriptive diagnostics, and model comparison."""

from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd
from fastapi import HTTPException, status
from scipy import stats as scipy_stats
from sklearn.ensemble import IsolationForest
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler

from app.config import settings
from app.models.schemas import (
    AlgorithmName,
    AnalysisRequest,
    AnalysisResult,
    AnomalyDetailResponse,
    CorrelationMatrix,
    FeatureDeviation,
    HistogramBin,
    ModelCompareRequest,
    ModelComparisonEntry,
    ModelComparisonResponse,
    ObservationRecord,
    PairwiseAgreement,
    SupervisedMetrics,
)
from app.services.data_service import _json_safe_cell, compute_numeric_stats, load_dataframe
from app.services.storage_service import storage_service
from app.utils.security import generate_id

ALGORITHM_LABELS: dict[AlgorithmName, str] = {
    "isolation_forest": "Isolation Forest",
    "local_outlier_factor": "Local Outlier Factor (LOF)",
    "zscore": "Statistical Z-Score Baseline",
}

ALGORITHM_DESCRIPTIONS: dict[AlgorithmName, str] = {
    "isolation_forest": (
        "Tree-based ensemble isolating observations via random axis-aligned partitions. "
        "Points requiring fewer splits are assigned higher anomaly scores. Effective for multivariate nonlinear structure."
    ),
    "local_outlier_factor": (
        "Density-based neighborhood detector comparing each point's local density to its k nearest neighbors. "
        "Highlights observations situated in sparser regions than their immediate context."
    ),
    "zscore": (
        "Parametric univariate baseline computing the maximum absolute standardized distance |z| across selected features. "
        "Transparent and fast, assuming roughly symmetric distributions without strong multivariate coupling."
    ),
}

EXPLANATION_DISCLAIMER = (
    "Feature-level deviations reflect descriptive statistical distance relative to observations classified as normal "
    "in this run. Neither Isolation Forest, Local Outlier Factor, nor Z-Score provides causal explanations."
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _normalize_scores(raw_scores: np.ndarray) -> np.ndarray:
    """Scale raw anomaly scores (where higher = more anomalous) to [0, 1]."""
    arr = np.asarray(raw_scores, dtype=float)
    arr = np.where(np.isfinite(arr), arr, np.nan)
    if np.all(np.isnan(arr)):
        return np.zeros(len(arr), dtype=float)
    finite_vals = arr[np.isfinite(arr)]
    min_v = float(np.min(finite_vals))
    max_v = float(np.max(finite_vals))
    if max_v - min_v < 1e-12:
        return np.zeros(len(arr), dtype=float)
    norm = (arr - min_v) / (max_v - min_v)
    return np.round(np.clip(np.nan_to_num(norm, nan=0.0), 0.0, 1.0), 5)


def _parse_binary_labels(series: pd.Series) -> tuple[np.ndarray | None, str | None]:
    """Attempt strict binary mapping for an explicitly chosen ground-truth label column."""
    non_null = series.dropna()
    if len(non_null) == 0:
        return None, "Selected label column contains only missing values."
    normalized = series.astype(str).str.strip().str.lower()
    mapping_candidates = [
        {"0": 0, "1": 1},
        {"0.0": 0, "1.0": 1},
        {"false": 0, "true": 1},
        {"normal": 0, "anomaly": 1},
        {"normal": 0, "outlier": 1},
        {"inlier": 0, "outlier": 1},
        {"no": 0, "yes": 1},
    ]
    uniques = set(normalized[series.notna()].unique())
    for mapping in mapping_candidates:
        if uniques.issubset(set(mapping.keys())) and len(uniques) == 2:
            mapped = normalized.map(mapping)
            if mapped.isna().any():
                return None, "Ground-truth label column has missing values on analyzed rows."
            return mapped.astype(int).to_numpy(), None
    return None, (
        "Ground-truth column must contain exactly two recognized binary values "
        "(e.g., 0/1, true/false, normal/anomaly)."
    )


def _build_histogram(values: np.ndarray, is_anomaly: np.ndarray, bins: int = 18) -> list[HistogramBin]:
    """Build paired normal vs anomaly histogram counts for a 1D numeric array."""
    if len(values) == 0:
        return []
    vmin = float(np.nanmin(values))
    vmax = float(np.nanmax(values))
    if abs(vmax - vmin) < 1e-12:
        vmin -= 0.5
        vmax += 0.5
    edges = np.linspace(vmin, vmax, bins + 1)
    norm_counts, _ = np.histogram(values[~is_anomaly], bins=edges)
    anom_counts, _ = np.histogram(values[is_anomaly], bins=edges)
    out: list[HistogramBin] = []
    for i in range(bins):
        lo = round(float(edges[i]), 4)
        hi = round(float(edges[i + 1]), 4)
        nc = int(norm_counts[i])
        ac = int(anom_counts[i])
        out.append(
            HistogramBin(
                bin_start=lo,
                bin_end=hi,
                label=f"{lo:.2f}–{hi:.2f}",
                normal_count=nc,
                anomaly_count=ac,
                total_count=nc + ac,
            )
        )
    return out


def _prepare_matrix(
    df: pd.DataFrame,
    features: list[str],
    imputation: str,
    scale_features: bool,
    time_column: str | None,
    label_column: str | None,
) -> dict[str, Any]:
    """Validate selected columns, impute/drop missing values, and scale safely."""
    warnings: list[str] = []
    # Deduplicate while preserving user order
    selected = list(dict.fromkeys(features))
    missing_cols = [c for c in selected if c not in df.columns]
    if missing_cols:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Selected feature(s) not found in dataset: {', '.join(missing_cols)}.",
        )

    if time_column and time_column not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Time column '{time_column}' not found in dataset.",
        )

    if label_column and label_column not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ground-truth label column '{label_column}' not found in dataset.",
        )

    numeric_df = pd.DataFrame(index=df.index)
    for col in selected:
        coerced = pd.to_numeric(df[col], errors="coerce")
        if coerced.notna().sum() == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Column '{col}' contains no valid numeric values and cannot be used for anomaly detection.",
            )
        numeric_df[col] = coerced

    missing_before = int(numeric_df.isna().sum().sum())
    dropped_rows = 0
    imputed_cells = 0

    if imputation == "drop_rows":
        keep_mask = numeric_df.notna().all(axis=1)
        dropped_rows = int((~keep_mask).sum())
        numeric_df = numeric_df.loc[keep_mask].copy()
        df_aligned = df.loc[keep_mask].copy()
        if dropped_rows > 0:
            warnings.append(f"Dropped {dropped_rows} row(s) containing missing values in selected features.")
    elif imputation in ("median", "mean"):
        df_aligned = df.copy()
        for col in selected:
            col_missing = int(numeric_df[col].isna().sum())
            if col_missing > 0:
                fill_val = float(numeric_df[col].median()) if imputation == "median" else float(numeric_df[col].mean())
                numeric_df[col] = numeric_df[col].fillna(fill_val)
                imputed_cells += col_missing
        if imputed_cells > 0:
            warnings.append(f"Imputed {imputed_cells} missing cell(s) using column {imputation}.")
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported imputation strategy '{imputation}'.",
        )

    if len(numeric_df) < settings.MIN_ANALYSIS_ROWS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Only {len(numeric_df)} usable row(s) remain after preprocessing. "
                f"At least {settings.MIN_ANALYSIS_ROWS} rows are required."
            ),
        )

    # Guard against constant features post-filtering
    active_features: list[str] = []
    dropped_constant: list[str] = []
    for col in selected:
        if numeric_df[col].nunique(dropna=True) <= 1:
            dropped_constant.append(col)
        else:
            active_features.append(col)
    if dropped_constant:
        warnings.append(f"Automatically removed constant feature(s): {', '.join(dropped_constant)}.")
    if not active_features:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="All selected features are constant (zero variance). Select at least one varying numeric column.",
        )

    numeric_df = numeric_df[active_features]
    X_raw = numeric_df.to_numpy(dtype=float)

    if scale_features:
        scaler = StandardScaler()
        X_model = scaler.fit_transform(X_raw)
        scaling_applied = True
    else:
        X_model = X_raw.copy()
        scaling_applied = False

    # Optional timestamp array
    timestamps: list[str | None]
    if time_column:
        timestamps = [None if pd.isna(v) else str(v) for v in df_aligned[time_column].tolist()]
    else:
        timestamps = [None] * len(df_aligned)

    # Optional ground truth labels
    ground_truth: np.ndarray | None = None
    if label_column:
        parsed, err = _parse_binary_labels(df_aligned[label_column])
        if err:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err)
        ground_truth = parsed

    return {
        "df_aligned": df_aligned,
        "numeric_df": numeric_df,
        "features": active_features,
        "X_raw": X_raw,
        "X_model": X_model,
        "timestamps": timestamps,
        "ground_truth": ground_truth,
        "warnings": warnings,
        "preprocessing": {
            "imputation_strategy": imputation,
            "missing_cells_before": missing_before,
            "imputed_cells": imputed_cells,
            "dropped_rows": dropped_rows,
            "dropped_constant_features": dropped_constant,
            "standard_scaler_applied": scaling_applied,
            "rows_analyzed": int(len(numeric_df)),
            "original_row_count": int(len(df)),
        },
    }


def _compute_feature_deviations(
    X_raw: np.ndarray,
    features: list[str],
    row_idx: int,
    normal_mask: np.ndarray,
) -> list[FeatureDeviation]:
    """Compute descriptive feature-level deviation relative to normal observations."""
    ref_mask = normal_mask if int(normal_mask.sum()) >= 5 else np.ones(len(X_raw), dtype=bool)
    ref = X_raw[ref_mask]
    deviations: list[FeatureDeviation] = []

    for j, feat in enumerate(features):
        col_ref = ref[:, j]
        val = float(X_raw[row_idx, j])
        med = float(np.median(col_ref))
        mean = float(np.mean(col_ref))
        std = float(np.std(col_ref, ddof=1)) if len(col_ref) > 1 else 0.0
        q1 = float(np.percentile(col_ref, 25))
        q3 = float(np.percentile(col_ref, 75))
        iqr = q3 - q1
        mad = float(np.median(np.abs(col_ref - med)))

        if mad > 1e-12:
            robust_z = (val - med) / (1.4826 * mad)
        elif iqr > 1e-12:
            robust_z = (val - med) / (iqr / 1.349)
        elif std > 1e-12:
            robust_z = (val - med) / std
        else:
            robust_z = 0.0

        std_z = (val - mean) / std if std > 1e-12 else 0.0
        pct = float(scipy_stats.percentileofscore(col_ref, val, kind="rank"))

        if robust_z >= 2.0:
            direction = "above"
        elif robust_z <= -2.0:
            direction = "below"
        elif std_z >= 2.0:
            direction = "above"
        elif std_z <= -2.0:
            direction = "below"
        else:
            direction = "within"

        deviations.append(
            FeatureDeviation(
                feature=feat,
                value=round(val, 4),
                normal_median=round(med, 4),
                normal_mean=round(mean, 4),
                normal_iqr=round(iqr, 4),
                normal_std=round(std, 4),
                robust_zscore=round(float(robust_z), 3),
                standard_zscore=round(float(std_z), 3),
                percentile_rank=round(pct, 1),
                direction=direction,
                abs_deviation_magnitude=round(abs(float(robust_z)), 3),
            )
        )

    deviations.sort(key=lambda d: d.abs_deviation_magnitude, reverse=True)
    return deviations


def _fit_algorithm(
    algorithm: AlgorithmName,
    X_model: np.ndarray,
    X_raw: np.ndarray,
    contamination: float,
    n_estimators: int,
    n_neighbors: int,
    zscore_threshold: float,
    random_seed: int,
) -> tuple[np.ndarray, np.ndarray, dict[str, Any], list[str]]:
    """Run the selected anomaly detection algorithm and return mask, raw scores, params, warnings."""
    n_samples = len(X_model)
    warnings: list[str] = []

    if algorithm == "isolation_forest":
        effective_contamination = min(max(contamination, 0.005), 0.45)
        model = IsolationForest(
            n_estimators=n_estimators,
            contamination=effective_contamination,
            random_state=random_seed,
            n_jobs=1,
        )
        preds = model.fit_predict(X_model)
        # Negate score_samples so HIGHER means MORE anomalous
        raw_scores = -model.score_samples(X_model)
        is_anomaly = preds == -1
        params = {
            "contamination": effective_contamination,
            "n_estimators": n_estimators,
            "random_seed": random_seed,
        }
        return is_anomaly, raw_scores, params, warnings

    if algorithm == "local_outlier_factor":
        effective_k = min(max(2, n_neighbors), max(2, n_samples - 1))
        if effective_k != n_neighbors:
            warnings.append(
                f"Adjusted LOF n_neighbors from {n_neighbors} to {effective_k} due to dataset size ({n_samples} rows)."
            )
        effective_contamination = min(max(contamination, 0.005), 0.45)
        model = LocalOutlierFactor(
            n_neighbors=effective_k,
            contamination=effective_contamination,
        )
        preds = model.fit_predict(X_model)
        # negative_outlier_factor_ is around -1 for inliers and much lower for outliers
        raw_scores = -model.negative_outlier_factor_
        is_anomaly = preds == -1
        params = {
            "contamination": effective_contamination,
            "n_neighbors": effective_k,
            "random_seed": random_seed,
            "note": "LOF is deterministic for a fixed dataset and neighborhood size.",
        }
        return is_anomaly, raw_scores, params, warnings

    if algorithm == "zscore":
        # Compute standard Z-score per feature on raw values
        means = np.mean(X_raw, axis=0)
        stds = np.std(X_raw, axis=0, ddof=1)
        safe_stds = np.where(stds > 1e-12, stds, 1.0)
        z_matrix = np.abs((X_raw - means) / safe_stds)
        raw_scores = np.max(z_matrix, axis=1)
        is_anomaly = raw_scores >= zscore_threshold
        params = {
            "zscore_threshold": zscore_threshold,
            "aggregation": "max_abs_feature_zscore",
            "random_seed": random_seed,
            "note": "Z-score baseline is deterministic; random_seed is recorded for reproducibility metadata.",
        }
        return is_anomaly, raw_scores, params, warnings

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported algorithm '{algorithm}'.",
    )


def _compute_supervised_metrics(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    label_column: str,
) -> SupervisedMetrics:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return SupervisedMetrics(
        label_column=label_column,
        positive_count=int(y_true.sum()),
        negative_count=int((y_true == 0).sum()),
        accuracy=round(float(accuracy_score(y_true, y_pred)), 4),
        precision=round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        recall=round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        f1=round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        confusion_matrix={"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)},
        note=f"Computed strictly against user-selected binary ground-truth column '{label_column}'.",
    )


def run_analysis(request: AnalysisRequest, persist: bool = True) -> AnalysisResult:
    """Execute a full end-to-end anomaly detection run on real or synthetic data."""
    record = storage_service.get_dataset_record(request.dataset_id)
    path = storage_service.get_dataset_path(request.dataset_id)
    df = load_dataframe(path)

    prep = _prepare_matrix(
        df=df,
        features=request.features,
        imputation=request.imputation,
        scale_features=request.scale_features,
        time_column=request.time_column,
        label_column=request.label_column,
    )

    df_aligned: pd.DataFrame = prep["df_aligned"]
    numeric_df: pd.DataFrame = prep["numeric_df"]
    active_features: list[str] = prep["features"]
    X_raw: np.ndarray = prep["X_raw"]
    X_model: np.ndarray = prep["X_model"]
    timestamps: list[str | None] = prep["timestamps"]
    ground_truth: np.ndarray | None = prep["ground_truth"]
    warnings: list[str] = list(prep["warnings"])

    if request.algorithm == "zscore" and request.scale_features:
        warnings.append("Z-score computes standardized distances directly on feature values.")

    t0 = time.perf_counter()
    is_anomaly, raw_scores, params, algo_warnings = _fit_algorithm(
        algorithm=request.algorithm,
        X_model=X_model,
        X_raw=X_raw,
        contamination=request.contamination,
        n_estimators=request.n_estimators,
        n_neighbors=request.n_neighbors,
        zscore_threshold=request.zscore_threshold,
        random_seed=request.random_seed,
    )
    execution_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    warnings.extend(algo_warnings)

    norm_scores = _normalize_scores(raw_scores)
    normal_mask = ~is_anomaly

    # Precompute reference stats for quick top-deviating features tagging
    ref_mask = normal_mask if int(normal_mask.sum()) >= 5 else np.ones(len(X_raw), dtype=bool)
    ref = X_raw[ref_mask]
    ref_med = np.median(ref, axis=0)
    ref_mad = np.median(np.abs(ref - ref_med), axis=0)
    ref_std = np.std(ref, axis=0, ddof=1)
    safe_scale = np.where(ref_mad > 1e-12, 1.4826 * ref_mad, np.where(ref_std > 1e-12, ref_std, 1.0))
    abs_robust_z = np.abs((X_raw - ref_med) / safe_scale)

    observations: list[ObservationRecord] = []
    orig_indices = df_aligned.index.tolist()
    all_cols = list(df_aligned.columns)

    for i in range(len(df_aligned)):
        row_raw = df_aligned.iloc[i]
        row_vals = {col: _json_safe_cell(row_raw[col]) for col in all_cols}
        num_vals = {feat: round(float(X_raw[i, j]), 5) for j, feat in enumerate(active_features)}
        ranked_idx = np.argsort(abs_robust_z[i])[::-1][:3]
        top_feats = [active_features[idx] for idx in ranked_idx]

        observations.append(
            ObservationRecord(
                row_id=i,
                original_index=int(orig_indices[i]),
                timestamp=timestamps[i],
                is_anomaly=bool(is_anomaly[i]),
                anomaly_score=float(norm_scores[i]),
                raw_score=round(float(raw_scores[i]), 5),
                values=row_vals,
                numeric_values=num_vals,
                top_deviating_features=top_feats,
                ground_truth_label=int(ground_truth[i]) if ground_truth is not None else None,
            )
        )

    anomalies = sorted(
        [obs for obs in observations if obs.is_anomaly],
        key=lambda o: o.anomaly_score,
        reverse=True,
    )

    total_obs = len(observations)
    anom_count = len(anomalies)
    norm_count = total_obs - anom_count
    anom_pct = round((anom_count / max(total_obs, 1)) * 100.0, 2)

    score_histogram = _build_histogram(norm_scores, is_anomaly, bins=16)
    feature_distributions = {
        feat: _build_histogram(X_raw[:, j], is_anomaly, bins=16)
        for j, feat in enumerate(active_features)
    }

    corr_df = numeric_df.corr().fillna(0.0).round(4)
    corr_matrix = CorrelationMatrix(
        features=active_features,
        values=[[float(corr_df.iloc[r, c]) for c in range(len(active_features))] for r in range(len(active_features))],
    )

    feature_summary = [compute_numeric_stats(numeric_df[feat], feat) for feat in active_features]

    supervised_metrics: SupervisedMetrics | None = None
    if ground_truth is not None and request.label_column:
        supervised_metrics = _compute_supervised_metrics(ground_truth, is_anomaly.astype(int), request.label_column)
        unsupervised_note = (
            f"Ground-truth binary column '{request.label_column}' was supplied. Supervised metrics reflect "
            "comparison against those labels."
        )
    else:
        unsupervised_note = (
            "No ground-truth label column was supplied for this analysis. Supervised metrics "
            "(accuracy, precision, recall, F1) are intentionally omitted. Evaluate using domain review, "
            "descriptive feature deviations, and cross-model agreement in Model Lab."
        )

    analysis_id = generate_id("anl")
    result = AnalysisResult(
        analysis_id=analysis_id,
        dataset_id=record["dataset_id"],
        dataset_name=record["display_name"],
        data_source=record["data_source"],
        is_demo=bool(record["is_demo"]),
        created_at=_utc_now(),
        algorithm=request.algorithm,
        algorithm_label=ALGORITHM_LABELS[request.algorithm],
        features=active_features,
        time_column=request.time_column,
        label_column=request.label_column,
        parameters=params,
        preprocessing=prep["preprocessing"],
        summary={
            "total_observations": total_obs,
            "anomaly_count": anom_count,
            "normal_count": norm_count,
            "anomaly_pct": anom_pct,
            "score_mean": round(float(np.mean(norm_scores)), 4),
            "score_std": round(float(np.std(norm_scores, ddof=1)) if total_obs > 1 else 0.0, 4),
            "score_min": round(float(np.min(norm_scores)), 4),
            "score_max": round(float(np.max(norm_scores)), 4),
            "score_p95": round(float(np.percentile(norm_scores, 95)), 4),
        },
        execution_time_ms=execution_time_ms,
        score_direction_note=(
            "Normalized anomaly score ∈ [0, 1]; higher values indicate observations judged more unusual "
            "by the selected model. Raw algorithm scores are preserved alongside normalized scores."
        ),
        explanation_disclaimer=EXPLANATION_DISCLAIMER,
        score_histogram=score_histogram,
        feature_distributions=feature_distributions,
        correlation_matrix=corr_matrix,
        feature_summary=feature_summary,
        observations=observations,
        anomalies=anomalies,
        warnings=warnings,
        ground_truth_available=ground_truth is not None,
        supervised_metrics=supervised_metrics,
        unsupervised_note=unsupervised_note,
    )

    if persist:
        storage_service.save_analysis_result(result.model_dump())

    return result


def get_anomaly_detail(analysis_id: str, row_id: int) -> AnomalyDetailResponse:
    """Compute descriptive feature-level context for a single observation in an analysis run."""
    data = storage_service.get_analysis_result(analysis_id)
    observations = data["observations"]
    if row_id < 0 or row_id >= len(observations):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Row ID {row_id} not found in analysis '{analysis_id}'.",
        )

    features: list[str] = data["features"]
    X_raw = np.array([[obs["numeric_values"][f] for f in features] for obs in observations], dtype=float)
    normal_mask = np.array([not obs["is_anomaly"] for obs in observations], dtype=bool)
    deviations = _compute_feature_deviations(X_raw, features, row_id, normal_mask)

    target_obs = ObservationRecord(**observations[row_id])
    strong = [d for d in deviations if abs(d.robust_zscore) >= 2.0]
    if strong:
        top_desc = ", ".join(
            f"{d.feature} ({'+' if d.robust_zscore >= 0 else ''}{d.robust_zscore:.2f}σ robust)"
            for d in strong[:3]
        )
        summary = (
            f"Row #{row_id} shows notable univariate deviation relative to normal observations in: {top_desc}. "
            "Treat this strictly as descriptive statistical context."
        )
    else:
        summary = (
            f"Row #{row_id} lies within ±2.0 robust σ of normal medians on individual features. "
            "When flagged by multivariate detectors (Isolation Forest or LOF), this typically reflects an unusual "
            "combination of values across multiple features rather than a single extreme spike."
        )

    return AnomalyDetailResponse(
        analysis_id=analysis_id,
        dataset_name=data["dataset_name"],
        is_demo=bool(data["is_demo"]),
        algorithm=data["algorithm"],
        algorithm_label=data["algorithm_label"],
        observation=target_obs,
        feature_deviations=deviations,
        normal_reference_count=int(normal_mask.sum()),
        explanation_disclaimer=EXPLANATION_DISCLAIMER,
        descriptive_summary=summary,
    )


def compare_models(request: ModelCompareRequest) -> ModelComparisonResponse:
    """Execute Isolation Forest, LOF, and Z-Score on identical preprocessed data and compare."""
    algorithms: list[AlgorithmName] = ["isolation_forest", "local_outlier_factor", "zscore"]
    results: list[AnalysisResult] = []
    entries: list[ModelComparisonEntry] = []

    for algo in algorithms:
        sub_req = AnalysisRequest(
            dataset_id=request.dataset_id,
            features=request.features,
            algorithm=algo,
            time_column=request.time_column,
            label_column=request.label_column,
            imputation=request.imputation,
            scale_features=request.scale_features,
            contamination=request.contamination,
            n_estimators=request.n_estimators,
            n_neighbors=request.n_neighbors,
            zscore_threshold=request.zscore_threshold,
            random_seed=request.random_seed,
        )
        res = run_analysis(sub_req, persist=True)
        results.append(res)
        anom_ids = sorted([a.row_id for a in res.anomalies])
        entries.append(
            ModelComparisonEntry(
                algorithm=algo,
                algorithm_label=ALGORITHM_LABELS[algo],
                analysis_id=res.analysis_id,
                anomaly_count=res.summary["anomaly_count"],
                normal_count=res.summary["normal_count"],
                anomaly_pct=res.summary["anomaly_pct"],
                execution_time_ms=res.execution_time_ms,
                score_mean=res.summary["score_mean"],
                score_std=res.summary["score_std"],
                score_min=res.summary["score_min"],
                score_max=res.summary["score_max"],
                score_p95=res.summary["score_p95"],
                parameters=res.parameters,
                anomaly_row_ids=anom_ids,
                description=ALGORITHM_DESCRIPTIONS[algo],
                supervised_metrics=res.supervised_metrics,
                warnings=res.warnings,
            )
        )

    # Pairwise set agreement
    pairwise: list[PairwiseAgreement] = []
    sets = {e.algorithm: set(e.anomaly_row_ids) for e in entries}
    for i in range(len(algorithms)):
        for j in range(i + 1, len(algorithms)):
            a, b = algorithms[i], algorithms[j]
            sa, sb = sets[a], sets[b]
            shared = len(sa & sb)
            union = len(sa | sb)
            smaller = min(len(sa), len(sb))
            jaccard = round(shared / union, 4) if union > 0 else 1.0
            overlap = round((shared / smaller) * 100.0, 2) if smaller > 0 else 0.0
            pairwise.append(
                PairwiseAgreement(
                    model_a=a,
                    model_b=b,
                    model_a_label=ALGORITHM_LABELS[a],
                    model_b_label=ALGORITHM_LABELS[b],
                    shared_anomalies=shared,
                    union_anomalies=union,
                    jaccard_index=jaccard,
                    overlap_pct_of_smaller=overlap,
                )
            )

    base = results[0]
    vote_counts: dict[int, list[str]] = {}
    for entry in entries:
        for rid in entry.anomaly_row_ids:
            vote_counts.setdefault(rid, []).append(entry.algorithm)

    by_row = {obs.row_id: obs for obs in base.observations}
    consensus_rows: list[dict[str, Any]] = []
    consensus_ids: list[int] = []
    only_one = 0
    two_models = 0
    all_three = 0

    for rid, flagged_by in sorted(vote_counts.items(), key=lambda item: (-len(item[1]), item[0])):
        cnt = len(flagged_by)
        if cnt == 1:
            only_one += 1
        elif cnt == 2:
            two_models += 1
            consensus_ids.append(rid)
        elif cnt == 3:
            all_three += 1
            consensus_ids.append(rid)
        obs = by_row[rid]
        consensus_rows.append(
            {
                "row_id": rid,
                "original_index": obs.original_index,
                "timestamp": obs.timestamp,
                "models_flagged": flagged_by,
                "vote_count": cnt,
                "top_deviating_features": obs.top_deviating_features,
                "scores": {
                    e.algorithm: next((o.anomaly_score for o in r.observations if o.row_id == rid), 0.0)
                    for e, r in zip(entries, results)
                },
            }
        )

    ground_truth_available = bool(base.ground_truth_available)
    if ground_truth_available:
        evaluation_note = (
            f"Ground-truth label column '{base.label_column}' is present; supervised classification metrics "
            "are computed directly from those labels alongside unsupervised agreement."
        )
    else:
        evaluation_note = (
            "No ground-truth labels are available for this dataset. Accuracy, precision, recall, and F1 are "
            "intentionally NOT reported. Compare models using anomaly counts, execution duration, score distribution, "
            "and pairwise Jaccard agreement."
        )

    return ModelComparisonResponse(
        comparison_id=generate_id("cmp"),
        dataset_id=base.dataset_id,
        dataset_name=base.dataset_name,
        is_demo=base.is_demo,
        created_at=_utc_now(),
        total_observations=base.summary["total_observations"],
        features=base.features,
        preprocessing=base.preprocessing,
        ground_truth_available=ground_truth_available,
        evaluation_note=evaluation_note,
        models=entries,
        pairwise_agreement=pairwise,
        consensus_anomaly_row_ids=sorted(consensus_ids),
        consensus_counts={
            "flagged_by_1": only_one,
            "flagged_by_2": two_models,
            "flagged_by_3": all_three,
            "total_unique_flagged": len(vote_counts),
        },
        consensus_observations=consensus_rows[:80],
    )
