import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AegisProvider } from './context/AegisContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { ResultsPage } from './pages/ResultsPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { ModelLabPage } from './pages/ModelLabPage';
import { DocumentationPage } from './pages/DocumentationPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AegisProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/workspace" element={<WorkspacePage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/explorer" element={<ExplorerPage />} />
            <Route path="/models" element={<ModelLabPage />} />
            <Route path="/documentation" element={<DocumentationPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AegisProvider>
    </BrowserRouter>
  );
};

export default App;
