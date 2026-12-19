"""Dataset management, upload validation, profiling, and preview routes."""

from __future__ import annotations

from fastapi import APIRouter, File, Query, UploadFile, status

from app.config import settings
from app.models.schemas import DatasetPreviewResponse, DatasetProfile, DatasetSummary
from app.services.data_service import (
    load_dataframe,
    preview_dataframe,
    profile_dataframe,
    read_csv_bytes_safely,
    summarize_dataset,
)
from app.services.storage_service import storage_service
from app.utils.security import generate_id, validate_csv_filename

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])


@router.get("", response_model=list[DatasetSummary])
def list_datasets() -> list[DatasetSummary]:
    """List available datasets, including the clearly labelled synthetic demo."""
    records = storage_service.list_dataset_records()
    summaries: list[DatasetSummary] = []
    for record in records:
        try:
            path = storage_service.get_dataset_path(record["dataset_id"])
            df = load_dataframe(path)
            summaries.append(summarize_dataset(df, record))
        except Exception:
            # Skip any corrupt orphaned entry without breaking the listing
            continue
    return summaries


@router.post("/demo", response_model=DatasetProfile)
def load_demo_dataset() -> DatasetProfile:
    """Ensure the synthetic scientific sensor dataset exists and return its profile."""
    record = storage_service.ensure_demo_dataset(force_regenerate=False)
    path = storage_service.get_dataset_path(record["dataset_id"])
    df = load_dataframe(path)
    return profile_dataframe(df, record)


@router.post("/upload", response_model=DatasetProfile, status_code=status.HTTP_201_CREATED)
async def upload_dataset(file: UploadFile = File(...)) -> DatasetProfile:
    """Upload, validate, store safely by UUID, and profile a CSV dataset."""
    safe_original_name = validate_csv_filename(file.filename)
    raw_bytes = await file.read()

    # Validate parseability, size, non-empty content, and row limits before writing
    df = read_csv_bytes_safely(raw_bytes)

    dataset_id = generate_id("ds")
    display_name = safe_original_name[:-4] if safe_original_name.lower().endswith(".csv") else safe_original_name
    record = storage_service.register_uploaded_dataset(
        dataset_id=dataset_id,
        display_name=display_name,
        original_filename=safe_original_name,
        file_bytes=raw_bytes,
    )
    return profile_dataframe(df, record)


@router.get("/{dataset_id}", response_model=DatasetProfile)
def get_dataset_profile(dataset_id: str) -> DatasetProfile:
    """Return detailed schema, missingness, usability flags, and statistics."""
    record = storage_service.get_dataset_record(dataset_id)
    path = storage_service.get_dataset_path(dataset_id)
    df = load_dataframe(path)
    return profile_dataframe(df, record)


@router.get("/{dataset_id}/preview", response_model=DatasetPreviewResponse)
def get_dataset_preview(
    dataset_id: str,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=40, ge=1, le=settings.MAX_PREVIEW_ROWS),
) -> DatasetPreviewResponse:
    """Return a paginated preview of dataset rows."""
    path = storage_service.get_dataset_path(dataset_id)
    df = load_dataframe(path)
    return preview_dataframe(df, dataset_id=dataset_id, offset=offset, limit=limit)


@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dataset(dataset_id: str) -> None:
    """Delete a user-uploaded dataset (demo dataset is protected)."""
    storage_service.delete_dataset(dataset_id)
