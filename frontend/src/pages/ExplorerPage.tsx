import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Search, SearchCode } from 'lucide-react';
import { useAegis } from '../context/AegisContext';
import { aegisApi } from '../services/api';
import { EmptyState } from '../components/EmptyState';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { ProcessingIndicator } from '../components/ProcessingIndicator';
import { formatCompactTimestamp, formatNumber } from '../utils/format';
import type { AnomalyDetailResponse, ObservationRecord } from '../types/aegis';

export const ExplorerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { analysis, pushToast } = useAegis();

  const [minScore, setMinScore] = useState(0.0);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'score_desc' | 'score_asc' | 'row_asc' | 'row_desc'>('score_desc');
  const [includeNormal, setIncludeNormal] = useState(false);

  const [items, setItems] = useState<ObservationRecord[]>([]);
  const [selectedRowId, setSelectedRowId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AnomalyDetailResponse | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Sync URL ?row=<id> on first load
  useEffect(() => {
    const raw = searchParams.get('row');
    if (raw !== null && !Number.isNaN(Number(raw))) {
      setSelectedRowId(Number(raw));
    }
  }, [searchParams]);

  // Query backend filtered anomaly list
  useEffect(() => {
    if (!analysis) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingList(true);
      try {
        const res = await aegisApi.queryAnomalies(analysis.analysis_id, {
          min_score: minScore,
          search: searchQuery,
          include_normal: includeNormal,
          sort_by: sortBy,
        });
        if (!active) return;
        setItems(res.items);
        if (selectedRowId === null && res.items.length > 0) {
          setSelectedRowId(res.items[0].row_id);
        }
      } catch (err) {
        if (active) {
          pushToast({
            kind: 'error',
            title: 'Filter query failed',
            message: err instanceof Error ? err.message : 'Unable to query anomalies.',
          });
        }
      } finally {
        if (active) setLoadingList(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [analysis, minScore, searchQuery, includeNormal, sortBy, pushToast, selectedRowId]);

  // Fetch descriptive deviation details for selected row
  useEffect(() => {
    if (!analysis || selectedRowId === null) {
      setDetail(null);
      return;
    }
    let active = true;
    const loadDetail = async () => {
      setLoadingDetail(true);
      try {
        const res = await aegisApi.getAnomalyDetail(analysis.analysis_id, selectedRowId);
        if (active) setDetail(res);
      } catch {
        if (active) setDetail(null);
      } finally {
        if (active) setLoadingDetail(false);
      }
    };
    void loadDetail();
    return () => {
      active = false;
    };
  }, [analysis, selectedRowId]);

  const handleSelectRow = (rowId: number) => {
    setSelectedRowId(rowId);
    setSearchParams({ row: String(rowId) }, { replace: true });
  };

  if (!analysis) {
    return (
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <EmptyState
          eyebrow="Anomaly Explorer"
          title="No Analysis Loaded to Investigate"
          description="Execute an anomaly detection run in the Workspace first. Then return here to filter, search, and examine descriptive feature deviations for individual observations."
          actionLabel="Go to Workspace"
          actionTo="/workspace"
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-aegis-border pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <span className="aegis-heading-eyebrow">
              <SearchCode className="w-3.5 h-3.5" />
              Observation-Level Diagnostics
            </span>
            <ProvenanceBadge isDemo={analysis.is_demo} />
          </div>
          <h1 className="font-heading text-3xl font-semibold text-aegis-ivory">Anomaly Explorer</h1>
          <p className="text-sm text-aegis-muted mt-1">
            Investigating <span className="text-aegis-ivory">{analysis.dataset_name}</span> ({analysis.algorithm_label})
          </p>
        </div>
        <div className="font-mono text-xs text-aegis-muted border border-aegis-borderSoft px-3 py-1.5 bg-aegis-bg2">
          Showing {items.length} observation(s)
        </div>
      </header>

      {/* Filter Bar */}
      <section className="aegis-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4">
          <label htmlFor="explorer-search" className="aegis-label block mb-1.5">
            Search Row ID / Timestamp / Feature
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-aegis-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="explorer-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. 244, 03-02, vibration..."
              className="aegis-input pl-8"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="score-slider" className="aegis-label">
              Min Norm. Score
            </label>
            <span className="font-mono text-xs text-aegis-ivory">{minScore.toFixed(2)}</span>
          </div>
          <input
            id="score-slider"
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="aegis-range my-2"
          />
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="explorer-sort" className="aegis-label block mb-1.5">
            Sort Order
          </label>
          <select
            id="explorer-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="aegis-select"
          >
            <option value="score_desc">Anomaly Score (High → Low)</option>
            <option value="score_asc">Anomaly Score (Low → High)</option>
            <option value="row_asc">Row ID (Ascending)</option>
            <option value="row_desc">Row ID (Descending)</option>
          </select>
        </div>

        <div className="lg:col-span-2 flex items-center h-[36px]">
          <label className="flex items-center gap-2 text-xs text-aegis-sand cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeNormal}
              onChange={(e) => setIncludeNormal(e.target.checked)}
              className="accent-aegis-copper w-3.5 h-3.5"
            />
            Include Normal
          </label>
        </div>
      </section>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <section className="lg:col-span-4 aegis-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-aegis-border bg-aegis-bg2 flex items-center justify-between">
            <span className="aegis-label">Matched Observations</span>
            {loadingList && <span className="font-mono text-[10px] text-aegis-citron">Updating…</span>}
          </div>
          <div className="divide-y divide-aegis-borderSoft max-h-[600px] overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-6 text-xs text-aegis-muted font-mono text-center">
                No rows match the current filter criteria. Lower the minimum score or clear your search.
              </p>
            ) : (
              items.map((obs) => {
                const active = selectedRowId === obs.row_id;
                return (
                  <button
                    key={obs.row_id}
                    type="button"
                    onClick={() => handleSelectRow(obs.row_id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                      active
                        ? 'bg-aegis-elevated border-l-2 border-l-aegis-copper'
                        : 'hover:bg-aegis-elevated/40 border-l-2 border-l-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-aegis-ivory">Row #{obs.row_id}</span>
                        <span
                          className={`font-mono text-[9px] uppercase px-1.5 py-0.5 border ${
                            obs.is_anomaly
                              ? 'border-aegis-copper/60 text-aegis-copper bg-aegis-copper/10'
                              : 'border-aegis-border text-aegis-muted'
                          }`}
                        >
                          {obs.is_anomaly ? 'Anomaly' : 'Normal'}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-aegis-muted mt-1 truncate">
                        {formatCompactTimestamp(obs.timestamp)}
                      </p>
                      <p className="text-[11px] text-aegis-sand/90 mt-1 truncate">
                        {obs.top_deviating_features.slice(0, 2).join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-sm font-medium text-aegis-ivory block">
                        {obs.anomaly_score.toFixed(3)}
                      </span>
                      <span className="font-mono text-[9px] text-aegis-muted">SCORE</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Detail Panel */}
        <section className="lg:col-span-8 space-y-5 min-w-0">
          {loadingDetail && <ProcessingIndicator label="Computing descriptive feature deviations" />}

          {!loadingDetail && !detail && (
            <div className="aegis-panel p-10 text-center">
              <p className="font-mono text-xs text-aegis-muted">
                Select an observation on the left to inspect its values and statistical deviation profile.
              </p>
            </div>
          )}

          {!loadingDetail && detail && (
            <>
              {/* Observation header */}
              <div className="aegis-panel p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-aegis-borderSoft">
                  <div>
                    <div className="flex items-center gap-2.5 mb-1">
                      <h2 className="font-heading text-2xl font-medium text-aegis-ivory">
                        Observation #{detail.observation.row_id}
                      </h2>
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 border ${
                          detail.observation.is_anomaly
                            ? 'border-aegis-copper text-aegis-copper bg-aegis-copper/15'
                            : 'border-aegis-citron/60 text-aegis-citron bg-aegis-citron/10'
                        }`}
                      >
                        {detail.observation.is_anomaly ? 'Flagged Anomaly' : 'Normal Observation'}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-aegis-muted">
                      Original CSV index: {detail.observation.original_index} · Timestamp:{' '}
                      {detail.observation.timestamp || 'N/A'}
                    </p>
                  </div>
                  <div className="flex gap-4 font-mono text-right">
                    <div>
                      <span className="aegis-label block">Norm. Score</span>
                      <span className="text-xl text-aegis-copper">{detail.observation.anomaly_score.toFixed(4)}</span>
                    </div>
                    <div>
                      <span className="aegis-label block">Raw Score</span>
                      <span className="text-xl text-aegis-ivory">{detail.observation.raw_score.toFixed(4)}</span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-aegis-sand mt-4 leading-relaxed">{detail.descriptive_summary}</p>

                {/* Non-causal disclaimer */}
                <div className="mt-4 border border-aegis-copper/45 bg-aegis-copper/10 px-3.5 py-2.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-aegis-copper shrink-0 mt-0.5" />
                  <p className="text-xs text-aegis-ivory/90 leading-relaxed">
                    <strong className="font-mono uppercase text-[10px] tracking-[0.08em] text-aegis-copper mr-1.5">
                      Descriptive Evidence Only:
                    </strong>
                    {detail.explanation_disclaimer}
                  </p>
                </div>
              </div>

              {/* Robust Z-score deviation chart */}
              <div className="aegis-panel p-5">
                <div className="mb-4">
                  <h3 className="font-heading text-lg font-medium text-aegis-ivory">
                    Robust Z-Score Deviation vs. Normal Reference (n = {detail.normal_reference_count})
                  </h3>
                  <p className="font-mono text-xs text-aegis-muted mt-0.5">
                    Distance from normal median scaled by MAD (1.4826 × MAD). Dashed markers at ±2.0σ.
                  </p>
                </div>

                <div className="w-full h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={detail.feature_deviations}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                    >
                      <CartesianGrid stroke="#2F3632" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" stroke="#A3AAA2" tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} />
                      <YAxis
                        type="category"
                        dataKey="feature"
                        width={120}
                        stroke="#D8C9AD"
                        tick={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                      />
                      <ReferenceLine x={0} stroke="#A3AAA2" />
                      <ReferenceLine x={2} stroke="#C47750" strokeDasharray="3 3" />
                      <ReferenceLine x={-2} stroke="#C47750" strokeDasharray="3 3" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1D2220',
                          border: '1px solid #414943',
                          fontFamily: 'IBM Plex Mono',
                          fontSize: '11px',
                          color: '#F0EBDD',
                        }}
                        formatter={(val: unknown) => [`${Number(val) >= 0 ? '+' : ''}${Number(val).toFixed(3)}σ`, 'Robust Z']}
                      />
                      <Bar dataKey="robust_zscore" isAnimationActive={false}>
                        {detail.feature_deviations.map((fd) => (
                          <Cell
                            key={fd.feature}
                            fill={Math.abs(fd.robust_zscore) >= 2 ? '#C47750' : '#7B887E'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Feature comparison table */}
              <div className="aegis-panel overflow-hidden">
                <div className="px-5 py-3.5 border-b border-aegis-border bg-aegis-bg2">
                  <h3 className="font-heading text-base font-medium text-aegis-ivory">
                    Feature-by-Feature Context vs. Normal Observations
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-aegis-bg2 border-b border-aegis-border text-[10px] uppercase tracking-[0.08em] text-aegis-muted">
                        <th className="px-4 py-2.5">Feature</th>
                        <th className="px-4 py-2.5 text-right">Observed</th>
                        <th className="px-4 py-2.5 text-right">Normal Median</th>
                        <th className="px-4 py-2.5 text-right">Normal IQR</th>
                        <th className="px-4 py-2.5 text-right">Robust Z</th>
                        <th className="px-4 py-2.5 text-right">Percentile</th>
                        <th className="px-4 py-2.5">Position</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aegis-borderSoft">
                      {detail.feature_deviations.map((fd) => (
                        <tr key={fd.feature} className="aegis-row-hover">
                          <td className="px-4 py-2.5 text-aegis-ivory">{fd.feature}</td>
                          <td className="px-4 py-2.5 text-right text-aegis-ivory font-medium">
                            {formatNumber(fd.value, 4)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-aegis-muted">
                            {formatNumber(fd.normal_median, 4)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-aegis-muted">
                            {formatNumber(fd.normal_iqr, 4)}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-medium ${
                              Math.abs(fd.robust_zscore) >= 2 ? 'text-aegis-copper' : 'text-aegis-sand'
                            }`}
                          >
                            {fd.robust_zscore >= 0 ? '+' : ''}
                            {fd.robust_zscore.toFixed(2)}σ
                          </td>
                          <td className="px-4 py-2.5 text-right text-aegis-muted">{fd.percentile_rank.toFixed(1)}%</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`text-[10px] uppercase px-1.5 py-0.5 border ${
                                fd.direction === 'within'
                                  ? 'border-aegis-borderSoft text-aegis-muted'
                                  : 'border-aegis-copper/60 text-aegis-copper bg-aegis-copper/10'
                              }`}
                            >
                              {fd.direction}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Original Full Row Metadata */}
              <div className="aegis-panel p-5">
                <span className="aegis-label block mb-3">Complete Original Row Record</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs">
                  {Object.entries(detail.observation.values).map(([k, v]) => (
                    <div key={k} className="bg-aegis-bg border border-aegis-borderSoft px-3 py-2">
                      <span className="text-[10px] text-aegis-muted block truncate">{k}</span>
                      <span className="text-aegis-ivory mt-0.5 block truncate">{v === null ? 'NaN' : String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
