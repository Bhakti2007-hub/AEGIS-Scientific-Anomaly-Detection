"""End-to-end API integration tests including upload, analysis, explorer, and exports."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_demo_end_to_end_analysis_and_exports() -> None:
    demo_resp = client.post("/api/datasets/demo")
    assert demo_resp.status_code == 200
    demo = demo_resp.json()
    assert demo["is_demo"] is True
    assert demo["data_source"] == "synthetic_demo"

    # Run analysis
    run_resp = client.post(
        "/api/analysis/run",
        json={
            "dataset_id": demo["dataset_id"],
            "features": ["temperature_c", "pressure_kpa", "humidity_pct", "vibration_mm_s"],
            "algorithm": "isolation_forest",
            "time_column": "timestamp",
            "imputation": "median",
            "contamination": 0.04,
            "random_seed": 42,
        },
    )
    assert run_resp.status_code == 200
    analysis = run_resp.json()
    analysis_id = analysis["analysis_id"]
    assert analysis["summary"]["anomaly_count"] > 0

    # Explorer filter query
    q_resp = client.get(f"/api/analysis/{analysis_id}/anomalies?min_score=0.2&sort_by=score_desc")
    assert q_resp.status_code == 200
    assert q_resp.json()["total_matched"] >= 1

    # Anomaly detail
    top_row = q_resp.json()["items"][0]["row_id"]
    det_resp = client.get(f"/api/analysis/{analysis_id}/anomalies/{top_row}")
    assert det_resp.status_code == 200
    assert len(det_resp.json()["feature_deviations"]) == 4

    # CSV export
    csv_resp = client.get(f"/api/export/{analysis_id}/csv?anomalies_only=true")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "AEGIS" in csv_resp.text
    assert "SYNTHETIC" in csv_resp.text

    # PDF export
    pdf_resp = client.get(f"/api/export/{analysis_id}/pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")


def test_upload_validation_rejects_bad_extension() -> None:
    resp = client.post(
        "/api/datasets/upload",
        files={"file": ("notes.txt", b"hello,world\n1,2", "text/plain")},
    )
    assert resp.status_code == 400
