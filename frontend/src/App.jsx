import React, { useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import HomePage from './pages/HomePage';
import RouteOptimizePage from './pages/RouteOptimizePage';
import AnalyzePhotoPage from './pages/AnalyzePhotoPage';
import AnalyzeVideoPage from './pages/AnalyzeVideoPage';
import GpsTrafficPage from './pages/GpsTrafficPage';
import HistoryPage from './pages/HistoryPage';
import AboutPage from './pages/AboutPage';
import TrafficNetworkPage from './pages/TrafficNetworkPage';
import SignalOptimizePage from './pages/SignalOptimizePage';
import ComparisonPage from './pages/ComparisonPage';
import ExperimentsPage from './pages/ExperimentsPage';
import { runFullDemo } from './services/api';

export default function App() {
  const [researchMode, setResearchMode] = useState(false);
  const [demoData, setDemoData] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);

  const toggleResearchMode = () => {
    setResearchMode((prev) => !prev);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      <Navbar researchMode={researchMode} onToggleResearchMode={toggleResearchMode} />
      <div className="flex flex-1">
        <Sidebar researchMode={researchMode} />
        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-20 md:pb-8 overflow-y-auto max-h-[calc(100vh-4rem)]">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/route-optimize" element={<RouteOptimizePage researchMode={researchMode} />} />
            <Route path="/analysis/image" element={<AnalyzePhotoPage researchMode={researchMode} />} />
            <Route path="/analysis/video" element={<AnalyzeVideoPage researchMode={researchMode} />} />
            <Route path="/gps" element={<GpsTrafficPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/about" element={<AboutPage researchMode={researchMode} onToggleResearchMode={toggleResearchMode} />} />

            {/* Research Mode Unlocked Pages */}
            <Route path="/network" element={<TrafficNetworkPage />} />
            <Route path="/signal-optimize" element={<SignalOptimizePage />} />
            <Route path="/compare" element={<ComparisonPage demoData={demoData} />} />
            <Route path="/experiments" element={<ExperimentsPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
