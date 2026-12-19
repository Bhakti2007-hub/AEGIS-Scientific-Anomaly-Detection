export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompactTimestamp(ts: string | null | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
}

export function formatChartTime(ts: string | null | undefined, fallbackIdx: number): string {
  if (!ts) return `#${fallbackIdx}`;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts.slice(0, 12);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export function shortAlgoLabel(algo: string): string {
  if (algo === 'isolation_forest') return 'ISO-FOREST';
  if (algo === 'local_outlier_factor') return 'LOF';
  if (algo === 'zscore') return 'Z-SCORE';
  return algo.toUpperCase();
}

export function correlationColor(value: number): string {
  // Controlled diverging map using muted charcoal, citron (negative), and copper (positive)
  const clamped = Math.max(-1, Math.min(1, value));
  if (clamped >= 0) {
    const alpha = 0.14 + clamped * 0.72;
    return `rgba(196, 119, 80, ${alpha.toFixed(3)})`;
  }
  const alpha = 0.14 + Math.abs(clamped) * 0.65;
  return `rgba(197, 214, 106, ${alpha.toFixed(3)})`;
}

export async function triggerFileDownload(url: string, fallbackName: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    let message = `Export failed (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err?.detail) message = err.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
