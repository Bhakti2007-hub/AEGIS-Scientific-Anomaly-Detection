"""Downloadable CSV and PDF report export routes."""

from __future__ import annotations

from fastapi import APIRouter, Query
from fastapi.responses import Response

from app.services.report_service import build_csv_export, build_pdf_report
from app.services.storage_service import storage_service

router = APIRouter(prefix="/api/export", tags=["Export"])


@router.get("/{analysis_id}/csv")
def export_csv(
    analysis_id: str,
    anomalies_only: bool = Query(default=False),
) -> Response:
    """Download computed analysis results as a UTF-8 CSV file."""
    analysis = storage_service.get_analysis_result(analysis_id)
    csv_bytes = build_csv_export(analysis, anomalies_only=anomalies_only)
    suffix = "anomalies" if anomalies_only else "full"
    filename = f"aegis_{analysis_id}_{suffix}.csv"
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{analysis_id}/pdf")
def export_pdf(analysis_id: str) -> Response:
    """Download a formatted PDF report with computed charts and summaries."""
    analysis = storage_service.get_analysis_result(analysis_id)
    pdf_bytes = build_pdf_report(analysis)
    filename = f"aegis_{analysis_id}_report.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
