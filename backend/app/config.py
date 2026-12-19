"""Centralized runtime configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load backend/.env if present (never commit real secrets)
load_dotenv(BACKEND_DIR / ".env")

STORAGE_DIR = BACKEND_DIR / "storage"
UPLOADS_DIR = STORAGE_DIR / "uploads"
RESULTS_DIR = STORAGE_DIR / "results"
REPORTS_DIR = STORAGE_DIR / "reports"
DATASETS_DIR = BACKEND_DIR / "datasets"

for directory in (UPLOADS_DIR, RESULTS_DIR, REPORTS_DIR, DATASETS_DIR):
    directory.mkdir(parents=True, exist_ok=True)


class Settings:
    """Application settings with safe defaults."""

    APP_NAME: str = "AEGIS — Scientific Data Anomaly Intelligence"
    APP_VERSION: str = "1.0.0"
    ENV: str = os.getenv("AEGIS_ENV", "development")
    HOST: str = os.getenv("AEGIS_HOST", "127.0.0.1")
    PORT: int = int(os.getenv("AEGIS_PORT", "8001"))

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "AEGIS_CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip()
    ]

    MAX_UPLOAD_MB: int = int(os.getenv("AEGIS_MAX_UPLOAD_MB", "25"))
    MAX_UPLOAD_BYTES: int = MAX_UPLOAD_MB * 1024 * 1024
    MAX_ROWS: int = int(os.getenv("AEGIS_MAX_ROWS", "50000"))
    MAX_PREVIEW_ROWS: int = 200
    MIN_ANALYSIS_ROWS: int = 10
    DEMO_DATASET_ID: str = "ds_demo_telemetry"
    DEMO_FILENAME: str = "synthetic_atmospheric_sensor_telemetry.csv"
    DEMO_DISPLAY_NAME: str = "Synthetic Atmospheric & Reactor Sensor Telemetry"


settings = Settings()
