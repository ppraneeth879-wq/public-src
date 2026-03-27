import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import NotebookPage from './pages/NotebookPage.jsx';
import QauliumCloudPage from './pages/QauliumCloudPage.jsx';
import QauliumHubPage from './pages/QauliumHubPage.jsx';
import AlgorithmLibraryPage from './pages/AlgorithmLibraryPage.jsx';
import SimulationSpacePage from './pages/SimulationSpacePage.jsx';
import StudioPage from './pages/StudioPage.jsx';
import QECPage from './pages/QECPage.jsx';
import ProfilerPage from './pages/ProfilerPage.jsx';
import PhysicsLabPage from './pages/PhysicsLabPage.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/studio" replace />} />
        <Route path="/composer" element={<App />} />
        <Route path="/notebook" element={<NotebookPage />} />
        <Route path="/cloud" element={<QauliumCloudPage />} />
        <Route path="/hub" element={<QauliumHubPage />} />
        <Route path="/algorithms" element={<AlgorithmLibraryPage />} />
        <Route path="/simulation" element={<SimulationSpacePage />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/qec" element={<QECPage />} />
        <Route path="/profiler" element={<ProfilerPage />} />
        <Route path="/lab" element={<PhysicsLabPage />} />
        <Route path="*" element={<Navigate to="/studio" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
