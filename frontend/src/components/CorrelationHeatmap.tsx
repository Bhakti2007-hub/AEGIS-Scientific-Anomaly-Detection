import React, { useState } from 'react';
import type { CorrelationMatrix } from '../types/aegis';
import { correlationColor } from '../utils/format';

interface CorrelationHeatmapProps {
  matrix: CorrelationMatrix;
}

export const CorrelationHeatmap: React.FC<CorrelationHeatmapProps> = ({ matrix }) => {
  const [hovered, setHovered] = useState<{ r: number; c: number } | null>(null);
  const { features, values } = matrix;

  if (!features || features.length === 0) {
    return <p className="text-xs text-aegis-muted font-mono">No correlation data available.</p>;
  }

  return (
    <div className="w-full">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[360px]">
          <thead>
            <tr>
              <th className="p-2 text-left font-mono text-[10px] text-aegis-muted uppercase tracking-[0.08em] w-32" />
              {features.map((feat) => (
                <th
                  key={feat}
                  className="p-2 font-mono text-[10px] text-aegis-sand font-normal text-center truncate max-w-[90px]"
                  title={feat}
                >
                  {feat.length > 11 ? `${feat.slice(0, 10)}…` : feat}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map((rowFeat, rIdx) => (
              <tr key={rowFeat}>
                <td
                  className="p-2 font-mono text-[10px] text-aegis-sand pr-3 text-right whitespace-nowrap"
                  title={rowFeat}
                >
                  {rowFeat.length > 15 ? `${rowFeat.slice(0, 14)}…` : rowFeat}
                </td>
                {features.map((colFeat, cIdx) => {
                  const val = values[rIdx]?.[cIdx] ?? 0;
                  const isActive = hovered?.r === rIdx && hovered?.c === cIdx;
                  const highContrast = Math.abs(val) > 0.62;
                  return (
                    <td key={`${rowFeat}_${colFeat}`} className="p-0.5">
                      <div
                        onMouseEnter={() => setHovered({ r: rIdx, c: cIdx })}
                        onMouseLeave={() => setHovered(null)}
                        style={{ backgroundColor: correlationColor(val) }}
                        className={`h-11 sm:h-12 flex items-center justify-center font-mono text-[11px] transition-all cursor-crosshair border ${
                          isActive ? 'border-aegis-ivory scale-[1.03]' : 'border-aegis-bg/60'
                        } ${highContrast ? 'text-aegis-ivory font-medium' : 'text-aegis-ivory/90'}`}
                        title={`${rowFeat} vs ${colFeat}: r = ${val.toFixed(3)}`}
                      >
                        {val.toFixed(2)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 pt-3 border-t border-aegis-borderSoft flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center gap-2 text-aegis-muted">
          <span className="inline-block w-3 h-3 bg-aegis-citron/75" />
          <span>−1.0</span>
          <span className="inline-block w-3 h-3 bg-aegis-bg2 border border-aegis-border" />
          <span>0.0</span>
          <span className="inline-block w-3 h-3 bg-aegis-copper/85" />
          <span>+1.0 (Pearson r)</span>
        </div>
        <div className="text-aegis-sand">
          {hovered ? (
            <span>
              {features[hovered.r]} × {features[hovered.c]} ={' '}
              <strong className="text-aegis-ivory">{(values[hovered.r]?.[hovered.c] ?? 0).toFixed(3)}</strong>
            </span>
          ) : (
            <span className="text-aegis-muted">Hover cell to inspect exact correlation</span>
          )}
        </div>
      </div>
    </div>
  );
};
