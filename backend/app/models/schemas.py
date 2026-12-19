"""Pydantic schemas defining the AEGIS REST API contract."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

AlgorithmName = Literal["isolation_forest", "local_outlier_factor", "zscore"]
ImputationStrategy = Literal["median", "mean", "drop_rows"]


class ColumnProfile(BaseModel):
    name: str
    dtype: str
    kind: Literal["numeric", "datetime", "categorical", "boolean", "constant"]
    missing_count: int
    missing_pct: float
    unique_count: int
    is_constant: bool
    is_usable_feature: bool
    is_time_candidate: bool = False
    is_binary_label_candidate: bool = False
    exclusion_reason: str | None = None
    sample_values: list[str] = Field(default_factory=list)


class NumericStats(BaseModel):
    column: str
    count: int
    missing_count: int
    mean: float
    std: float
    min: float
    q1: float
    median: float
    q3: float
    iqr: float
    max: float
    skewness: float | None = None


class DatasetSummary(BaseModel):
    dataset_id: str
    display_name: str
    original_filename: str
    data_source: Literal["uploaded", "synthetic_demo"]
    is_demo: bool
    row_count: int
    column_count: int
    numeric_column_count: int
    missing_cell_count: int
    missing_cell_pct: float
    file_size_bytes: int
    created_at: str
    notes: str | None = None


class DatasetProfile(DatasetSummary):
    columns: list[ColumnProfile]
    numeric_stats: list[NumericStats]
    time_columns: list[str]
    usable_numeric_columns: list[str]
    excluded_columns: list[dict[str, str]]
    label_candidate_columns: list[str]
    warnings: list[str] = Field(default_factory=list)


class DatasetPreviewResponse(BaseModel):
    dataset_id: str
    columns: list[str]
    rows: list[dict[str, Any]]
    total_rows: int
    offset: int
    limit: int


class AnalysisRequest(BaseModel):
    dataset_id: str = Field(..., min_length=4, max_length=64)
    features: list[str] = Field(..., min_length=1)
    algorithm: AlgorithmName = "isolation_forest"
    time_column: str | None = None
    label_column: str | None = None
    imputation: ImputationStrategy = "median"
    scale_features: bool = True
    contamination: float = Field(default=0.04, ge=0.005, le=0.45)
    n_estimators: int = Field(default=200, ge=25, le=1000)
    n_neighbors: int = Field(default=20, ge=2, le=100)
    zscore_threshold: float = Field(default=3.0, ge=1.0, le=10.0)
    random_seed: int = Field(default=42, ge=0, le=999999)


class FeatureDeviation(BaseModel):
    feature: str
    value: float
    normal_median: float
    normal_mean: float
    normal_iqr: float
    normal_std: float
    robust_zscore: float
    standard_zscore: float
    percentile_rank: float
    direction: Literal["above", "below", "within"]
    abs_deviation_magnitude: float


class ObservationRecord(BaseModel):
    row_id: int
    original_index: int
    timestamp: str | None = None
    is_anomaly: bool
    anomaly_score: float
    raw_score: float
    values: dict[str, Any]
    numeric_values: dict[str, float]
    top_deviating_features: list[str] = Field(default_factory=list)
    ground_truth_label: int | None = None


class HistogramBin(BaseModel):
    bin_start: float
    bin_end: float
    label: str
    normal_count: int
    anomaly_count: int
    total_count: int


class CorrelationMatrix(BaseModel):
    features: list[str]
    values: list[list[float]]


class SupervisedMetrics(BaseModel):
    label_column: str
    positive_count: int
    negative_count: int
    accuracy: float
    precision: float
    recall: float
    f1: float
    confusion_matrix: dict[str, int]
    note: str


class AnalysisResult(BaseModel):
    analysis_id: str
    dataset_id: str
    dataset_name: str
    data_source: Literal["uploaded", "synthetic_demo"]
    is_demo: bool
    created_at: str
    algorithm: AlgorithmName
    algorithm_label: str
    features: list[str]
    time_column: str | None = None
    label_column: str | None = None
    parameters: dict[str, Any]
    preprocessing: dict[str, Any]
    summary: dict[str, Any]
    execution_time_ms: float
    score_direction_note: str
    explanation_disclaimer: str
    score_histogram: list[HistogramBin]
    feature_distributions: dict[str, list[HistogramBin]]
    correlation_matrix: CorrelationMatrix
    feature_summary: list[NumericStats]
    observations: list[ObservationRecord]
    anomalies: list[ObservationRecord]
    warnings: list[str] = Field(default_factory=list)
    ground_truth_available: bool = False
    supervised_metrics: SupervisedMetrics | None = None
    unsupervised_note: str


class AnomalyDetailResponse(BaseModel):
    analysis_id: str
    dataset_name: str
    is_demo: bool
    algorithm: AlgorithmName
    algorithm_label: str
    observation: ObservationRecord
    feature_deviations: list[FeatureDeviation]
    normal_reference_count: int
    explanation_disclaimer: str
    descriptive_summary: str


class ModelCompareRequest(BaseModel):
    dataset_id: str = Field(..., min_length=4, max_length=64)
    features: list[str] = Field(..., min_length=1)
    time_column: str | None = None
    label_column: str | None = None
    imputation: ImputationStrategy = "median"
    scale_features: bool = True
    contamination: float = Field(default=0.04, ge=0.005, le=0.45)
    n_estimators: int = Field(default=200, ge=25, le=1000)
    n_neighbors: int = Field(default=20, ge=2, le=100)
    zscore_threshold: float = Field(default=3.0, ge=1.0, le=10.0)
    random_seed: int = Field(default=42, ge=0, le=999999)


class ModelComparisonEntry(BaseModel):
    algorithm: AlgorithmName
    algorithm_label: str
    analysis_id: str
    anomaly_count: int
    normal_count: int
    anomaly_pct: float
    execution_time_ms: float
    score_mean: float
    score_std: float
    score_min: float
    score_max: float
    score_p95: float
    parameters: dict[str, Any]
    anomaly_row_ids: list[int]
    description: str
    supervised_metrics: SupervisedMetrics | None = None
    warnings: list[str] = Field(default_factory=list)


class PairwiseAgreement(BaseModel):
    model_a: AlgorithmName
    model_b: AlgorithmName
    model_a_label: str
    model_b_label: str
    shared_anomalies: int
    union_anomalies: int
    jaccard_index: float
    overlap_pct_of_smaller: float


class ModelComparisonResponse(BaseModel):
    comparison_id: str
    dataset_id: str
    dataset_name: str
    is_demo: bool
    created_at: str
    total_observations: int
    features: list[str]
    preprocessing: dict[str, Any]
    ground_truth_available: bool
    evaluation_note: str
    models: list[ModelComparisonEntry]
    pairwise_agreement: list[PairwiseAgreement]
    consensus_anomaly_row_ids: list[int]
    consensus_counts: dict[str, int]
    consensus_observations: list[dict[str, Any]]
