"""Anomaly analysis execution, anomaly explorer queries, and model comparison routes."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Query

from app.models.schemas import (
    AnalysisRequest,
    AnalysisResult,
    AnomalyDetailResponse,
    ModelCompareRequest,
    ModelComparisonResponse,
)
from app.services.ml_service import compare_models, get_anomaly_detail, run_analysis
from app.services.storage_service import storage_service

router = APIRouter(tags=["Analysis & Models"])


@router.post("/api/analysis/run", response_model=AnalysisResult)
def execute_analysis(request: AnalysisRequest) -> AnalysisResult:
    """Run anomaly detection on a dataset using the chosen model and hyperparameters."""
    return run_analysis(request, persist=True)


@router.get("/api/analysis/history")
def get_analysis_history(limit: int = Query(default=25, ge=1, le=100)) -> list[dict[str, Any]]:
    """Return lightweight metadata for recent saved analysis runs."""
    return storage_service.list_analyses(limit=limit)


@router.get("/api/analysis/{analysis_id}", response_model=AnalysisResult)
def get_analysis(analysis_id: str) -> dict[str, Any]:
    """Retrieve a previously executed analysis result."""
    return storage_service.get_analysis_result(analysis_id)


@router.get("/api/analysis/{analysis_id}/anomalies")
def query_anomalies(
    analysis_id: str,
    min_score: float = Query(default=0.0, ge=0.0, le=1.0),
    search: str = Query(default=""),
    include_normal: bool = Query(default=False),
    sort_by: Literal["score_desc", "score_asc", "row_asc", "row_desc"] = Query(default="score_desc"),
) -> dict[str, Any]:
    """Filter, search, and sort observations from an analysis run."""
    data = storage_service.get_analysis_result(analysis_id)
    records = data["observations"] if include_normal else data["anomalies"]

    filtered = [r for r in records if r["anomaly_score"] >= min_score]
    query = search.strip().lower()
    if query:
        filtered = [
            r
            for r in filtered
            if query in str(r["row_id"])
            or query in str(r["original_index"])
            or (r.get("timestamp") and query in r["timestamp"].lower())
            or any(query in f.lower() for f in r.get("top_deviating_features", []))
        ]

    if sort_by == "score_desc":
        filtered.sort(key=lambda r: r["anomaly_score"], reverse=True)
    elif sort_by == "score_asc":
        filtered.sort(key=lambda r: r["anomaly_score"])
    elif sort_by == "row_asc":
        filtered.sort(key=lambda r: r["row_id"])
    elif sort_by == "row_desc":
        filtered.sort(key=lambda r: r["row_id"], reverse=True)

    return {
        "analysis_id": analysis_id,
        "total_matched": len(filtered),
        "items": filtered,
    }


@router.get("/api/analysis/{analysis_id}/anomalies/{row_id}", response_model=AnomalyDetailResponse)
def anomaly_detail(analysis_id: str, row_id: int) -> AnomalyDetailResponse:
    """Return descriptive feature-level comparison for a single observation."""
    return get_anomaly_detail(analysis_id, row_id)


@router.post("/api/models/compare", response_model=ModelComparisonResponse)
def run_model_comparison(request: ModelCompareRequest) -> ModelComparisonResponse:
    """Compare Isolation Forest, LOF, and Z-Score on identical preprocessed features."""
    return compare_models(request)
