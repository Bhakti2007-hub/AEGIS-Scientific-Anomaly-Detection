# AEGIS — System Architecture

## Overview

AEGIS (**Scientific Data Anomaly Intelligence**) is a full-stack scientific computing web application for validating, inspecting, analyzing, and reporting anomalies in numerical datasets.

```
┌─────────────────────────────────────────────────────────────┐
│                    React + Vite + TypeScript                │
│  Landing (/) │ Workspace (/workspace) │ Results (/results)  │
│  Explorer (/explorer) │ Model Lab (/models) │ Docs (/docs)  │
│              Tailwind CSS · Recharts · Lucide               │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST / JSON + Binary Export
                               │ (Vite proxy /api -> :8001)
┌──────────────────────────────▼──────────────────────────────┐
│                     FastAPI Backend (Python)                │
│  routes/datasets.py · routes/analysis.py · routes/export.py │
│  services/data_service.py · services/ml_service.py          │
│  services/report_service.py · models/schemas.py             │
│  utils/security.py · utils/demo_generator.py                │
└──────────────────────────────┬──────────────────────────────┘
                               │
     ┌─────────────────────────┼──────────────────────────┐
     ▼                         ▼                          ▼
pandas / numpy           scikit-learn / scipy       matplotlib / ReportLab
Data validation          Isolation Forest           PDF report figures
Preprocessing            Local Outlier Factor       & vector report layout
Statistics & corr.       Z-Score Baseline           CSV anomaly export
```

## Key Architectural Choices

1. **FastAPI over Flask**: Automatic OpenAPI documentation (`/docs`), strict Pydantic request/response validation, clean dependency isolation, and native binary streaming for CSV/PDF exports.
2. **File-safe Dataset Storage**: Uploaded filenames are never used as filesystem paths. Every dataset receives a UUID4 identifier (`ds_<12-hex>`) and is stored strictly under `backend/storage/uploads/<dataset_id>.csv`, while metadata and analysis runs are indexed in memory with JSON persistence in `backend/storage/results/`.
3. **Reproducible, Leakage-Free ML Pipeline**:
   - Non-numeric and constant columns are detected and excluded automatically before modeling.
   - Missing values are handled using an explicit, user-selectable strategy (`median`, `mean`, or `drop_rows`).
   - Imputation statistics and `StandardScaler` parameters are fit per analysis run on the active valid feature matrix only.
   - `random_state` is configurable and returned in every analysis payload alongside the exact hyperparameters.
   - Unsupervised anomaly scores are normalized consistently so higher score always means **more anomalous** across all three algorithms.
   - Feature-level deviations (robust z-score, percentile rank, difference from normal median/IQR) are explicitly labeled as **descriptive evidence**, never causal explanations.
4. **Honest Evaluation**: No supervised metrics (accuracy, precision, recall, F1) are fabricated. They are only computed if the user explicitly selects a binary ground-truth label column present in the dataset.
5. **Clear Data Provenance**: The built-in scientific sensor dataset is explicitly marked as `synthetic` (`is_demo: true`, `data_source: "synthetic_demo"`), with a subtle but unmistakable provenance badge throughout the UI and exported reports.

## API Endpoints

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| `GET` | `/api/health` | Service status and version info |
| `GET` | `/api/datasets` | List available datasets (including synthetic demo) |
| `POST` | `/api/datasets/upload` | Upload & validate a CSV file |
| `POST` | `/api/datasets/demo` | Ensure/reload the synthetic scientific sensor dataset |
| `GET` | `/api/datasets/{dataset_id}` | Dataset profile, column types, missingness, summary stats |
| `GET` | `/api/datasets/{dataset_id}/preview` | Paginated row preview |
| `DELETE` | `/api/datasets/{dataset_id}` | Remove an uploaded dataset |
| `POST` | `/api/analysis/run` | Execute Isolation Forest, LOF, or Z-Score analysis |
| `GET` | `/api/analysis/history` | List saved analysis runs |
| `GET` | `/api/analysis/{analysis_id}` | Full analysis result payload for charts & tables |
| `GET` | `/api/analysis/{analysis_id}/anomalies` | Filtered, sorted, searchable anomaly records |
| `GET` | `/api/analysis/{analysis_id}/anomalies/{row_id}` | Detailed descriptive comparison for a single row |
| `POST` | `/api/models/compare` | Run & compare Isolation Forest, LOF, and Z-Score |
| `GET` | `/api/export/{analysis_id}/csv` | Download CSV report of anomaly results |
| `GET` | `/api/export/{analysis_id}/pdf` | Download generated PDF analysis report |
