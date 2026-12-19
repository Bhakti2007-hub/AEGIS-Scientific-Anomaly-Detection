import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FlaskConical, Info, Play } from 'lucide-react';
import { useAegis } from '../context/AegisContext';
import { aegisApi } from '../services/api';
import { EmptyState } from '../components/EmptyState';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { ProcessingIndicator } from '../components/ProcessingIndicator';
import { shortAlgoLabel } from '../utils/format';

const ALGO_COLORS: Record<string, string> = {
  isolation_forest: '#C47750',
  local_outlier_factor: '#C5D66A',
  zscore: '#D8C9AD',
};

export const ModelLabPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    dataset,
    comparison,
    selectedFeatures,
    selectedTimeColumn,
    selectedLabelColumn,
    setComparisonResult,
    setAnalysisResult,
    loadDemoAndActivate,
    pushToast,
  } = useAegis();

  const [contamination, setContamination] = useState(0.04);
  const [nEstimators, setNEstimators] = useState(200);
  const [nNeighbors, setNNeighbors] = useState(20);
  const [zscoreThreshold, setZscoreThreshold] = useState(3.0);
  const [randomSeed, setRandomSeed] = useState(42);
  const [running, setRunning] = useState(false);

  const handleRunComparison = async (overrideDatasetId?: string, overrideFeatures?: string[], overrideTime?: string | null) => {
    const dsId = overrideDatasetId ?? dataset?.dataset_id;
    const feats = overrideFeatures ?? selectedFeatures;
    if (!dsId || feats.length === 0) {
      pushToast({ kind: 'warning', title: 'Select dataset and features', message: 'Load a dataset with at least one numeric feature.' });
      return;
    }
    setRunning(true);
    try {
      const res = await aegisApi.compareModels({
        dataset_id: dsId,
        features: feats,
        time_column: overrideTime !== undefined ? overrideTime : selectedTimeColumn,
        label_column: selectedLabelColumn,
        imputation: 'median',
        scale_features: true,
        contamination,
        n_estimators: nEstimators,
        n_neighbors: nNeighbors,
        zscore_threshold: zscoreThreshold,
        random_seed: randomSeed,
      });
      setComparisonResult(res);
      pushToast({
        kind: 'success',
        title: 'Model comparison complete',
        message: `Evaluated 3 algorithms across ${res.total_observations} observations.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Comparison failed',
        message: err instanceof Error ? err.message : 'Unable to execute comparison.',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleDemoCompare = async () => {
    try {
      const demo = await loadDemoAndActivate();
      await handleRunComparison(demo.dataset_id, demo.usable_numeric_columns, demo.time_columns[0] ?? null);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to load demo dataset',
        message: err instanceof Error ? err.message : 'Backend unavailable.',
      });
    }
  };

  const handleOpenModelResults = async (analysisId: string, rowId?: number) => {
    try {
      const full = await aegisApi.getAnalysis(analysisId);
      setAnalysisResult(full);
      navigate(rowId !== undefined ? `/explorer?row=${rowId}` : '/results');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not open model run',
        message: err instanceof Error ? err.message : 'Unexpected error.',
      });
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-aegis-border pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <span className="aegis-heading-eyebrow">
              <FlaskConical className="w-3.5 h-3.5" />
              Comparative Experimentation
            </span>
            {dataset && <ProvenanceBadge isDemo={dataset.is_demo} />}
          </div>
          <h1 className="font-heading text-3xl font-semibold text-aegis-ivory">Model Lab</h1>
          <p className="text-sm text-aegis-muted mt-1 max-w-2xl">
            Benchmark Isolation Forest, Local Outlier Factor, and the Z-Score baseline on the exact same preprocessed
            feature matrix. No supervised accuracy metrics are fabricated when ground-truth labels are absent.
          </p>
        </div>
      </header>

      {/* Configuration Bar */}
      <section className="aegis-panel p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="ml-contam" className="aegis-label">
                Contamination (IF / LOF)
              </label>
              <span className="font-mono text-xs text-aegis-ivory">{(contamination * 100).toFixed(1)}%</span>
            </div>
            <input
              id="ml-contam"
              type="range"
              min={0.01}
              max={0.25}
              step={0.005}
              value={contamination}
              onChange={(e) => setContamination(Number(e.target.value))}
              className="aegis-range my-2"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="ml-z" className="aegis-label">
                Z-Score Threshold
              </label>
              <span className="font-mono text-xs text-aegis-ivory">{zscoreThreshold.toFixed(1)}σ</span>
            </div>
            <input
              id="ml-z"
              type="range"
              min={1.5}
              max={6.0}
              step={0.1}
              value={zscoreThreshold}
              onChange={(e) => setZscoreThreshold(Number(e.target.value))}
              className="aegis-range my-2"
            />
          </div>

          <div>
            <label htmlFor="ml-trees" className="aegis-label block mb-1.5">
              IF Trees
            </label>
            <input
              id="ml-trees"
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
            <label htmlFor="ml-k" className="aegis-label block mb-1.5">
              LOF Neighbors (k)
            </label>
            <input
              id="ml-k"
              type="number"
              min={2}
              max={100}
              value={nNeighbors}
              onChange={(e) => setNNeighbors(Number(e.target.value) || 20)}
              className="aegis-input"
            />
          </div>

          <div>
            <label htmlFor="ml-seed" className="aegis-label block mb-1.5">
              Random Seed
            </label>
            <input
              id="ml-seed"
              type="number"
              min={0}
              max={999999}
              value={randomSeed}
              onChange={(e) => setRandomSeed(Number(e.target.value) || 0)}
              className="aegis-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-aegis-borderSoft">
          <p className="font-mono text-[11px] text-aegis-muted">
            {dataset
              ? `Active: ${dataset.display_name} (${selectedFeatures.length} selected features)`
              : 'No active dataset — click "Compare on Synthetic Demo" to start immediately.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {dataset ? (
              <button
                type="button"
                onClick={() => void handleRunComparison()}
                disabled={running || selectedFeatures.length === 0}
                className="aegis-btn-primary"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Benchmarking...' : 'Run 3-Model Comparison'}
              </button>
            ) : (
              <button type="button" onClick={handleDemoCompare} disabled={running} className="aegis-btn-citron">
                <Play className="w-3.5 h-3.5" />
                {running ? 'Benchmarking...' : 'Compare on Synthetic Demo'}
              </button>
            )}
          </div>
        </div>
      </section>

      {running && (
        <ProcessingIndicator
          label="Executing Isolation Forest, LOF, and Z-Score"
          detail="Running all three detectors on identical preprocessed inputs and computing pairwise Jaccard agreement…"
        />
      )}

      {!comparison && !running && (
        <EmptyState
          eyebrow="Model Lab"
          title="Ready to Compare Three Detectors"
          description="Execute the benchmark above to compare anomaly counts, measured runtime, score dispersion, pairwise overlap, and consensus anomalies across Isolation Forest, Local Outlier Factor, and Statistical Z-Score."
          actionLabel={dataset ? 'Run 3-Model Comparison' : 'Compare on Synthetic Demo'}
          onAction={dataset ? () => void handleRunComparison() : handleDemoCompare}
          loading={running}
        />
      )}

      {comparison && !running && (
        <>
          {/* Evaluation Honesty Banner */}
          <div className="border border-aegis-border bg-aegis-bg2 px-5 py-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-aegis-citron shrink-0 mt-0.5" />
            <p className="text-xs text-aegis-muted leading-relaxed">
              <strong className="text-aegis-ivory font-medium">
                {comparison.ground_truth_available ? 'Ground-Truth Evaluation Active:' : 'Honest Unsupervised Comparison:'}
              </strong>{' '}
              {comparison.evaluation_note}
            </p>
          </div>

          {/* 3 Model Summary Cards */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {comparison.models.map((m) => (
              <article
                key={m.algorithm}
                className="aegis-panel p-5 flex flex-col justify-between gap-4 border-t-2"
                style={{ borderTopColor: ALGO_COLORS[m.algorithm] }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-muted">
                      {shortAlgoLabel(m.algorithm)}
                    </span>
                    <span className="font-mono text-[11px] text-aegis-sand">{m.execution_time_ms.toFixed(2)} ms</span>
                  </div>
                  <h2 className="font-heading text-xl font-medium text-aegis-ivory mb-2">{m.algorithm_label}</h2>
                  <p className="text-xs text-aegis-muted leading-relaxed">{m.description}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-aegis-borderSoft font-mono">
                  <div>
                    <span className="aegis-label block">Flagged</span>
                    <span className="text-lg text-aegis-ivory">{m.anomaly_count}</span>
                  </div>
                  <div>
                    <span className="aegis-label block">Rate</span>
                    <span className="text-lg text-aegis-sand">{m.anomaly_pct.toFixed(2)}%</span>
                  </div>
                  <div>
                    <span className="aegis-label block">P95 Score</span>
                    <span className="text-lg text-aegis-ivory">{m.score_p95.toFixed(3)}</span>
                  </div>
                </div>

                {m.supervised_metrics && (
                  <div className="bg-aegis-bg2 border border-aegis-citron/35 p-3 font-mono text-[11px] grid grid-cols-2 gap-1.5">
                    <span>Precision: <strong className="text-aegis-ivory">{m.supervised_metrics.precision.toFixed(3)}</strong></span>
                    <span>Recall: <strong className="text-aegis-ivory">{m.supervised_metrics.recall.toFixed(3)}</strong></span>
                    <span>F1: <strong className="text-aegis-citron">{m.supervised_metrics.f1.toFixed(3)}</strong></span>
                    <span>Acc: <strong className="text-aegis-ivory">{m.supervised_metrics.accuracy.toFixed(3)}</strong></span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleOpenModelResults(m.analysis_id)}
                  className="aegis-btn-secondary w-full text-[11px] py-2"
                >
                  Inspect Full Results →
                </button>
              </article>
            ))}
          </section>

          {/* Charts: Anomaly Counts & Execution Duration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="aegis-panel p-5">
              <h3 className="font-heading text-lg font-medium text-aegis-ivory mb-1">Detected Anomaly Count</h3>
              <p className="font-mono text-xs text-aegis-muted mb-4">Out of {comparison.total_observations} analyzed rows</p>
              <div className="w-full h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparison.models} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="algorithm"
                      tickFormatter={shortAlgoLabel}
                      stroke="#A3AAA2"
                      tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    />
                    <YAxis stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} width={42} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1D2220',
                        border: '1px solid #414943',
                        fontFamily: 'IBM Plex Mono',
                        fontSize: '11px',
                        color: '#F0EBDD',
                      }}
                    />
                    <Bar dataKey="anomaly_count" name="Anomalies" isAnimationActive={false}>
                      {comparison.models.map((m) => (
                        <Cell key={m.algorithm} fill={ALGO_COLORS[m.algorithm]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="aegis-panel p-5">
              <h3 className="font-heading text-lg font-medium text-aegis-ivory mb-1">Execution Duration (ms)</h3>
              <p className="font-mono text-xs text-aegis-muted mb-4">Wall-clock model fit & scoring time measured server-side</p>
              <div className="w-full h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparison.models} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="algorithm"
                      tickFormatter={shortAlgoLabel}
                      stroke="#A3AAA2"
                      tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    />
                    <YAxis stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} width={48} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1D2220',
                        border: '1px solid #414943',
                        fontFamily: 'IBM Plex Mono',
                        fontSize: '11px',
                        color: '#F0EBDD',
                      }}
                      formatter={(val: unknown) => [`${Number(val).toFixed(2)} ms`, 'Duration']}
                    />
                    <Bar dataKey="execution_time_ms" name="Runtime (ms)" isAnimationActive={false}>
                      {comparison.models.map((m) => (
                        <Cell key={m.algorithm} fill={ALGO_COLORS[m.algorithm]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Pairwise Agreement & Consensus Counts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 aegis-panel overflow-hidden">
              <div className="px-5 py-3.5 border-b border-aegis-border bg-aegis-bg2">
                <h3 className="font-heading text-base font-medium text-aegis-ivory">Pairwise Model Agreement</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-aegis-bg2 border-b border-aegis-border text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                      <th className="px-4 py-2.5">Model Pair</th>
                      <th className="px-4 py-2.5 text-right">Shared</th>
                      <th className="px-4 py-2.5 text-right">Union</th>
                      <th className="px-4 py-2.5 text-right">Jaccard</th>
                      <th className="px-4 py-2.5 text-right">Overlap %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-aegis-borderSoft">
                    {comparison.pairwise_agreement.map((pa) => (
                      <tr key={`${pa.model_a}_${pa.model_b}`} className="aegis-row-hover">
                        <td className="px-4 py-2.5 text-aegis-ivory whitespace-nowrap">
                          {shortAlgoLabel(pa.model_a)} × {shortAlgoLabel(pa.model_b)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-aegis-citron">{pa.shared_anomalies}</td>
                        <td className="px-4 py-2.5 text-right text-aegis-muted">{pa.union_anomalies}</td>
                        <td className="px-4 py-2.5 text-right text-aegis-ivory">{pa.jaccard_index.toFixed(3)}</td>
                        <td className="px-4 py-2.5 text-right text-aegis-sand">
                          {pa.overlap_pct_of_smaller.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-5 aegis-panel p-5">
              <h3 className="font-heading text-base font-medium text-aegis-ivory mb-4">Consensus Vote Breakdown</h3>
              <div className="grid grid-cols-3 gap-3 font-mono text-center">
                <div className="bg-aegis-bg border border-aegis-borderSoft p-3.5">
                  <span className="text-[10px] uppercase text-aegis-muted block">3 / 3 Models</span>
                  <span className="text-2xl text-aegis-copper mt-1 block">
                    {comparison.consensus_counts.flagged_by_3}
                  </span>
                </div>
                <div className="bg-aegis-bg border border-aegis-borderSoft p-3.5">
                  <span className="text-[10px] uppercase text-aegis-muted block">2 / 3 Models</span>
                  <span className="text-2xl text-aegis-citron mt-1 block">
                    {comparison.consensus_counts.flagged_by_2}
                  </span>
                </div>
                <div className="bg-aegis-bg border border-aegis-borderSoft p-3.5">
                  <span className="text-[10px] uppercase text-aegis-muted block">1 / 3 Only</span>
                  <span className="text-2xl text-aegis-sand mt-1 block">
                    {comparison.consensus_counts.flagged_by_1}
                  </span>
                </div>
              </div>
              <p className="text-xs text-aegis-muted mt-4 leading-relaxed">
                Observations flagged by all three distinct detection families (tree-based isolation, local density, and
                univariate Gaussian tail) represent the strongest unsupervised consensus candidates for immediate
                domain inspection.
              </p>
            </section>
          </div>

          {/* Consensus Table */}
          <section className="aegis-panel overflow-hidden">
            <div className="px-5 py-3.5 border-b border-aegis-border bg-aegis-bg2">
              <h3 className="font-heading text-base font-medium text-aegis-ivory">
                Consensus Observations (Sorted by Model Vote Count)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="bg-aegis-bg2 border-b border-aegis-border text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                    <th className="px-4 py-2.5">Row</th>
                    <th className="px-4 py-2.5">Votes</th>
                    <th className="px-4 py-2.5">Flagged By</th>
                    <th className="px-4 py-2.5 text-right">IF Score</th>
                    <th className="px-4 py-2.5 text-right">LOF Score</th>
                    <th className="px-4 py-2.5 text-right">Z Score</th>
                    <th className="px-4 py-2.5 text-right">Explore</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aegis-borderSoft">
                  {comparison.consensus_observations.slice(0, 25).map((row) => (
                    <tr key={row.row_id} className="aegis-row-hover">
                      <td className="px-4 py-2.5 text-aegis-ivory font-medium">#{row.row_id}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-1.5 py-0.5 border text-[10px] ${
                            row.vote_count === 3
                              ? 'border-aegis-copper text-aegis-copper bg-aegis-copper/15'
                              : row.vote_count === 2
                                ? 'border-aegis-citron/60 text-aegis-citron bg-aegis-citron/10'
                                : 'border-aegis-border text-aegis-muted'
                          }`}
                        >
                          {row.vote_count}/3
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-aegis-sand whitespace-nowrap">
                        {row.models_flagged.map(shortAlgoLabel).join(' · ')}
                      </td>
                      <td className="px-4 py-2.5 text-right text-aegis-ivory">
                        {row.scores.isolation_forest?.toFixed(3) ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-aegis-ivory">
                        {row.scores.local_outlier_factor?.toFixed(3) ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-aegis-ivory">
                        {row.scores.zscore?.toFixed(3) ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleOpenModelResults(comparison.models[0].analysis_id, row.row_id)}
                          className="text-aegis-citron hover:underline"
                        >
                          Inspect →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
