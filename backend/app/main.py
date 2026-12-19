"""FastAPI application entrypoint and middleware configuration."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.routes import analysis, datasets, export
from app.services.storage_service import storage_service


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    # Ensure the clearly labelled synthetic demonstration dataset is ready on startup
    storage_service.ensure_demo_dataset()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "REST API for scientific dataset validation, statistical signal profiling, "
        "machine-learning anomaly detection (Isolation Forest, LOF, Z-Score), and report generation."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def safe_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Prevent leaking internal server paths or tracebacks to clients."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": f"Internal analysis error: {type(exc).__name__}"},
    )


@app.get("/api/health", tags=["System"])
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "aegis-api",
        "version": settings.APP_VERSION,
    }


app.include_router(datasets.router)
app.include_router(analysis.router)
app.include_router(export.router)
