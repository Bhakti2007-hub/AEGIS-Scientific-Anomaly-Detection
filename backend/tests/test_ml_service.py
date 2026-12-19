"""Unit tests for preprocessing, ML algorithms, determinism, and honest evaluation."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest
from fastapi import HTTPException

from app.models.schemas import AnalysisRequest, ModelCompareRequest
from app.services.ml_service import compare_models, get_anomaly_detail, run_analysis
from app.services.storage_service import storage_service


def _ensure_demo() -> str:
    rec = storage_service.ensure_demo_dataset()
    return rec["dataset_id"]


def test_isolation_forest_reproducible_and_bounded_scores() -> None:
    ds_id = _ensure_demo()
    req = AnalysisRequest(
        dataset_id=ds_id,
        features=["temperature_c", "pressure_kpa", "humidity_pct", "magnetic_flux_ut", "vibration_mm_s", "spectral_drift_ppm"],
        algorithm="isolation_forest",
        time_column="timestamp",
        imputation="median",
        contamination=0.04,
        random_seed=42,
    )
    r1 = run_analysis(req, persist=False)
    r2 = run_analysis(req, persist=False)

    assert r1.summary["anomaly_count"] == r2.summary["anomaly_count"]
    assert [a.row_id for a in r1.anomalies] == [a.row_id for a in r2.anomalies]
    assert all(0.0 <= o.anomaly_score <= 1.0 for o in r1.observations)
    assert r1.ground_truth_available is False
    assert r1.supervised_metrics is None
    assert r1.execution_time_ms >= 0.0


def test_lof_and_zscore_detect_injected_synthetic_anomalies() -> None:
    ds_id = _ensure_demo()
    feats = ["temperature_c", "pressure_kpa", "humidity_pct", "magnetic_flux_ut", "vibration_mm_s", "spectral_drift_ppm"]

    z_res = run_analysis(
        AnalysisRequest(dataset_id=ds_id, features=feats, algorithm="zscore", zscore_threshold=3.0),
        persist=False,
    )
    lof_res = run_analysis(
        AnalysisRequest(dataset_id=ds_id, features=feats, algorithm="local_outlier_factor", n_neighbors=20, contamination=0.04),
        persist=False,
    )
    # Row 244 is a sharp vibration spike; Row 43 is a sharp thermal spike
    z_ids = {a.row_id for a in z_res.anomalies}
    lof_ids = {a.row_id for a in lof_res.anomalies}
    assert 244 in z_ids
    assert 43 in z_ids
    assert len(lof_ids) > 0


def test_model_comparison_returns_agreement_without_fake_accuracy() -> None:
    ds_id = _ensure_demo()
    cmp_res = compare_models(
        ModelCompareRequest(
            dataset_id=ds_id,
            features=["temperature_c", "pressure_kpa", "vibration_mm_s", "magnetic_flux_ut"],
            time_column="timestamp",
            contamination=0.04,
            random_seed=17,
        )
    )
    assert len(cmp_res.models) == 3
    assert len(cmp_res.pairwise_agreement) == 3
    assert cmp_res.ground_truth_available is False
    assert all(m.supervised_metrics is None for m in cmp_res.models)
    assert cmp_res.consensus_counts["total_unique_flagged"] > 0


def test_anomaly_detail_returns_descriptive_deviations() -> None:
    ds_id = _ensure_demo()
    res = run_analysis(
        AnalysisRequest(
            dataset_id=ds_id,
            features=["temperature_c", "vibration_mm_s", "pressure_kpa"],
            algorithm="zscore",
            zscore_threshold=3.0,
        ),
        persist=True,
    )
    top_row_id = res.anomalies[0].row_id
    detail = get_anomaly_detail(res.analysis_id, top_row_id)
    assert detail.observation.row_id == top_row_id
    assert len(detail.feature_deviations) == 3
    assert "causal" in detail.explanation_disclaimer.lower()


def test_labeled_dataset_computes_real_supervised_metrics() -> None:
    rng = np.random.default_rng(123)
    x1 = rng.normal(0, 1, 80)
    x2 = rng.normal(0, 1, 80)
    labels = np.zeros(80, dtype=int)
    # 4 obvious anomalies
    for idx in (10, 25, 50, 70):
        x1[idx] = 8.5
        x2[idx] = -8.0
        labels[idx] = 1
    df = pd.DataFrame({"x1": x1, "x2": x2, "is_anomaly": labels})
    csv_bytes = df.to_csv(index=False).encode("utf-8")
    rec = storage_service.register_uploaded_dataset(
        dataset_id="ds_labeled_test",
        display_name="Labeled Test",
        original_filename="labeled_test.csv",
        file_bytes=csv_bytes,
    )
    try:
        res = run_analysis(
            AnalysisRequest(
                dataset_id=rec["dataset_id"],
                features=["x1", "x2"],
                algorithm="zscore",
                label_column="is_anomaly",
                zscore_threshold=3.0,
            ),
            persist=False,
        )
        assert res.ground_truth_available is True
        assert res.supervised_metrics is not None
        assert res.supervised_metrics.precision == 1.0
        assert res.supervised_metrics.recall == 1.0
        assert res.supervised_metrics.f1 == 1.0
    finally:
        storage_service.delete_dataset(rec["dataset_id"])


def test_small_dataset_and_constant_feature_rejected() -> None:
    df = pd.DataFrame({"a": [1, 2, 3, 4], "b": [5, 5, 5, 5]})
    rec = storage_service.register_uploaded_dataset(
        dataset_id="ds_tiny_test",
        display_name="Tiny Test",
        original_filename="tiny.csv",
        file_bytes=df.to_csv(index=False).encode("utf-8"),
    )
    try:
        with pytest.raises(HTTPException) as exc:
            run_analysis(AnalysisRequest(dataset_id=rec["dataset_id"], features=["a", "b"]), persist=False)
        assert exc.value.status_code == 400
    finally:
        storage_service.delete_dataset(rec["dataset_id"])
