import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { aegisApi } from '../services/api';
import type {
  AnalysisResult,
  DatasetProfile,
  ModelComparisonResponse,
  ToastMessage,
} from '../types/aegis';

const SESSION_DATASET_KEY = 'aegis_active_dataset_id';
const SESSION_ANALYSIS_KEY = 'aegis_active_analysis_id';

interface AegisContextValue {
  dataset: DatasetProfile | null;
  analysis: AnalysisResult | null;
  comparison: ModelComparisonResponse | null;
  selectedFeatures: string[];
  selectedTimeColumn: string | null;
  selectedLabelColumn: string | null;
  apiOnline: boolean | null;
  isRestoring: boolean;
  toasts: ToastMessage[];
  setDatasetProfile: (profile: DatasetProfile) => void;
  setAnalysisResult: (result: AnalysisResult) => void;
  setComparisonResult: (result: ModelComparisonResponse | null) => void;
  setSelectedFeatures: React.Dispatch<React.SetStateAction<string[]>>;
  setSelectedTimeColumn: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedLabelColumn: React.Dispatch<React.SetStateAction<string | null>>;
  loadDemoAndActivate: () => Promise<DatasetProfile>;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AegisContext = createContext<AegisContextValue | null>(null);

export const AegisProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataset, setDataset] = useState<DatasetProfile | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [comparison, setComparison] = useState<ModelComparisonResponse | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [selectedTimeColumn, setSelectedTimeColumn] = useState<string | null>(null);
  const [selectedLabelColumn, setSelectedLabelColumn] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setDatasetProfile = useCallback((profile: DatasetProfile) => {
    setDataset(profile);
    setSelectedFeatures(profile.usable_numeric_columns);
    setSelectedTimeColumn(profile.time_columns[0] ?? null);
    setSelectedLabelColumn(null);
    setComparison(null);
    try {
      sessionStorage.setItem(SESSION_DATASET_KEY, profile.dataset_id);
    } catch {
      // ignore storage issues
    }
  }, []);

  const setAnalysisResult = useCallback((result: AnalysisResult) => {
    setAnalysis(result);
    try {
      sessionStorage.setItem(SESSION_ANALYSIS_KEY, result.analysis_id);
    } catch {
      // ignore
    }
  }, []);

  const loadDemoAndActivate = useCallback(async (): Promise<DatasetProfile> => {
    const profile = await aegisApi.loadDemoDataset();
    setDatasetProfile(profile);
    return profile;
  }, [setDatasetProfile]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        await aegisApi.health();
        if (!active) return;
        setApiOnline(true);

        const savedDatasetId = sessionStorage.getItem(SESSION_DATASET_KEY);
        const savedAnalysisId = sessionStorage.getItem(SESSION_ANALYSIS_KEY);

        if (savedDatasetId) {
          try {
            const prof = await aegisApi.getDatasetProfile(savedDatasetId);
            if (active) setDatasetProfile(prof);
          } catch {
            sessionStorage.removeItem(SESSION_DATASET_KEY);
          }
        }

        if (savedAnalysisId) {
          try {
            const res = await aegisApi.getAnalysis(savedAnalysisId);
            if (active) setAnalysis(res);
          } catch {
            sessionStorage.removeItem(SESSION_ANALYSIS_KEY);
          }
        }
      } catch {
        if (active) setApiOnline(false);
      } finally {
        if (active) setIsRestoring(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [setDatasetProfile]);

  return (
    <AegisContext.Provider
      value={{
        dataset,
        analysis,
        comparison,
        selectedFeatures,
        selectedTimeColumn,
        selectedLabelColumn,
        apiOnline,
        isRestoring,
        toasts,
        setDatasetProfile,
        setAnalysisResult,
        setComparisonResult: setComparison,
        setSelectedFeatures,
        setSelectedTimeColumn,
        setSelectedLabelColumn,
        loadDemoAndActivate,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AegisContext.Provider>
  );
};

export function useAegis(): AegisContextValue {
  const ctx = useContext(AegisContext);
  if (!ctx) throw new Error('useAegis must be used inside <AegisProvider>.');
  return ctx;
}
