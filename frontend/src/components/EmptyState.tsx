import React from 'react';
import { ArrowRight, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';

interface EmptyStateProps {
  eyebrow: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTo?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
  loading?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
  actionTo,
  secondaryLabel,
  onSecondary,
  loading = false,
}) => {
  return (
    <div className="aegis-panel aegis-grid-fine p-8 sm:p-12 text-center max-w-2xl mx-auto my-8">
      <div className="inline-flex items-center justify-center w-11 h-11 border border-aegis-border bg-aegis-bg2 mb-5">
        <FlaskConical className="w-5 h-5 text-aegis-copper" />
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-aegis-copper mb-2">{eyebrow}</p>
      <h2 className="font-heading text-xl sm:text-2xl font-medium text-aegis-ivory mb-3">{title}</h2>
      <p className="text-sm text-aegis-muted leading-relaxed max-w-lg mx-auto mb-7">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {actionTo && actionLabel && (
          <Link to={actionTo} className="aegis-btn-primary">
            {actionLabel}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
        {!actionTo && onAction && actionLabel && (
          <button type="button" onClick={onAction} disabled={loading} className="aegis-btn-primary">
            {loading ? 'Processing...' : actionLabel}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        {onSecondary && secondaryLabel && (
          <button type="button" onClick={onSecondary} disabled={loading} className="aegis-btn-secondary">
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
};
