import React from 'react';

interface AegisLogoProps {
  compact?: boolean;
}

export const AegisLogo: React.FC<AegisLogoProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="26" height="26" stroke="#414943" strokeWidth="1" />
        <path d="M5 18L9.5 18L12.2 10L15.8 20L18.4 14L23 14" stroke="#F0EBDD" strokeWidth="1.4" strokeLinecap="square" />
        <circle cx="12.2" cy="10" r="2.2" fill="#C47750" />
        <path d="M1 7V1H7M27 21V27H21" stroke="#C5D66A" strokeWidth="1.1" />
      </svg>
      {!compact && (
        <div className="leading-none">
          <span className="font-heading font-semibold tracking-[0.18em] text-[15px] text-aegis-ivory block">
            AEGIS
          </span>
          <span className="font-mono text-[9px] tracking-[0.14em] text-aegis-muted uppercase hidden sm:block mt-0.5">
            Anomaly Intelligence
          </span>
        </div>
      )}
    </div>
  );
};
