import React from 'react';
import { BookOpen, AlertTriangle, CheckSquare, Cpu, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const DocumentationPage: React.FC = () => {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <header className="border-b border-aegis-border pb-6">
        <p className="aegis-heading-eyebrow mb-2">
          <BookOpen className="w-3.5 h-3.5" />
          Technical Reference
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-aegis-ivory">
          Methodology & Platform Documentation
        </h1>
        <p className="text-sm sm:text-base text-aegis-muted mt-3 max-w-2xl leading-relaxed">
          Reference guide covering anomaly detection fundamentals, preprocessing safeguards, model behavior, score
          interpretation, reproducibility settings, and analytical limitations.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="aegis-panel p-6">
          <h2 className="font-heading text-lg font-medium text-aegis-ivory mb-2 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-aegis-copper" />
            What Anomaly Detection Means
          </h2>
          <p className="text-sm text-aegis-muted leading-relaxed">
            Anomaly detection identifies observations that deviate substantially from the typical statistical or
            geometric structure of a dataset. In scientific monitoring, anomalies may indicate sensor faults,
            environmental transients, calibration drift, coupling breaks between variables, or genuinely novel
            physical phenomena. An anomaly flag is a prompt for domain review — not proof of error or failure.
          </p>
        </article>

        <article className="aegis-panel p-6">
          <h2 className="font-heading text-lg font-medium text-aegis-ivory mb-2 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-aegis-citron" />
            Dataset Requirements
          </h2>
          <ul className="text-sm text-aegis-muted leading-relaxed space-y-1.5 list-disc list-inside">
            <li>Format: UTF-8 / UTF-8-BOM / Latin-1 CSV file (up to 25 MB, 50,000 rows).</li>
            <li>Minimum size: 10 usable rows after optional missing-row removal.</li>
            <li>Features: At least one varying numerical column. Constant and text columns are auto-excluded.</li>
            <li>Optional timestamp column: ISO-8601 or standard parseable date-time for ordered time-series views.</li>
            <li>Optional ground-truth column: Binary values (<code className="font-mono text-aegis-sand">0/1</code>, <code className="font-mono text-aegis-sand">normal/anomaly</code>) only if labelled evaluation is genuinely available.</li>
          </ul>
        </article>
      </section>

      <section className="aegis-panel p-6 sm:p-7 space-y-4">
        <h2 className="font-heading text-xl font-medium text-aegis-ivory flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-aegis-copper" />
          Preprocessing Pipeline
        </h2>
        <p className="text-sm text-aegis-muted leading-relaxed">
          Every run executes inside the Python backend without mutating raw stored files. Non-numeric and zero-variance
          columns are rejected automatically before training. Missing values in selected features are handled via the
          strategy you select: <strong className="text-aegis-ivory">median imputation</strong> (robust to extreme
          spikes), <strong className="text-aegis-ivory">mean imputation</strong>, or{' '}
          <strong className="text-aegis-ivory">row removal</strong>. Optional{' '}
          <code className="font-mono text-aegis-sand">StandardScaler</code> normalizes features to zero mean and unit
          variance inside the run so large-magnitude units (e.g., pressure in kPa) do not dominate neighborhood distance
          metrics like LOF.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-medium text-aegis-ivory">Supported Algorithms</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="aegis-panel p-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-copper">Algorithm 01</span>
            <h3 className="font-heading text-lg font-medium text-aegis-ivory mt-1 mb-2">Isolation Forest</h3>
            <p className="text-sm text-aegis-muted leading-relaxed mb-3">
              Builds an ensemble of random partitioning trees. Observations requiring fewer splits to isolate receive
              higher anomaly scores. Handles multivariate interactions well without strict Gaussian assumptions.
            </p>
            <p className="font-mono text-[11px] text-aegis-sand">
              Controls: contamination, n_estimators, random_seed
            </p>
          </div>
          <div className="aegis-panel p-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-citron">Algorithm 02</span>
            <h3 className="font-heading text-lg font-medium text-aegis-ivory mt-1 mb-2">Local Outlier Factor</h3>
            <p className="text-sm text-aegis-muted leading-relaxed mb-3">
              Compares each point’s local density against the densities of its <em>k</em> nearest neighbors. Effective
              for detecting local anomalies in datasets with clusters of differing densities. Sensitive to scaling.
            </p>
            <p className="font-mono text-[11px] text-aegis-sand">
              Controls: n_neighbors (k), contamination
            </p>
          </div>
          <div className="aegis-panel p-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-ivory">Algorithm 03</span>
            <h3 className="font-heading text-lg font-medium text-aegis-ivory mt-1 mb-2">Z-Score Baseline</h3>
            <p className="text-sm text-aegis-muted leading-relaxed mb-3">
              Computes the maximum absolute standardized deviation across selected features:{' '}
              <code className="font-mono text-xs text-aegis-sand">max(|x - μ| / σ)</code>. Fast and transparent, but
              assumes symmetric unimodal distributions and can miss multivariate coupling breaks.
            </p>
            <p className="font-mono text-[11px] text-aegis-sand">
              Controls: zscore_threshold (σ)
            </p>
          </div>
        </div>
      </section>

      <section className="aegis-panel p-6 sm:p-7 space-y-4">
        <h2 className="font-heading text-xl font-medium text-aegis-ivory">Interpreting Anomaly Scores</h2>
        <p className="text-sm text-aegis-muted leading-relaxed">
          AEGIS preserves each model’s <strong className="text-aegis-ivory">raw score</strong> (negated{' '}
          <code className="font-mono text-aegis-sand">score_samples</code> for Isolation Forest, negated{' '}
          <code className="font-mono text-aegis-sand">negative_outlier_factor_</code> for LOF, and max |z| for
          Z-Score) alongside a <strong className="text-aegis-ivory">normalized score in [0, 1]</strong> where higher
          values always represent observations judged more unusual.
        </p>
        <p className="text-sm text-aegis-muted leading-relaxed">
          Normalized scores are <strong className="text-aegis-ivory">not calibrated probabilities</strong>. A score of
          0.90 means the observation sits near the extreme tail of the current run’s score range, not a “90% probability
          of sensor failure.”
        </p>
      </section>

      <section className="border border-aegis-copper/55 bg-aegis-copper/10 p-6 space-y-3">
        <h2 className="font-heading text-lg font-medium text-aegis-ivory flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-aegis-copper" />
          Limitations & Honest Evaluation Policy
        </h2>
        <ul className="text-sm text-aegis-sand/90 space-y-2 list-disc list-inside leading-relaxed">
          <li>
            <strong>No Causal Explanations:</strong> Isolation Forest, LOF, and Z-Score do not infer physical causes.
            Feature-level deviations shown in the Anomaly Explorer are strictly descriptive statistical evidence
            (robust z-score, IQR, and percentile rank relative to normal observations).
          </li>
          <li>
            <strong>No Fabricated Supervised Metrics:</strong> Accuracy, precision, recall, and F1 are never generated
            unless a real binary ground-truth label column is explicitly provided by the user.
          </li>
          <li>
            <strong>Contamination Assumption:</strong> For Isolation Forest and LOF, the contamination parameter guides
            the fraction of points flagged as anomalies. Tune it carefully to match domain expectations.
          </li>
          <li>
            <strong>Synthetic Demonstration Data:</strong> AEGIS’s built-in telemetry stream is synthetic and clearly
            labelled as such across the UI, CSV exports, and PDF reports.
          </li>
        </ul>
      </section>

      <section className="aegis-panel p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg font-medium text-aegis-ivory flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-aegis-citron" />
            Reproducibility & Experiment Settings
          </h2>
          <p className="text-sm text-aegis-muted mt-1">
            Every analysis run records its unique ID, UTC timestamp, selected features, preprocessing strategy, random
            seed, and exact hyperparameters for repeatable auditing.
          </p>
        </div>
        <Link to="/workspace" className="aegis-btn-primary shrink-0">
          Open Workspace
        </Link>
      </section>
    </div>
  );
};
