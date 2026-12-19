# AEGIS — Scientific Data Anomaly Intelligence

AEGIS is a full-stack scientific data monitoring and anomaly detection platform built with **FastAPI**, **scikit-learn**, **SciPy**, **pandas**, **ReportLab**, **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

It validates numerical CSV datasets, profiles missingness and schema constraints, executes reproducible anomaly detection pipelines, compares multiple unsupervised algorithms side by side, explains flagged rows strictly through descriptive statistics, and exports downloadable CSV tables and vector PDF reports.

---

## Key Features

- **CSV Ingestion & Validation**: Drag-and-drop upload with server-side validation for extension, size (25 MB limit), encoding fallback (`utf-8-sig`, `utf-8`, `latin-1`), empty files, non-numeric columns, constant zero-variance columns, timestamp detection, and missing-value summaries.
- **Synthetic Scientific Demo Dataset**: Built-in, deterministically generated 480-row multi-sensor stream (`backend/datasets/synthetic_atmospheric_sensor_telemetry.csv`) explicitly labelled as **synthetic demonstration data** throughout the UI and exported reports.
- **Three Detection Algorithms**:
  - **Isolation Forest** (`scikit-learn`) — tree-based multivariate ensemble
  - **Local Outlier Factor** (`scikit-learn`) — density-based neighborhood detector
  - **Statistical Z-Score Baseline** (`numpy`) — transparent univariate `max(|z|)` threshold detector
- **Reproducible Preprocessing**: Selectable imputation (`median`, `mean`, or `drop_rows`), optional `StandardScaler`, configurable `random_seed`, and full run metadata persisted per analysis ID.
- **Interactive Results Dashboard (`/results`)**:
  - KPI strip with measured server-side execution time
  - Interactive time-series line chart with copper anomaly markers and zoom brush
  - Feature scatter projection (selectable X/Y axes)
  - Anomaly score histogram & feature distribution histograms
  - Interactive Pearson correlation matrix heatmap
- **Anomaly Explorer (`/explorer`)**: Filter by minimum normalized score, search by row ID / timestamp / feature, sort, inspect complete original row records, and compare each observation against normal medians using robust Z-scores (MAD-scaled), IQR, and percentile rank — explicitly marked as **descriptive evidence, not causal conclusions**.
- **Model Lab (`/models`)**: Run all three models on identical preprocessed data, inspect anomaly counts, measured execution duration, pairwise Jaccard agreement, and consensus voting. **Never fabricates accuracy/precision/recall/F1** — supervised metrics are only computed when a real binary ground-truth label column is provided.
- **Downloadable Exports**: Full CSV, anomalies-only CSV, and multi-page PDF report with embedded Matplotlib charts generated from actual computed results.

---

## Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app, CORS, health check, router registration
│   │   ├── config.py                # Env-driven runtime configuration & safe paths
│   │   ├── models/schemas.py        # Pydantic v2 API contracts
│   │   ├── routes/
│   │   │   ├── datasets.py          # Upload, demo loader, schema profiling, preview
│   │   │   ├── analysis.py          # Run analysis, anomaly query/detail, model compare
│   │   │   └── export.py            # CSV & PDF report streaming
│   │   ├── services/
│   │   │   ├── storage_service.py   # UUID-safe disk registry & persistence
│   │   │   ├── data_service.py      # CSV parsing, validation, missingness & stats
│   │   │   ├── ml_service.py        # Preprocessing, IF/LOF/Z-score, descriptive deviations
│   │   │   └── report_service.py    # CSV serializer & ReportLab/Matplotlib PDF generator
│   │   └── utils/
│   │       ├── security.py          # Filename sanitization, ID & path containment
│   │       └── demo_generator.py    # Deterministic synthetic sensor telemetry generator
│   ├── datasets/                    # Generated synthetic demonstration dataset
│   ├── storage/                     # Ephemeral uploads & saved analysis JSON runs (gitignored)
│   ├── tests/                       # pytest unit & FastAPI integration tests
│   ├── app.py                       # Uvicorn launcher
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/              # Logo, Layout, Waveform canvas, Heatmap, EmptyState, Toasts
│   │   ├── context/AegisContext.tsx # Active dataset, analysis, comparison & session restore
│   │   ├── pages/                   # Landing, Workspace, Results, Explorer, Model Lab, Docs
│   │   ├── services/api.ts          # Typed REST API client
│   │   ├── types/aegis.ts           # TypeScript interfaces mirroring Pydantic schemas
│   │   ├── utils/format.ts          # Formatters & safe binary download helper
│   │   └── styles/index.css         # AEGIS dark scientific Tailwind design tokens
│   ├── package.json
│   ├── vite.config.ts               # Dev proxy (/api -> http://127.0.0.1:8000)
│   └── .env.example
├── docs/
│   ├── architecture.md
│   └── sample-dataset.md
└── README.md
```

---

## Local Setup & Running (VS Code PowerShell)

### 1. Backend (FastAPI + Python)

```powershell
cd backend
python -m pip install -r requirements.txt
python app.py
```

The API starts at `http://127.0.0.1:8001`. Interactive OpenAPI docs are available at `http://127.0.0.1:8001/docs`.

### 2. Frontend (React + Vite)

Open a **second** PowerShell terminal at the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8001`.

### 3. Run Automated Tests

```powershell
# Backend unit & API tests
cd backend
python -m pytest -v

# Frontend TypeScript check & production build
cd ..\frontend
npm run build
```

---

## Design Principles & Scientific Honesty

- **Clear Provenance**: Built-in demo telemetry is explicitly labelled `Synthetic Demo` in the navigation bar, workspace banner, CSV headers, and PDF cover page.
- **No Causal Overclaiming**: Isolation Forest, LOF, and Z-score identify statistical/geometric unusualness; feature-level robust Z-scores are strictly descriptive evidence.
- **No Fake Metrics**: When no binary ground-truth column is supplied, accuracy, precision, recall, and F1 are omitted in favor of unsupervised score distributions, execution latency, pairwise Jaccard agreement, and consensus voting.
- **Path & Filename Safety**: Uploaded filenames are never used on disk; files are stored strictly under UUID-keyed paths inside `backend/storage/uploads/` with path-traversal guards.

---

## Limitations & Future Improvements

- **Single-Node Storage**: Analysis history and uploaded CSVs use local JSON/file storage suited for portfolio/single-researcher usage; a multi-tenant deployment would migrate to PostgreSQL + object storage.
- **Tabular CSV Focus**: Currently accepts CSV up to 50,000 rows / 25 MB; adding Parquet, HDF5, or streaming ingestion is a natural next step.
- **Additional Models**: Future iterations can add Robust Mahalanobis Distance, One-Class SVM, seasonal decomposition (STL) residuals for periodic telemetry, and multivariate drift tracking.
