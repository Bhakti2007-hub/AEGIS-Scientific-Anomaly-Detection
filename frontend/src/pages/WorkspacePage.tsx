import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Play,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAegis } from '../context/AegisContext';
import { aegisApi } from '../services/api';
import { formatBytes, formatNumber } from '../utils/format';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { ProcessingIndicator } from '../components/ProcessingIndicator';
import type {
  AlgorithmName,
  DatasetPreviewResponse,
  DatasetSummary,
  ImputationStrategy,
} from '../types/aegis';

export const WorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    dataset,
    selectedFeatures,
    selectedTimeColumn,
    selectedLabelColumn,
    setDatasetProfile,
    setAnalysisResult,
    setSelectedFeatures,
    setSelectedTimeColumn,
    setSelectedLabelColumn,
    loadDemoAndActivate,
    pushToast,
  } = useAegis();

  const [datasetsList, setDatasetsList] = useState<DatasetSummary[]>([]);
  const [preview, setPreview] = useState<DatasetPreviewResponse | null>(null);
  const [previewOffset, setPreviewOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingDataset, setLoadingDataset] = useState(false);
  const [runningAnalysis, setRunningAnalysis] = useState(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'schema' | 'stats'>('preview');

  // Algorithm & preprocessing config
  const [algorithm, setAlgorithm] = useState<AlgorithmName>('isolation_forest');
  const [imputation, setImputation] = useState<ImputationStrategy>('median');
  const [scaleFeatures, setScaleFeatures] = useState(true);
  const [contamination, setContamination] = useState(0.04);
  const [nEstimators, setNEstimators] = useState(200);
  const [nNeighbors, setNNeighbors] = useState(20);
  const [zscoreThreshold, setZscoreThreshold] = useState(3.0);
  const [randomSeed, setRandomSeed] = useState(42);

  const refreshList = useCallback(async () => {
    try {
      const list = await aegisApi.listDatasets();
      setDatasetsList(list);
    } catch {
      // Handled by global banner
    }
  }, []);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (!dataset) {
      setPreview(null);
      return;
    }
    let active = true;
    const fetchPreview = async () => {
      try {
        const res = await aegisApi.getDatasetPreview(dataset.dataset_id, previewOffset, 15);
        if (active) setPreview(res);
      } catch {
        // non-fatal
      }
    };
    void fetchPreview();
    return () => {
      active = false;
    };
  }, [dataset, previewOffset]);

  const handleLoadDemo = async () => {
    setLoadingDataset(true);
    setPreviewOffset(0);
    try {
      const profile = await loadDemoAndActivate();
      await refreshList();
      pushToast({
        kind: 'info',
        title: 'Synthetic demo dataset loaded',
        message: `${profile.row_count} rows × ${profile.column_count} columns ready for analysis.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to load demo dataset',
        message: err instanceof Error ? err.message : 'Unexpected error.',
      });
    } finally {
      setLoadingDataset(false);
    }
  };

  const handleSelectExisting = async (datasetId: string) => {
    setLoadingDataset(true);
    setPreviewOffset(0);
    try {
      const profile = await aegisApi.getDatasetProfile(datasetId);
      setDatasetProfile(profile);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not load dataset',
        message: err instanceof Error ? err.message : 'Unexpected error.',
      });
    } finally {
      setLoadingDataset(false);
    }
  };

  const handleDeleteDataset = async (datasetId: string, name: string) => {
    try {
      await aegisApi.deleteDataset(datasetId);
      pushToast({ kind: 'info', title: 'Dataset removed', message: name });
      await refreshList();
      if (dataset?.dataset_id === datasetId) {
        await handleLoadDemo();
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Unexpected error.',
      });
    }
  };

  const processUploadFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      pushToast({
        kind: 'error',
        title: 'Unsupported file format',
        message: 'Please upload a valid CSV (.csv) file.',
      });
      return;
    }
    if (file.size === 0) {
      pushToast({ kind: 'error', title: 'Empty file', message: 'The selected CSV file is 0 bytes.' });
      return;
    }
    setLoadingDataset(true);
    setPreviewOffset(0);
    try {
      const profile = await aegisApi.uploadDataset(file);
      setDatasetProfile(profile);
      await refreshList();
      pushToast({
        kind: 'success',
        title: 'CSV validated & loaded',
        message: `${profile.display_name} (${profile.row_count.toLocaleString()} rows, ${profile.usable_numeric_columns.length} usable numeric features).`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Upload validation failed',
        message: err instanceof Error ? err.message : 'Could not parse CSV.',
      });
    } finally {
      setLoadingDataset(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleFeature = (feat: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat],
    );
  };

  const handleRunAnalysis = async () => {
    if (!dataset) {
      pushToast({ kind: 'warning', title: 'No dataset active', message: 'Upload a CSV or load the synthetic demo first.' });
      return;
    }
    if (selectedFeatures.length === 0) {
      pushToast({ kind: 'warning', title: 'Select features', message: 'Choose at least one numeric feature to analyze.' });
      return;
    }
    setRunningAnalysis(true);
    try {
      const result = await aegisApi.runAnalysis({
        dataset_id: dataset.dataset_id,
        features: selectedFeatures,
        algorithm,
        time_column: selectedTimeColumn,
        label_column: selectedLabelColumn,
        imputation,
        scale_features: scaleFeatures,
        contamination,
        n_estimators: nEstimators,
        n_neighbors: nNeighbors,
        zscore_threshold: zscoreThreshold,
        random_seed: randomSeed,
      });
      setAnalysisResult(result);
      pushToast({
        kind: 'success',
        title: 'Analysis complete',
        message: `${result.algorithm_label} detected ${result.summary.anomaly_count} anomalies in ${result.execution_time_ms.toFixed(1)} ms.`,
      });
      navigate('/results');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Analysis failed',
        message: err instanceof Error ? err.message : 'Execution error.',
      });
    } finally {
      setRunningAnalysis(false);
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-aegis-border pb-6">
        <div>
          <p className="aegis-heading-eyebrow mb-2">
            <Database className="w-3.5 h-3.5" />
            Dataset Ingestion & Configuration
          </p>
          <h1 className="font-heading text-3xl font-semibold text-aegis-ivory">Analysis Workspace</h1>
          <p className="text-sm text-aegis-muted mt-1.5 max-w-2xl">
            Upload a CSV dataset or load the synthetic scientific sensor stream. Validate columns, inspect missingness,
            select numerical features, and execute reproducible anomaly detection.
          </p>
        </div>
        {dataset && (
          <div className="flex items-center gap-2.5 shrink-0">
            <ProvenanceBadge isDemo={dataset.is_demo} />
            <span className="font-mono text-[11px] text-aegis-muted border border-aegis-borderSoft px-2.5 py-1 bg-aegis-bg2">
              {dataset.dataset_id}
            </span>
          </div>
        )}
      </header>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upload + Dataset library */}
        <section className="lg:col-span-4 space-y-5">
          {/* Upload dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processUploadFile(file);
            }}
            className={`aegis-panel p-6 transition-colors border-dashed ${
              isDragging ? 'border-aegis-copper bg-aegis-copper/10' : 'border-aegis-border'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processUploadFile(file);
              }}
            />
            <div className="flex items-center justify-between mb-3">
              <span className="aegis-label">Upload Dataset (CSV)</span>
              <Upload className="w-4 h-4 text-aegis-copper" />
            </div>
            <p className="text-sm text-aegis-ivory font-medium mb-1">Drop a CSV file here or browse</p>
            <p className="text-xs text-aegis-muted leading-relaxed mb-4">
              Max 25 MB / 50,000 rows. Validated server-side for encoding, empty cells, non-numeric headers, and constant
              columns.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loadingDataset}
                className="aegis-btn-primary flex-1"
              >
                Select CSV
              </button>
              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={loadingDataset}
                className="aegis-btn-citron flex-1"
              >
                Load Synthetic Demo
              </button>
            </div>
          </div>

          {/* Available Datasets */}
          <div className="aegis-panel">
            <div className="px-4 py-3 border-b border-aegis-borderSoft flex items-center justify-between">
              <span className="aegis-label">Available Datasets ({datasetsList.length})</span>
            </div>
            <div className="divide-y divide-aegis-borderSoft max-h-[260px] overflow-y-auto">
              {datasetsList.length === 0 ? (
                <p className="p-4 text-xs text-aegis-muted font-mono">No datasets registered yet.</p>
              ) : (
                datasetsList.map((item) => {
                  const active = dataset?.dataset_id === item.dataset_id;
                  return (
                    <div
                      key={item.dataset_id}
                      className={`p-3.5 flex items-start justify-between gap-2 transition-colors ${
                        active ? 'bg-aegis-elevated/80 border-l-2 border-l-aegis-copper' : 'hover:bg-aegis-elevated/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectExisting(item.dataset_id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-xs font-medium text-aegis-ivory truncate">{item.display_name}</p>
                        <p className="font-mono text-[10px] text-aegis-muted mt-1">
                          {item.row_count.toLocaleString()} rows · {item.numeric_column_count} num ·{' '}
                          {formatBytes(item.file_size_bytes)}
                        </p>
                        {item.is_demo && (
                          <span className="inline-block font-mono text-[9px] uppercase tracking-[0.1em] text-aegis-citron mt-1">
                            Synthetic Demo
                          </span>
                        )}
                      </button>
                      {!item.is_demo && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteDataset(item.dataset_id, item.display_name)}
                          aria-label={`Delete ${item.display_name}`}
                          className="text-aegis-muted hover:text-aegis-copper p-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Model Configuration Panel */}
          <div className="aegis-panel p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-aegis-borderSoft pb-3">
              <span className="aegis-label flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-aegis-copper" />
                Detection Configuration
              </span>
            </div>

            <div>
              <label htmlFor="algo-select" className="aegis-label block mb-1.5">
                Algorithm
              </label>
              <select
                id="algo-select"
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value as AlgorithmName)}
                className="aegis-select"
              >
                <option value="isolation_forest">Isolation Forest (Multivariate)</option>
                <option value="local_outlier_factor">Local Outlier Factor (Density)</option>
                <option value="zscore">Statistical Z-Score Baseline</option>
              </select>
            </div>

            {/* Algorithm-specific controls */}
            {algorithm !== 'zscore' ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="contamination-range" className="aegis-label">
                    Contamination
                  </label>
                  <span className="font-mono text-xs text-aegis-ivory">{(contamination * 100).toFixed(1)}%</span>
                </div>
                <input
                  id="contamination-range"
                  type="range"
                  min={0.01}
                  max={0.25}
                  step={0.005}
                  value={contamination}
                  onChange={(e) => setContamination(Number(e.target.value))}
                  className="aegis-range"
                />
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="z-range" className="aegis-label">
                    Z-Score Threshold (|z|)
                  </label>
                  <span className="font-mono text-xs text-aegis-ivory">{zscoreThreshold.toFixed(1)}σ</span>
                </div>
                <input
                  id="z-range"
                  type="range"
                  min={1.5}
                  max={6.0}
                  step={0.1}
                  value={zscoreThreshold}
                  onChange={(e) => setZscoreThreshold(Number(e.target.value))}
                  className="aegis-range"
                />
              </div>
            )}

            {algorithm === 'isolation_forest' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="estimators-input" className="aegis-label block mb-1.5">
                    Trees
                  </label>
                  <input
                    id="estimators-input"
                    type="number"
                    min={25}
                    max={1000}
                    step={25}
                    value={nEstimators}
                    onChange={(e) => setNEstimators(Number(e.target.value) || 200)}
                    className="aegis-input"
                  />
                </div>
                <div>
                  <label htmlFor="seed-input" className="aegis-label block mb-1.5">
                    Random Seed
                  </label>
                  <input
                    id="seed-input"
                    type="number"
                    min={0}
                    max={999999}
                    value={randomSeed}
                    onChange={(e) => setRandomSeed(Number(e.target.value) || 0)}
                    className="aegis-input"
                  />
                </div>
              </div>
            )}

            {algorithm === 'local_outlier_factor' && (
              <div>
                <label htmlFor="neighbors-input" className="aegis-label block mb-1.5">
                  Neighbors (k)
                </label>
                <input
                  id="neighbors-input"
                  type="number"
                  min={2}
                  max={100}
                  value={nNeighbors}
                  onChange={(e) => setNNeighbors(Number(e.target.value) || 20)}
                  className="aegis-input"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-aegis-borderSoft">
              <div>
                <label htmlFor="imputation-select" className="aegis-label block mb-1.5">
                  Missing Values
                </label>
                <select
                  id="imputation-select"
                  value={imputation}
                  onChange={(e) => setImputation(e.target.value as ImputationStrategy)}
                  className="aegis-select"
                >
                  <option value="median">Median Imputation</option>
                  <option value="mean">Mean Imputation</option>
                  <option value="drop_rows">Drop Affected Rows</option>
                </select>
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex items-center gap-2 text-xs text-aegis-sand cursor-pointer select-none py-2">
                  <input
                    type="checkbox"
                    checked={scaleFeatures}
                    onChange={(e) => setScaleFeatures(e.target.checked)}
                    className="accent-aegis-copper w-3.5 h-3.5"
                  />
                  StandardScaler
                </label>
              </div>
            </div>

            {dataset && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="time-col-select" className="aegis-label block mb-1.5">
                    Time Axis (Optional)
                  </label>
                  <select
                    id="time-col-select"
                    value={selectedTimeColumn || ''}
                    onChange={(e) => setSelectedTimeColumn(e.target.value || null)}
                    className="aegis-select"
                  >
                    <option value="">Row index (none)</option>
                    {dataset.time_columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="label-col-select" className="aegis-label block mb-1.5">
                    Ground Truth (Opt.)
                  </label>
                  <select
                    id="label-col-select"
                    value={selectedLabelColumn || ''}
                    onChange={(e) => setSelectedLabelColumn(e.target.value || null)}
                    className="aegis-select"
                  >
                    <option value="">None (unsupervised)</option>
                    {dataset.label_candidate_columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={!dataset || selectedFeatures.length === 0 || runningAnalysis}
              className="aegis-btn-primary w-full py-3 mt-2"
            >
              <Play className="w-3.5 h-3.5" />
              {runningAnalysis ? 'Running Pipeline...' : 'Execute Anomaly Analysis'}
            </button>
          </div>
        </section>

        {/* Right: Active Dataset Profile, Features, Preview & Statistics */}
        <section className="lg:col-span-8 space-y-5 min-w-0">
          {(loadingDataset || runningAnalysis) && (
            <ProcessingIndicator
              label={runningAnalysis ? `Executing ${algorithm.replace(/_/g, ' ')}` : 'Validating CSV dataset'}
              detail={
                runningAnalysis
                  ? `Preprocessing ${selectedFeatures.length} selected feature(s) and computing scores…`
                  : 'Inspecting column types, missingness, zero-variance columns, and summary statistics…'
              }
            />
          )}

          {!dataset ? (
            <div className="aegis-panel aegis-grid-fine p-10 sm:p-14 text-center">
              <Database className="w-8 h-8 text-aegis-copper mx-auto mb-4" />
              <h2 className="font-heading text-2xl text-aegis-ivory mb-2">No Dataset Selected</h2>
              <p className="text-sm text-aegis-muted max-w-md mx-auto mb-6 leading-relaxed">
                Upload your own CSV telemetry file on the left, or load AEGIS’s documented synthetic multi-sensor stream
                to explore the complete validation and modeling workflow.
              </p>
              <button type="button" onClick={handleLoadDemo} className="aegis-btn-citron">
                Load Synthetic Scientific Demo
              </button>
            </div>
          ) : (
            <>
              {/* Dataset dimensions KPI strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-aegis-border bg-aegis-surface divide-y sm:divide-y-0 sm:divide-x divide-aegis-borderSoft">
                <div className="p-4">
                  <span className="aegis-label block">Observations</span>
                  <span className="font-mono text-2xl text-aegis-ivory mt-1 block">
                    {dataset.row_count.toLocaleString()}
                  </span>
                </div>
                <div className="p-4">
                  <span className="aegis-label block">Columns</span>
                  <span className="font-mono text-2xl text-aegis-ivory mt-1 block">{dataset.column_count}</span>
                </div>
                <div className="p-4">
                  <span className="aegis-label block">Usable Numeric</span>
                  <span className="font-mono text-2xl text-aegis-citron mt-1 block">
                    {dataset.usable_numeric_columns.length}
                  </span>
                </div>
                <div className="p-4">
                  <span className="aegis-label block">Missing Cells</span>
                  <span
                    className={`font-mono text-2xl mt-1 block ${
                      dataset.missing_cell_count > 0 ? 'text-aegis-copper' : 'text-aegis-ivory'
                    }`}
                  >
                    {dataset.missing_cell_count}{' '}
                    <span className="text-xs text-aegis-muted">({dataset.missing_cell_pct}%)</span>
                  </span>
                </div>
              </div>

              {dataset.notes && (
                <div className="border border-aegis-citron/40 bg-aegis-citron/5 px-4 py-3 text-xs text-aegis-sand leading-relaxed">
                  <span className="font-mono uppercase tracking-[0.1em] text-aegis-citron mr-2">Provenance:</span>
                  {dataset.notes}
                </div>
              )}

              {dataset.warnings.length > 0 && (
                <div className="border border-aegis-copper/45 bg-aegis-copper/10 px-4 py-3 space-y-1">
                  {dataset.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-aegis-sand flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-aegis-copper shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Numerical Feature Selection */}
              <div className="aegis-panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="aegis-label block">Feature Selection ({selectedFeatures.length} selected)</span>
                    <p className="text-xs text-aegis-muted mt-0.5">
                      Toggle which numerical columns are passed into the anomaly detection pipeline.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedFeatures(dataset.usable_numeric_columns)}
                      className="font-mono text-[10px] uppercase tracking-[0.1em] px-2.5 py-1 border border-aegis-border text-aegis-ivory hover:bg-aegis-elevated transition-colors"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFeatures([])}
                      className="font-mono text-[10px] uppercase tracking-[0.1em] px-2.5 py-1 border border-aegis-borderSoft text-aegis-muted hover:text-aegis-ivory transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {dataset.usable_numeric_columns.length === 0 ? (
                  <p className="text-xs text-aegis-copper font-mono py-3">
                    No usable non-constant numeric features found in this dataset.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {dataset.usable_numeric_columns.map((feat) => {
                      const checked = selectedFeatures.includes(feat);
                      return (
                        <button
                          key={feat}
                          type="button"
                          onClick={() => toggleFeature(feat)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 font-mono text-xs border transition-colors ${
                            checked
                              ? 'border-aegis-copper bg-aegis-copper/15 text-aegis-ivory'
                              : 'border-aegis-border bg-aegis-bg text-aegis-muted hover:border-aegis-sand'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 flex items-center justify-center border ${
                              checked ? 'border-aegis-copper bg-aegis-copper text-aegis-bg' : 'border-aegis-border'
                            }`}
                          >
                            {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          {feat}
                        </button>
                      );
                    })}
                  </div>
                )}

                {dataset.excluded_columns.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-aegis-borderSoft">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-aegis-muted block mb-1.5">
                      Excluded From Modeling
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {dataset.excluded_columns.map((ex) => (
                        <span
                          key={ex.column}
                          title={ex.reason}
                          className="font-mono text-[10px] px-2 py-0.5 border border-aegis-borderSoft bg-aegis-bg text-aegis-muted"
                        >
                          {ex.column}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Tabbed Data Preview / Missingness & Schema / Statistics */}
              <div className="aegis-panel overflow-hidden">
                <div className="flex items-center border-b border-aegis-border bg-aegis-bg2 overflow-x-auto">
                  {(
                    [
                      { id: 'preview', label: 'Data Preview' },
                      { id: 'schema', label: 'Schema & Missingness' },
                      { id: 'stats', label: 'Summary Statistics' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-3 font-mono text-[11px] uppercase tracking-[0.1em] border-b-2 whitespace-nowrap transition-colors ${
                        activeTab === tab.id
                          ? 'border-aegis-copper text-aegis-ivory bg-aegis-surface'
                          : 'border-transparent text-aegis-muted hover:text-aegis-ivory'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === 'preview' && preview && (
                  <div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs font-mono">
                        <thead>
                          <tr className="bg-aegis-bg2 border-b border-aegis-border">
                            <th className="px-3 py-2.5 text-aegis-muted font-normal sticky left-0 bg-aegis-bg2">#</th>
                            {preview.columns.map((col) => (
                              <th key={col} className="px-3 py-2.5 text-aegis-sand font-normal whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-aegis-borderSoft">
                          {preview.rows.map((row) => (
                            <tr key={String(row.__row_id)} className="aegis-row-hover">
                              <td className="px-3 py-2 text-aegis-muted sticky left-0 bg-aegis-surface">
                                {String(row.__row_id)}
                              </td>
                              {preview.columns.map((col) => {
                                const val = row[col];
                                const isNull = val === null || val === undefined || val === '';
                                return (
                                  <td
                                    key={col}
                                    className={`px-3 py-2 whitespace-nowrap ${
                                      isNull ? 'text-aegis-copper italic' : 'text-aegis-ivory/90'
                                    }`}
                                  >
                                    {isNull ? 'NaN' : String(val)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-2.5 border-t border-aegis-borderSoft flex items-center justify-between text-xs font-mono text-aegis-muted">
                      <span>
                        Rows {preview.offset}–{Math.min(preview.offset + preview.limit - 1, preview.total_rows - 1)} of{' '}
                        {preview.total_rows.toLocaleString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={previewOffset === 0}
                          onClick={() => setPreviewOffset((prev) => Math.max(0, prev - 15))}
                          className="p-1 border border-aegis-border hover:bg-aegis-elevated disabled:opacity-40"
                          aria-label="Previous rows"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={previewOffset + 15 >= preview.total_rows}
                          onClick={() => setPreviewOffset((prev) => prev + 15)}
                          className="p-1 border border-aegis-border hover:bg-aegis-elevated disabled:opacity-40"
                          aria-label="Next rows"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'schema' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-aegis-bg2 border-b border-aegis-border font-mono text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                          <th className="px-4 py-2.5">Column</th>
                          <th className="px-4 py-2.5">Kind</th>
                          <th className="px-4 py-2.5 text-right">Missing</th>
                          <th className="px-4 py-2.5 text-right">Unique</th>
                          <th className="px-4 py-2.5">Status / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-aegis-borderSoft">
                        {dataset.columns.map((col) => (
                          <tr key={col.name} className="aegis-row-hover">
                            <td className="px-4 py-2.5 font-mono text-aegis-ivory">{col.name}</td>
                            <td className="px-4 py-2.5 font-mono text-[11px] uppercase text-aegis-sand">{col.kind}</td>
                            <td
                              className={`px-4 py-2.5 font-mono text-right ${
                                col.missing_count > 0 ? 'text-aegis-copper' : 'text-aegis-muted'
                              }`}
                            >
                              {col.missing_count} ({col.missing_pct}%)
                            </td>
                            <td className="px-4 py-2.5 font-mono text-right text-aegis-muted">{col.unique_count}</td>
                            <td className="px-4 py-2.5 text-aegis-muted">
                              {col.is_usable_feature ? (
                                <span className="font-mono text-[10px] uppercase text-aegis-citron">
                                  Usable Feature
                                </span>
                              ) : (
                                col.exclusion_reason || 'Excluded'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeTab === 'stats' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs font-mono">
                      <thead>
                        <tr className="bg-aegis-bg2 border-b border-aegis-border text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                          <th className="px-4 py-2.5">Feature</th>
                          <th className="px-4 py-2.5 text-right">Mean</th>
                          <th className="px-4 py-2.5 text-right">Std</th>
                          <th className="px-4 py-2.5 text-right">Median</th>
                          <th className="px-4 py-2.5 text-right">IQR</th>
                          <th className="px-4 py-2.5 text-right">Min</th>
                          <th className="px-4 py-2.5 text-right">Max</th>
                          <th className="px-4 py-2.5 text-right">Skew</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-aegis-borderSoft">
                        {dataset.numeric_stats.map((st) => (
                          <tr key={st.column} className="aegis-row-hover">
                            <td className="px-4 py-2.5 text-aegis-ivory">{st.column}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-sand">{formatNumber(st.mean, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-muted">{formatNumber(st.std, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-ivory">{formatNumber(st.median, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-muted">{formatNumber(st.iqr, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-muted">{formatNumber(st.min, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-muted">{formatNumber(st.max, 3)}</td>
                            <td className="px-4 py-2.5 text-right text-aegis-muted">{formatNumber(st.skewness, 2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
