export type AlgorithmName = 'isolation_forest' | 'local_outlier_factor' | 'zscore';
export type ImputationStrategy = 'median' | 'mean' | 'drop_rows';

export interface ColumnProfile {
  name: string;
  dtype: string;
  kind: 'numeric' | 'datetime' | 'categorical' | 'boolean' | 'constant';
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  is_constant: boolean;
  is_usable_feature: boolean;
  is_time_candidate: boolean;
  is_binary_label_candidate: boolean;
  exclusion_reason: string | null;
  sample_values: string[];
}

export interface NumericStats {
  column: string;
  count: number;
  missing_count: number;
  mean: number;
  std: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  iqr: number;
  max: number;
  skewness: number | null;
}

export interface DatasetSummary {
  dataset_id: string;
  display_name: string;
  original_filename: string;
  data_source: 'uploaded' | 'synthetic_demo';
  is_demo: boolean;
  row_count: number;
  column_count: number;
  numeric_column_count: number;
  missing_cell_count: number;
  missing_cell_pct: number;
  file_size_bytes: number;
  created_at: string;
  notes: string | null;
}

export interface DatasetProfile extends DatasetSummary {
  columns: ColumnProfile[];
  numeric_stats: NumericStats[];
  time_columns: string[];
  usable_numeric_columns: string[];
  excluded_columns: { column: string; reason: string }[];
  label_candidate_columns: string[];
  warnings: string[];
}

export interface DatasetPreviewResponse {
  dataset_id: string;
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  total_rows: number;
  offset: number;
  limit: number;
}

export interface AnalysisConfig {
  dataset_id: string;
  features: string[];
  algorithm: AlgorithmName;
  time_column: string | null;
  label_column: string | null;
  imputation: ImputationStrategy;
  scale_features: boolean;
  contamination: number;
  n_estimators: number;
  n_neighbors: number;
  zscore_threshold: number;
  random_seed: number;
}

export interface HistogramBin {
  bin_start: number;
  bin_end: number;
  label: string;
  normal_count: number;
  anomaly_count: number;
  total_count: number;
}

export interface CorrelationMatrix {
  features: string[];
  values: number[][];
}

export interface ObservationRecord {
  row_id: number;
  original_index: number;
  timestamp: string | null;
  is_anomaly: boolean;
  anomaly_score: number;
  raw_score: number;
  values: Record<string, string | number | boolean | null>;
  numeric_values: Record<string, number>;
  top_deviating_features: string[];
  ground_truth_label: number | null;
}

export interface SupervisedMetrics {
  label_column: string;
  positive_count: number;
  negative_count: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  confusion_matrix: { tp: number; fp: number; tn: number; fn: number };
  note: string;
}

export interface AnalysisSummaryStats {
  total_observations: number;
  anomaly_count: number;
  normal_count: number;
  anomaly_pct: number;
  score_mean: number;
  score_std: number;
  score_min: number;
  score_max: number;
  score_p95: number;
}

export interface AnalysisResult {
  analysis_id: string;
  dataset_id: string;
  dataset_name: string;
  data_source: 'uploaded' | 'synthetic_demo';
  is_demo: boolean;
  created_at: string;
  algorithm: AlgorithmName;
  algorithm_label: string;
  features: string[];
  time_column: string | null;
  label_column: string | null;
  parameters: Record<string, string | number | boolean>;
  preprocessing: {
    imputation_strategy: string;
    missing_cells_before: number;
    imputed_cells: number;
    dropped_rows: number;
    dropped_constant_features: string[];
    standard_scaler_applied: boolean;
    rows_analyzed: number;
    original_row_count: number;
  };
  summary: AnalysisSummaryStats;
  execution_time_ms: number;
  score_direction_note: string;
  explanation_disclaimer: string;
  score_histogram: HistogramBin[];
  feature_distributions: Record<string, HistogramBin[]>;
  correlation_matrix: CorrelationMatrix;
  feature_summary: NumericStats[];
  observations: ObservationRecord[];
  anomalies: ObservationRecord[];
  warnings: string[];
  ground_truth_available: boolean;
  supervised_metrics: SupervisedMetrics | null;
  unsupervised_note: string;
}

export interface FeatureDeviation {
  feature: string;
  value: number;
  normal_median: number;
  normal_mean: number;
  normal_iqr: number;
  normal_std: number;
  robust_zscore: number;
  standard_zscore: number;
  percentile_rank: number;
  direction: 'above' | 'below' | 'within';
  abs_deviation_magnitude: number;
}

export interface AnomalyDetailResponse {
  analysis_id: string;
  dataset_name: string;
  is_demo: boolean;
  algorithm: AlgorithmName;
  algorithm_label: string;
  observation: ObservationRecord;
  feature_deviations: FeatureDeviation[];
  normal_reference_count: number;
  explanation_disclaimer: string;
  descriptive_summary: string;
}

export interface ModelComparisonEntry {
  algorithm: AlgorithmName;
  algorithm_label: string;
  analysis_id: string;
  anomaly_count: number;
  normal_count: number;
  anomaly_pct: number;
  execution_time_ms: number;
  score_mean: number;
  score_std: number;
  score_min: number;
  score_max: number;
  score_p95: number;
  parameters: Record<string, string | number | boolean>;
  anomaly_row_ids: number[];
  description: string;
  supervised_metrics: SupervisedMetrics | null;
  warnings: string[];
}

export interface PairwiseAgreement {
  model_a: AlgorithmName;
  model_b: AlgorithmName;
  model_a_label: string;
  model_b_label: string;
  shared_anomalies: number;
  union_anomalies: number;
  jaccard_index: number;
  overlap_pct_of_smaller: number;
}

export interface ConsensusObservation {
  row_id: number;
  original_index: number;
  timestamp: string | null;
  models_flagged: AlgorithmName[];
  vote_count: number;
  top_deviating_features: string[];
  scores: Record<AlgorithmName, number>;
}

export interface ModelComparisonResponse {
  comparison_id: string;
  dataset_id: string;
  dataset_name: string;
  is_demo: boolean;
  created_at: string;
  total_observations: number;
  features: string[];
  preprocessing: Record<string, unknown>;
  ground_truth_available: boolean;
  evaluation_note: string;
  models: ModelComparisonEntry[];
  pairwise_agreement: PairwiseAgreement[];
  consensus_anomaly_row_ids: number[];
  consensus_counts: {
    flagged_by_1: number;
    flagged_by_2: number;
    flagged_by_3: number;
    total_unique_flagged: number;
  };
  consensus_observations: ConsensusObservation[];
}

export interface AnalysisHistoryItem {
  analysis_id: string;
  dataset_id: string;
  dataset_name: string;
  is_demo: boolean;
  algorithm: AlgorithmName;
  algorithm_label: string;
  created_at: string;
  total_observations: number;
  anomaly_count: number;
  anomaly_pct: number;
  execution_time_ms: number;
  features: string[];
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}
