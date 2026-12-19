import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArrowUpRight, Download, FileText, Info, SearchCode } from 'lucide-react';
import { useAegis } from '../context/AegisContext';
import { aegisApi } from '../services/api';
import { EmptyState } from '../components/EmptyState';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { CorrelationHeatmap } from '../components/CorrelationHeatmap';
import { formatChartTime, formatCompactTimestamp, formatNumber, triggerFileDownload } from '../utils/format';

export const ResultsPage: React.FC = () => {
  const navigate = useNavigate();
  const { analysis, loadDemoAndActivate, setAnalysisResult, pushToast } = useAegis();
  const [tsFeature, setTsFeature] = useState<string>('');
  const [scatterX, setScatterX] = useState<string>('');
  const [scatterY, setScatterY] = useState<string>('');
  const [distFeature, setDistFeature] = useState<string>('');
  const [exporting, setExporting] = useState<'csv' | 'csv_all' | 'pdf' | null>(null);
  const [runningDemo, setRunningDemo] = useState(false);

  const activeTsFeature = useMemo(() => {
    if (!analysis) return '';
    return tsFeature && analysis.features.includes(tsFeature) ? tsFeature : analysis.features[0] || '';
  }, [analysis, tsFeature]);

  const activeScatterX = useMemo(() => {
    if (!analysis) return '';
    return scatterX && analysis.features.includes(scatterX) ? scatterX : analysis.features[0] || '';
  }, [analysis, scatterX]);

  const activeScatterY = useMemo(() => {
    if (!analysis) return '';
    if (scatterY && analysis.features.includes(scatterY)) return scatterY;
    return analysis.features[1] || analysis.features[0] || '';
  }, [analysis, scatterY]);

  const activeDistFeature = useMemo(() => {
    if (!analysis) return '';
    return distFeature && analysis.features.includes(distFeature) ? distFeature : analysis.features[0] || '';
  }, [analysis, distFeature]);

  const timeSeriesData = useMemo(() => {
    if (!analysis || !activeTsFeature) return [];
    return analysis.observations.map((obs) => ({
      row_id: obs.row_id,
      xLabel: formatChartTime(obs.timestamp, obs.row_id),
      value: obs.numeric_values[activeTsFeature],
      anomaly_score: obs.anomaly_score,
      is_anomaly: obs.is_anomaly,
      timestamp: obs.timestamp,
    }));
  }, [analysis, activeTsFeature]);

  const scatterSplit = useMemo(() => {
    if (!analysis || !activeScatterX || !activeScatterY) return { normal: [], anomaly: [] };
    const normal: { x: number; y: number; row_id: number; score: number; ts: string | null }[] = [];
    const anomaly: { x: number; y: number; row_id: number; score: number; ts: string | null }[] = [];
    for (const obs of analysis.observations) {
      const pt = {
        x: obs.numeric_values[activeScatterX],
        y: obs.numeric_values[activeScatterY],
        row_id: obs.row_id,
        score: obs.anomaly_score,
        ts: obs.timestamp,
      };
      if (obs.is_anomaly) anomaly.push(pt);
      else normal.push(pt);
    }
    return { normal, anomaly };
  }, [analysis, activeScatterX, activeScatterY]);

  const handleExport = async (kind: 'csv' | 'csv_all' | 'pdf') => {
    if (!analysis) return;
    setExporting(kind);
    try {
      if (kind === 'pdf') {
        await triggerFileDownload(aegisApi.exportPdfUrl(analysis.analysis_id), `aegis_${analysis.analysis_id}.pdf`);
      } else {
        await triggerFileDownload(
          aegisApi.exportCsvUrl(analysis.analysis_id, kind === 'csv'),
          `aegis_${analysis.analysis_id}_${kind}.csv`,
        );
      }
      pushToast({
        kind: 'success',
        title: `${kind === 'pdf' ? 'PDF Report' : 'CSV Export'} downloaded`,
        message: `Generated from analysis ${analysis.analysis_id}.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Unable to generate report.',
      });
    } finally {
      setExporting(null);
    }
  };

  const handleRunDemoNow = async () => {
    setRunningDemo(true);
    try {
      const demo = await loadDemoAndActivate();
      const result = await aegisApi.runAnalysis({
        dataset_id: demo.dataset_id,
        features: demo.usable_numeric_columns,
        algorithm: 'isolation_forest',
        time_column: demo.time_columns[0] ?? null,
        label_column: null,
        imputation: 'median',
        scale_features: true,
        contamination: 0.04,
        n_estimators: 200,
        n_neighbors: 20,
        zscore_threshold: 3.0,
        random_seed: 42,
      });
      setAnalysisResult(result);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not run demo analysis',
        message: err instanceof Error ? err.message : 'Ensure the backend is running.',
      });
    } finally {
      setRunningDemo(false);
    }
  };

  if (!analysis) {
    return (
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <EmptyState
          eyebrow="Analysis Results"
          title="No Computed Results Yet"
          description="Run an anomaly detection analysis from the Workspace on an uploaded CSV or execute a live demonstration run on AEGIS’s synthetic scientific sensor dataset."
          actionLabel="Open Workspace"
          actionTo="/workspace"
          secondaryLabel="Run Synthetic Demo"
          onSecondary={handleRunDemoNow}
          loading={runningDemo}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
      {/* Header & Exports */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-aegis-border pb-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <span className="aegis-heading-eyebrow">Analysis Results</span>
            <ProvenanceBadge isDemo={analysis.is_demo} />
            <span className="font-mono text-[10px] text-aegis-muted border border-aegis-borderSoft px-2 py-0.5 bg-aegis-bg2">
              {analysis.analysis_id}
            </span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-aegis-ivory truncate">
            {analysis.dataset_name}
          </h1>
          <p className="font-mono text-xs text-aegis-muted mt-1.5">
            {analysis.algorithm_label} · {analysis.features.length} feature(s) · {formatCompactTimestamp(analysis.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExport('csv')}
            disabled={exporting !== null}
            className="aegis-btn-secondary text-[11px] py-2 px-3"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'csv' ? 'Exporting...' : 'Anomalies CSV'}
          </button>
          <button
            type="button"
            onClick={() => void handleExport('csv_all')}
            disabled={exporting !== null}
            className="aegis-btn-secondary text-[11px] py-2 px-3"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'csv_all' ? 'Exporting...' : 'Full CSV'}
          </button>
          <button
            type="button"
            onClick={() => void handleExport('pdf')}
            disabled={exporting !== null}
            className="aegis-btn-primary text-[11px] py-2 px-3.5"
          >
            <FileText className="w-3.5 h-3.5" />
            {exporting === 'pdf' ? 'Rendering PDF...' : 'PDF Report'}
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 border border-aegis-border bg-aegis-surface divide-y md:divide-y-0 md:divide-x divide-aegis-borderSoft">
        <div className="p-4">
          <span className="aegis-label block">Observations</span>
          <span className="font-mono text-2xl text-aegis-ivory mt-1 block">
            {analysis.summary.total_observations.toLocaleString()}
          </span>
        </div>
        <div className="p-4">
          <span className="aegis-label block">Detected Anomalies</span>
          <span className="font-mono text-2xl text-aegis-copper mt-1 block">
            {analysis.summary.anomaly_count.toLocaleString()}
          </span>
        </div>
        <div className="p-4">
          <span className="aegis-label block">Normal</span>
          <span className="font-mono text-2xl text-aegis-ivory mt-1 block">
            {analysis.summary.normal_count.toLocaleString()}
          </span>
        </div>
        <div className="p-4">
          <span className="aegis-label block">Anomaly Rate</span>
          <span className="font-mono text-2xl text-aegis-citron mt-1 block">
            {analysis.summary.anomaly_pct.toFixed(2)}%
          </span>
        </div>
        <div className="p-4">
          <span className="aegis-label block">Execution Time</span>
          <span className="font-mono text-2xl text-aegis-sand mt-1 block">
            {analysis.execution_time_ms.toFixed(1)}
            <span className="text-xs text-aegis-muted ml-1">ms</span>
          </span>
        </div>
        <div className="p-4">
          <span className="aegis-label block">P95 Score</span>
          <span className="font-mono text-2xl text-aegis-ivory mt-1 block">
            {analysis.summary.score_p95.toFixed(3)}
          </span>
        </div>
      </section>

      {/* Run metadata + features */}
      <div className="aegis-panel-subtle px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-aegis-muted">FEATURES:</span>
          {analysis.features.map((f) => (
            <span key={f} className="px-2 py-0.5 bg-aegis-surface border border-aegis-borderSoft text-aegis-sand">
              {f}
            </span>
          ))}
        </div>
        <Link to="/explorer" className="text-aegis-citron hover:underline inline-flex items-center gap-1">
          Open Anomaly Explorer <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Time-Series Chart */}
      <section className="aegis-panel p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading text-lg font-medium text-aegis-ivory">
              {analysis.time_column ? 'Time-Series Signal & Flagged Observations' : 'Sequential Signal & Flagged Observations'}
            </h2>
            <p className="text-xs text-aegis-muted font-mono mt-0.5">
              Copper markers indicate rows flagged by {analysis.algorithm_label}. Drag the lower brush handle to zoom.
            </p>
          </div>
          <select
            aria-label="Select time-series feature"
            value={activeTsFeature}
            onChange={(e) => setTsFeature(e.target.value)}
            className="aegis-select sm:w-56"
          >
            {analysis.features.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full h-[300px] sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeSeriesData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" />
              <XAxis
                dataKey="xLabel"
                stroke="#A3AAA2"
                tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                minTickGap={34}
              />
              <YAxis stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} width={58} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1D2220',
                  border: '1px solid #414943',
                  fontFamily: 'IBM Plex Mono',
                  fontSize: '11px',
                  color: '#F0EBDD',
                }}
                formatter={(val: unknown) => [formatNumber(Number(val), 4), activeTsFeature]}
                labelFormatter={(_label, payload) => {
                  const p = payload?.[0]?.payload as { row_id?: number; timestamp?: string | null; is_anomaly?: boolean; anomaly_score?: number } | undefined;
                  if (!p) return '';
                  return `Row #${p.row_id} ${p.timestamp ? `(${p.timestamp})` : ''} · ${p.is_anomaly ? 'ANOMALY' : 'normal'} · score ${p.anomaly_score?.toFixed(3)}`;
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#D8C9AD"
                strokeWidth={1.35}
                isAnimationActive={false}
                dot={(props) => {
                  const { cx, cy, payload, index } = props as {
                    cx?: number;
                    cy?: number;
                    payload?: { is_anomaly?: boolean };
                    index?: number;
                  };
                  if (!payload?.is_anomaly || cx === undefined || cy === undefined) {
                    return <g key={`empty-${index}`} />;
                  }
                  return (
                    <circle
                      key={`anom-${index}`}
                      cx={cx}
                      cy={cy}
                      r={4.2}
                      fill="#C47750"
                      stroke="#F0EBDD"
                      strokeWidth={1}
                    />
                  );
                }}
                activeDot={{ r: 5, fill: '#C5D66A', stroke: '#171A19', strokeWidth: 1.5 }}
              />
              <Brush dataKey="xLabel" height={22} stroke="#414943" fill="#171A19" travellerWidth={8} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Scatter + Score Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 aegis-panel p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-heading text-lg font-medium text-aegis-ivory">Feature Scatter Projection</h2>
              <p className="text-xs text-aegis-muted font-mono mt-0.5">Normal (sage) vs anomalous (copper)</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Scatter X axis"
                value={activeScatterX}
                onChange={(e) => setScatterX(e.target.value)}
                className="aegis-select w-36"
              >
                {analysis.features.map((f) => (
                  <option key={f} value={f}>
                    X: {f}
                  </option>
                ))}
              </select>
              <select
                aria-label="Scatter Y axis"
                value={activeScatterY}
                onChange={(e) => setScatterY(e.target.value)}
                className="aegis-select w-36"
              >
                {analysis.features.map((f) => (
                  <option key={f} value={f}>
                    Y: {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="w-full h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 14, left: 0, bottom: 10 }}>
                <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name={activeScatterX}
                  stroke="#A3AAA2"
                  tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name={activeScatterY}
                  stroke="#A3AAA2"
                  tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                  width={54}
                />
                <ZAxis range={[28, 70]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#414943' }}
                  contentStyle={{
                    backgroundColor: '#1D2220',
                    border: '1px solid #414943',
                    fontFamily: 'IBM Plex Mono',
                    fontSize: '11px',
                    color: '#F0EBDD',
                  }}
                  formatter={(value: unknown, name: string) => [formatNumber(Number(value), 3), name]}
                  labelFormatter={(_l, payload) => {
                    const p = payload?.[0]?.payload as { row_id?: number; score?: number } | undefined;
                    return p ? `Row #${p.row_id} · score ${p.score?.toFixed(3)}` : '';
                  }}
                />
                <Scatter name="Normal" data={scatterSplit.normal} fill="#7B887E" fillOpacity={0.55} isAnimationActive={false} />
                <Scatter name="Anomaly" data={scatterSplit.anomaly} fill="#C47750" shape="diamond" isAnimationActive={false} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 aegis-panel p-5">
          <div className="mb-4">
            <h2 className="font-heading text-lg font-medium text-aegis-ivory">Anomaly Score Distribution</h2>
            <p className="text-xs text-aegis-muted font-mono mt-0.5">Normalized [0, 1] — higher = more anomalous</p>
          </div>
          <div className="w-full h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysis.score_histogram} margin={{ top: 10, right: 10, left: 0, bottom: 18 }}>
                <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="bin_start"
                  tickFormatter={(v) => Number(v).toFixed(2)}
                  stroke="#A3AAA2"
                  tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                />
                <YAxis stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1D2220',
                    border: '1px solid #414943',
                    fontFamily: 'IBM Plex Mono',
                    fontSize: '11px',
                    color: '#F0EBDD',
                  }}
                />
                <Bar dataKey="normal_count" stackId="a" name="Normal" fill="#525C55" isAnimationActive={false} />
                <Bar dataKey="anomaly_count" stackId="a" name="Anomaly" fill="#C47750" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Feature Distribution + Correlation Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 aegis-panel p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-heading text-lg font-medium text-aegis-ivory">Feature Distribution</h2>
              <p className="text-xs text-aegis-muted font-mono mt-0.5">Histogram split by class</p>
            </div>
            <select
              aria-label="Distribution feature"
              value={activeDistFeature}
              onChange={(e) => setDistFeature(e.target.value)}
              className="aegis-select w-40"
            >
              {analysis.features.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analysis.feature_distributions[activeDistFeature] || []}
                margin={{ top: 8, right: 8, left: 0, bottom: 14 }}
              >
                <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="bin_start"
                  tickFormatter={(v) => Number(v).toFixed(1)}
                  stroke="#A3AAA2"
                  tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                />
                <YAxis stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1D2220',
                    border: '1px solid #414943',
                    fontFamily: 'IBM Plex Mono',
                    fontSize: '11px',
                    color: '#F0EBDD',
                  }}
                />
                <Bar dataKey="normal_count" stackId="f" name="Normal" fill="#637067" isAnimationActive={false} />
                <Bar dataKey="anomaly_count" stackId="f" name="Anomaly" isAnimationActive={false}>
                  {(analysis.feature_distributions[activeDistFeature] || []).map((_b, idx) => (
                    <Cell key={idx} fill="#C47750" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-7 aegis-panel p-5">
          <div className="mb-4">
            <h2 className="font-heading text-lg font-medium text-aegis-ivory">Pearson Correlation Matrix</h2>
            <p className="text-xs text-aegis-muted font-mono mt-0.5">Linear relationships across analyzed numerical features</p>
          </div>
          <CorrelationHeatmap matrix={analysis.correlation_matrix} />
        </section>
      </div>

      {/* Supervised or Honest Unsupervised Banner */}
      {analysis.ground_truth_available && analysis.supervised_metrics ? (
        <section className="aegis-panel p-5 border-aegis-citron/55">
          <h2 className="font-heading text-lg font-medium text-aegis-ivory mb-3">
            Supervised Evaluation (Ground Truth: <code className="font-mono text-aegis-citron">{analysis.supervised_metrics.label_column}</code>)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
            <div className="bg-aegis-bg2 border border-aegis-borderSoft p-3">
              <span className="aegis-label block">Accuracy</span>
              <span className="text-xl text-aegis-ivory">{analysis.supervised_metrics.accuracy.toFixed(4)}</span>
            </div>
            <div className="bg-aegis-bg2 border border-aegis-borderSoft p-3">
              <span className="aegis-label block">Precision</span>
              <span className="text-xl text-aegis-ivory">{analysis.supervised_metrics.precision.toFixed(4)}</span>
            </div>
            <div className="bg-aegis-bg2 border border-aegis-borderSoft p-3">
              <span className="aegis-label block">Recall</span>
              <span className="text-xl text-aegis-ivory">{analysis.supervised_metrics.recall.toFixed(4)}</span>
            </div>
            <div className="bg-aegis-bg2 border border-aegis-borderSoft p-3">
              <span className="aegis-label block">F1 Score</span>
              <span className="text-xl text-aegis-citron">{analysis.supervised_metrics.f1.toFixed(4)}</span>
            </div>
          </div>
        </section>
      ) : (
        <section className="border border-aegis-border bg-aegis-bg2 px-5 py-4 flex items-start gap-3">
          <Info className="w-4 h-4 text-aegis-citron shrink-0 mt-0.5" />
          <div className="text-xs text-aegis-muted leading-relaxed">
            <strong className="text-aegis-ivory font-medium">Unsupervised Run:</strong> {analysis.unsupervised_note}{' '}
            <Link to="/models" className="text-aegis-citron hover:underline ml-1">
              Compare models in Model Lab →
            </Link>
          </div>
        </section>
      )}

      {/* Detected Anomalies Table */}
      <section className="aegis-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-aegis-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-medium text-aegis-ivory">
              Detected Anomalies ({analysis.anomalies.length})
            </h2>
            <p className="text-xs text-aegis-muted mt-0.5">
              Sorted by normalized anomaly score descending. Click any row to investigate feature-level deviations.
            </p>
          </div>
          <Link to="/explorer" className="aegis-btn-secondary text-[11px] py-1.5 px-3">
            <SearchCode className="w-3.5 h-3.5" />
            Full Explorer
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-aegis-bg2 border-b border-aegis-border text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                <th className="px-4 py-2.5">Row</th>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5 text-right">Norm. Score</th>
                <th className="px-4 py-2.5 text-right">Raw Score</th>
                <th className="px-4 py-2.5">Top Deviating (Descriptive)</th>
                {analysis.features.slice(0, 3).map((f) => (
                  <th key={f} className="px-4 py-2.5 text-right whitespace-nowrap">
                    {f}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aegis-borderSoft">
              {analysis.anomalies.slice(0, 25).map((obs) => (
                <tr
                  key={obs.row_id}
                  onClick={() => navigate(`/explorer?row=${obs.row_id}`)}
                  className="aegis-row-hover cursor-pointer transition-colors"
                >
                  <td className="px-4 py-2.5 text-aegis-copper font-medium">#{obs.row_id}</td>
                  <td className="px-4 py-2.5 text-aegis-muted whitespace-nowrap">
                    {formatCompactTimestamp(obs.timestamp)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-aegis-ivory font-medium">
                    {obs.anomaly_score.toFixed(4)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-aegis-muted">{obs.raw_score.toFixed(4)}</td>
                  <td className="px-4 py-2.5 text-aegis-sand whitespace-nowrap">
                    {obs.top_deviating_features.slice(0, 2).join(', ')}
                  </td>
                  {analysis.features.slice(0, 3).map((f) => (
                    <td key={f} className="px-4 py-2.5 text-right text-aegis-ivory/85">
                      {formatNumber(obs.numeric_values[f], 3)}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right text-aegis-citron">Inspect →</td>
                </tr>
              ))}
              {analysis.anomalies.length === 0 && (
                <tr>
                  <td colSpan={6 + Math.min(3, analysis.features.length)} className="px-4 py-8 text-center text-aegis-muted">
                    No observations exceeded the anomaly threshold for this run.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
