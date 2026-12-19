import React from 'react';

interface ProvenanceBadgeProps {
  isDemo: boolean;
  className?: string;
}

export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({ isDemo, className = '' }) => {
  if (isDemo) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-aegis-citron/50 bg-aegis-citron/10 text-aegis-citron whitespace-nowrap ${className}`}
        title="Generated synthetic sensor telemetry for demonstration and verification"
      >
        <span className="w-1.5 h-1.5 bg-aegis-citron inline-block" />
        Synthetic Demo
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border border-aegis-border bg-aegis-elevated text-aegis-sand whitespace-nowrap ${className}`}
      title="User-uploaded CSV dataset"
    >
      <span className="w-1.5 h-1.5 bg-aegis-copper inline-block" />
      Uploaded Data
    </span>
  );
};
