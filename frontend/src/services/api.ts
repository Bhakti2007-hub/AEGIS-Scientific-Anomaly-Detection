import type {
  AnalysisConfig,
  AnalysisHistoryItem,
  AnalysisResult,
  AnomalyDetailResponse,
  DatasetPreviewResponse,
  DatasetProfile,
  DatasetSummary,
  ModelComparisonResponse,
  ObservationRecord,
} from '../types/aegis';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new Error('Cannot reach the AEGIS backend API. Ensure FastAPI is running on http://127.0.0.1:8001.');
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload?.detail) detail = payload.detail;
    } catch {
      // Fallback to HTTP status message
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const aegisApi = {
  health: () => requestJson<{ status: string; service: string; version: string }>('/api/health'),

  listDatasets: () => requestJson<DatasetSummary[]>('/api/datasets'),

  loadDemoDataset: () => requestJson<DatasetProfile>('/api/datasets/demo', { method: 'POST' }),

  uploadDataset: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<DatasetProfile>('/api/datasets/upload', {
      method: 'POST',
      body: formData,
    });
  },

  getDatasetProfile: (datasetId: string) => requestJson<DatasetProfile>(`/api/datasets/${encodeURIComponent(datasetId)}`),

  getDatasetPreview: (datasetId: string, offset = 0, limit = 40) =>
    requestJson<DatasetPreviewResponse>(
      `/api/datasets/${encodeURIComponent(datasetId)}/preview?offset=${offset}&limit=${limit}`,
    ),

  deleteDataset: (datasetId: string) =>
    requestJson<void>(`/api/datasets/${encodeURIComponent(datasetId)}`, { method: 'DELETE' }),

  runAnalysis: (config: AnalysisConfig) =>
    requestJson<AnalysisResult>('/api/analysis/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    }),

  getAnalysis: (analysisId: string) => requestJson<AnalysisResult>(`/api/analysis/${encodeURIComponent(analysisId)}`),

  listAnalysisHistory: (limit = 20) => requestJson<AnalysisHistoryItem[]>(`/api/analysis/history?limit=${limit}`),

  queryAnomalies: (
    analysisId: string,
    params: {
      min_score?: number;
      search?: string;
      include_normal?: boolean;
      sort_by?: 'score_desc' | 'score_asc' | 'row_asc' | 'row_desc';
    },
  ) => {
    const qs = new URLSearchParams();
    if (params.min_score !== undefined) qs.set('min_score', String(params.min_score));
    if (params.search) qs.set('search', params.search);
    if (params.include_normal !== undefined) qs.set('include_normal', String(params.include_normal));
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    return requestJson<{ analysis_id: string; total_matched: number; items: ObservationRecord[] }>(
      `/api/analysis/${encodeURIComponent(analysisId)}/anomalies?${qs.toString()}`,
    );
  },

  getAnomalyDetail: (analysisId: string, rowId: number) =>
    requestJson<AnomalyDetailResponse>(
      `/api/analysis/${encodeURIComponent(analysisId)}/anomalies/${encodeURIComponent(String(rowId))}`,
    ),

  compareModels: (config: Omit<AnalysisConfig, 'algorithm'>) =>
    requestJson<ModelComparisonResponse>('/api/models/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    }),

  exportCsvUrl: (analysisId: string, anomaliesOnly = false) =>
    `${API_BASE}/api/export/${encodeURIComponent(analysisId)}/csv?anomalies_only=${anomaliesOnly ? 'true' : 'false'}`,

  exportPdfUrl: (analysisId: string) => `${API_BASE}/api/export/${encodeURIComponent(analysisId)}/pdf`,
};
