import React from 'react';

interface ProcessingIndicatorProps {
  label: string;
  detail?: string;
}

export const ProcessingIndicator: React.FC<ProcessingIndicatorProps> = ({ label, detail }) => {
  return (
    <div className="aegis-panel p-5 border-aegis-copper/55 bg-aegis-bg2" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 bg-aegis-copper animate-pulse" />
          <span className="font-mono text-xs uppercase tracking-[0.12em] text-aegis-ivory">{label}</span>
        </div>
        <span className="font-mono text-[10px] text-aegis-citron uppercase tracking-[0.1em]">Computing</span>
      </div>
      <div className="relative h-1 w-full bg-aegis-bg overflow-hidden border border-aegis-borderSoft">
        <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-aegis-copper to-transparent animate-scan" />
      </div>
      {detail && <p className="text-xs text-aegis-muted mt-2.5 font-mono">{detail}</p>}
    </div>
  );
};
