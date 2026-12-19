import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, BarChart3, ChevronRight, Layers, SearchCode } from 'lucide-react';
import { ScientificWaveform } from '../components/ScientificWaveform';
import { useAegis } from '../context/AegisContext';
import { aegisApi } from '../services/api';

const WORKFLOW_STEPS = [
  { id: '01', title: 'Ingest & Validate', desc: 'Upload CSV telemetry or load the labelled synthetic sensor stream. AEGIS checks types, missingness, and constant columns.' },
  { id: '02', title: 'Configure Features', desc: 'Select numerical channels, optional timestamp axis, imputation strategy, scaling, and reproducible random seed.' },
  { id: '03', title: 'Detect & Compare', desc: 'Execute Isolation Forest, Local Outlier Factor, or Z-score baseline. Compare counts, latency, and pairwise agreement.' },
  { id: '04', title: 'Investigate & Export', desc: 'Inspect observation-level feature deviations in Explorer and download CSV tables or vector PDF analysis reports.' },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { loadDemoAndActivate, setAnalysisResult, pushToast } = useAegis();
  const [launchingDemo, setLaunchingDemo] = useState(false);

  const handleRunQuickDemo = async () => {
    setLaunchingDemo(true);
    try {
      const demoProfile = await loadDemoAndActivate();
      const result = await aegisApi.runAnalysis({
        dataset_id: demoProfile.dataset_id,
        features: demoProfile.usable_numeric_columns,
        algorithm: 'isolation_forest',
        time_column: demoProfile.time_columns[0] ?? null,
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
      pushToast({
        kind: 'success',
        title: 'Synthetic demo analyzed',
        message: `Isolation Forest flagged ${result.summary.anomaly_count} anomalies across ${result.summary.total_observations} observations.`,
      });
      navigate('/results');
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Demo launch failed',
        message: err instanceof Error ? err.message : 'Ensure the backend server is running.',
      });
    } finally {
      setLaunchingDemo(false);
    }
  };

  return (
    <div className="w-full">
      {/* Asymmetric Editorial Hero */}
      <section className="relative border-b border-aegis-border/75 aegis-grid-surface overflow-hidden">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div>
              <p className="aegis-heading-eyebrow mb-5">
                <span className="inline-block w-6 h-[1px] bg-aegis-copper" />
                Scientific Data Anomaly Intelligence
              </p>
              <h1 className="font-heading text-4xl sm:text-5xl lg:text-[58px] font-semibold leading-[1.04] tracking-[-0.025em] text-aegis-ivory">
                Find the signal inside the noise.
              </h1>
              <p className="text-base sm:text-[17px] text-aegis-muted leading-relaxed mt-6 max-w-xl">
                AEGIS validates numerical datasets, isolates unusual observations with transparent machine learning and
                statistical baselines, and equips engineers to inspect abnormal patterns without black-box claims.
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/workspace" className="aegis-btn-primary">
                  Explore Workspace
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a href="#how-it-works" className="aegis-btn-secondary">
                  How It Works
                </a>
                <button
                  type="button"
                  onClick={handleRunQuickDemo}
                  disabled={launchingDemo}
                  className="aegis-btn-citron"
                >
                  {launchingDemo ? 'Running Demo...' : 'Run Synthetic Demo'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 border-t border-aegis-border/70 pt-4 max-w-md font-mono">
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.12em] text-aegis-muted">Models</span>
                  <span className="text-sm text-aegis-ivory mt-0.5 block">IF · LOF · Z</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.12em] text-aegis-muted">Export</span>
                  <span className="text-sm text-aegis-ivory mt-0.5 block">CSV + PDF</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.12em] text-aegis-muted">Backend</span>
                  <span className="text-sm text-aegis-ivory mt-0.5 block">FastAPI + SK</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Animated Signal Canvas */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <ScientificWaveform />
            <div className="grid grid-cols-1 sm:grid-cols-3 border border-aegis-border bg-aegis-surface divide-y sm:divide-y-0 sm:divide-x divide-aegis-borderSoft">
              <div className="p-3.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-muted block">
                  Evaluation Mode
                </span>
                <span className="font-mono text-xs text-aegis-ivory mt-1 block">Honest Unsupervised</span>
              </div>
              <div className="p-3.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-muted block">
                  Provenance Policy
                </span>
                <span className="font-mono text-xs text-aegis-citron mt-1 block">Synthetic Clearly Labelled</span>
              </div>
              <div className="p-3.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-muted block">
                  Reproducibility
                </span>
                <span className="font-mono text-xs text-aegis-sand mt-1 block">Configurable Seed</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Technical Capabilities */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 border-b border-aegis-border/70 pb-6">
          <div>
            <p className="aegis-heading-eyebrow mb-2">System Capabilities</p>
            <h2 className="font-heading text-2xl sm:text-3xl font-medium text-aegis-ivory">
              Engineered for disciplined scientific inspection.
            </h2>
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-aegis-muted max-w-sm">
            No fabricated accuracy claims. Every score and chart is computed directly by the Python backend.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Asymmetric large card */}
          <article className="lg:col-span-5 aegis-panel p-6 sm:p-7 flex flex-col justify-between group hover:border-aegis-copper/80 transition-colors">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-[11px] text-aegis-copper tracking-[0.12em]">01 / SIGNAL</span>
                <Activity className="w-4 h-4 text-aegis-muted group-hover:text-aegis-copper transition-colors" />
              </div>
              <h3 className="font-heading text-xl font-medium text-aegis-ivory mb-3">
                Statistical Signal Analysis
              </h3>
              <p className="text-sm text-aegis-muted leading-relaxed">
                Automated CSV validation detects non-numeric channels, zero-variance constant columns, timestamp axes,
                missing-cell percentages, skewness, IQR bounds, and Pearson correlation structure before any model runs.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-aegis-borderSoft font-mono text-[11px] text-aegis-sand">
              pandas · numpy · scipy.stats
            </div>
          </article>

          <article className="lg:col-span-4 aegis-panel p-6 sm:p-7 flex flex-col justify-between group hover:border-aegis-citron/70 transition-colors">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-[11px] text-aegis-citron tracking-[0.12em]">02 / MODELING</span>
                <Layers className="w-4 h-4 text-aegis-muted group-hover:text-aegis-citron transition-colors" />
              </div>
              <h3 className="font-heading text-xl font-medium text-aegis-ivory mb-3">
                Machine Learning Detection
              </h3>
              <p className="text-sm text-aegis-muted leading-relaxed">
                Compare Isolation Forest, Local Outlier Factor, and a parametric Z-score baseline on identically
                preprocessed feature matrices. Quantify overlap via pairwise Jaccard agreement and consensus voting.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-aegis-borderSoft font-mono text-[11px] text-aegis-sand">
              scikit-learn · standardized scoring
            </div>
          </article>

          <article className="lg:col-span-3 aegis-panel p-6 sm:p-7 flex flex-col justify-between group hover:border-aegis-ivory/70 transition-colors">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-[11px] text-aegis-sand tracking-[0.12em]">03 / EXPLORATION</span>
                <SearchCode className="w-4 h-4 text-aegis-muted group-hover:text-aegis-ivory transition-colors" />
              </div>
              <h3 className="font-heading text-xl font-medium text-aegis-ivory mb-3">
                Scientific Data Exploration
              </h3>
              <p className="text-sm text-aegis-muted leading-relaxed">
                Filter flagged rows by normalized score, inspect robust z-score deviations against normal medians, and
                export reproducible CSV and PDF reports.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-aegis-borderSoft font-mono text-[11px] text-aegis-sand">
              Recharts · ReportLab PDF
            </div>
          </article>
        </div>
      </section>

      {/* Preview Snapshot — Direct Link to Live Results */}
      <section className="border-y border-aegis-border/75 bg-aegis-bg2">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <p className="aegis-heading-eyebrow mb-2">Interactive Verification</p>
            <h2 className="font-heading text-2xl sm:text-3xl font-medium text-aegis-ivory mb-4">
              Built-in synthetic telemetry, ready in one click.
            </h2>
            <p className="text-sm text-aegis-muted leading-relaxed mb-6">
              Rather than displaying static placeholder screenshots, AEGIS ships a documented 480-row synthetic sensor
              stream containing diurnal cycles, missing cells, a constant calibration column, and injected multivariate
              transients. Run the real Python pipeline against it anytime.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleRunQuickDemo}
                disabled={launchingDemo}
                className="aegis-btn-primary"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                {launchingDemo ? 'Executing Analysis...' : 'Compute Live Demo Results'}
              </button>
              <Link to="/documentation" className="aegis-btn-secondary">
                Read Methodology
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 aegis-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-aegis-borderSoft mb-4">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-aegis-ivory">
                Sample Dataset Schema — Synthetic Demo
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-aegis-citron/50 bg-aegis-citron/10 text-aegis-citron">
                480 Rows × 9 Columns
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
              {[
                { name: 'timestamp', role: 'Time Axis (UTC, 15m)', type: 'DATETIME' },
                { name: 'temperature_c', role: 'Diurnal thermal signal', type: 'NUMERIC' },
                { name: 'pressure_kpa', role: 'Barometric pressure + NaNs', type: 'NUMERIC' },
                { name: 'humidity_pct', role: 'Inverse-coupled + NaNs', type: 'NUMERIC' },
                { name: 'magnetic_flux_ut', role: 'Harmonic EMI baseline', type: 'NUMERIC' },
                { name: 'vibration_mm_s', role: 'Mechanical resonance', type: 'NUMERIC' },
                { name: 'spectral_drift_ppm', role: 'Optical drift channel', type: 'NUMERIC' },
                { name: 'calibration_status', role: 'Constant column (auto-excluded)', type: 'EXCLUDED' },
              ].map((col) => (
                <div key={col.name} className="bg-aegis-bg border border-aegis-borderSoft px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-aegis-ivory truncate">{col.name}</p>
                    <p className="text-[10px] text-aegis-muted font-body mt-0.5 truncate">{col.role}</p>
                  </div>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 border shrink-0 ${
                      col.type === 'NUMERIC'
                        ? 'border-aegis-copper/50 text-aegis-copper'
                        : col.type === 'DATETIME'
                          ? 'border-aegis-citron/50 text-aegis-citron'
                          : 'border-aegis-border text-aegis-muted'
                    }`}
                  >
                    {col.type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Technical Workflow */}
      <section id="how-it-works" className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="mb-10">
          <p className="aegis-heading-eyebrow mb-2">Pipeline Architecture</p>
          <h2 className="font-heading text-2xl sm:text-3xl font-medium text-aegis-ivory">
            Four disciplined stages from raw CSV to verified report.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-aegis-border divide-y sm:divide-y-0 sm:divide-x divide-aegis-border bg-aegis-surface">
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.id} className="p-6 flex flex-col gap-3">
              <span className="font-mono text-xs text-aegis-copper tracking-[0.16em]">STEP {step.id}</span>
              <h3 className="font-heading text-lg font-medium text-aegis-ivory">{step.title}</h3>
              <p className="text-sm text-aegis-muted leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
