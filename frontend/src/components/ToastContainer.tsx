import React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useAegis } from '../context/AegisContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAegis();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-aegis-citron shrink-0 mt-0.5" />
          ) : toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-aegis-copper shrink-0 mt-0.5" />
          ) : toast.kind === 'warning' ? (
            <TriangleAlert className="w-4 h-4 text-aegis-sand shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-aegis-ivory shrink-0 mt-0.5" />
          );

        const borderClass =
          toast.kind === 'error'
            ? 'border-aegis-copper/80'
            : toast.kind === 'success'
              ? 'border-aegis-citron/70'
              : 'border-aegis-border';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-aegis-elevated border ${borderClass} p-3 shadow-2xl flex items-start gap-2.5`}
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-aegis-ivory">{toast.title}</p>
              {toast.message && <p className="text-xs text-aegis-muted mt-1 leading-relaxed break-words">{toast.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-aegis-muted hover:text-aegis-ivory transition-colors p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
