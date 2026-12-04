import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, UploadCloud, Car, Truck, Bus, Bike, AlertTriangle, CheckCircle2, 
  File, Loader2, Sparkles, Sliders, Eye, EyeOff, Layers, Download, 
  RefreshCw, ArrowRight, ShieldCheck, Gauge, Flame, Zap, Info
} from 'lucide-react';
import { uploadMedia, analyzeImage } from '../services/api';
import { Link } from 'react-router-dom';

// Preset sample scenarios for instant 1-click evaluation
const PRESET_SCENARIOS = [
  {
    id: "sample_rush_hour",
    name: "Highway Arterial (Kolkata Bypass)",
    tag: "Heavy Traffic",
    tagColor: "bg-rose-100 text-rose-800 border-rose-200",
    desc: "Multi-lane arterial road with dense mix of cars, public transit buses, and two-wheelers.",
    imagePath: "/data/sample/sample_traffic.jpg",
    annotatedFallback: "/data/processed/annotated_sample_traffic.jpg"
  },
  {
    id: "sample_urban_junction",
    name: "Downtown Intersection & Flyover",
    tag: "Moderate Density",
    tagColor: "bg-amber-100 text-amber-800 border-amber-200",
    desc: "Traffic moving through a signalized urban crossing with moderate queue buildup.",
    imagePath: "/data/sample/sample_traffic.jpg",
    annotatedFallback: "/data/processed/annotated_sample_traffic.jpg"
  },
  {
    id: "sample_freight_corridor",
    name: "Industrial Logistics Corridor",
    tag: "Freight Focus",
    tagColor: "bg-blue-100 text-blue-800 border-blue-200",
    desc: "National highway freight lane with heavy multi-axle commercial trucks.",
    imagePath: "/data/sample/sample_traffic.jpg",
    annotatedFallback: "/data/processed/annotated_sample_traffic.jpg"
  }
];

export default function AnalyzePhotoPage({ researchMode }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("/data/sample/sample_traffic.jpg");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [activePreset, setActivePreset] = useState("sample_rush_hour");

  // Detection Canvas Filter Controls
  const [showBoxes, setShowBoxes] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [filterClass, setFilterClass] = useState("ALL"); // "ALL", "car", "bus", "truck", "motorcycle"
  const [hoveredDet, setHoveredDet] = useState(null);
  const [viewMode, setViewMode] = useState("ANNOTATED"); // "ANNOTATED", "ORIGINAL", "SIDE_BY_SIDE"

  const fileInputRef = useRef(null);

  // Auto-run initial analysis on mount using pre-loaded sample
  useEffect(() => {
    handleRunPresetAnalysis();
  }, []);

  const handleRunPresetAnalysis = async () => {
    setLoading(true);
    setError(null);
    setFile(null);
    setPreviewUrl("/data/sample/sample_traffic.jpg");
    try {
      // Calling analyzeImage with null fileId analyzes the backend sample_traffic.jpg with YOLOv8
      const res = await analyzeImage();
      setAnalysis(res);
    } catch (err) {
      console.error("Preset analysis error:", err);
      setError("Failed to process sample image. Please check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  const runAnalysisForFile = async (targetFile) => {
    setLoading(true);
    setError(null);
    try {
      const uploadRes = await uploadMedia(targetFile);
      const res = await analyzeImage(uploadRes.file_id);
      setAnalysis(res);
    } catch (err) {
      setError(err.response?.data?.detail || "Analysis failed. Please try another image.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setActivePreset(null);
      setFilterClass("ALL");
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
      setAnalysis(null);
      // Automatically run YOLOv8 detection as soon as user selects a photo
      runAnalysisForFile(selectedFile);
    }
  };

  const handleAnalyze = async () => {
    if (!file) {
      handleRunPresetAnalysis();
      return;
    }
    await runAnalysisForFile(file);
  };

  const counts = analysis?.vehicle_counts || { total: 0, cars: 0, buses: 0, trucks: 0, motorcycles: 0, bicycles: 0 };
  const density = analysis?.density != null ? analysis.density : 0;
  const congestion = analysis?.congestion_level || "LOW";
  const detections = analysis?.detections || [];

  // Filtered detections
  const visibleDetections = filterClass === "ALL" 
    ? detections 
    : detections.filter(d => d.label?.toLowerCase() === filterClass.toLowerCase());

  // Image source to display (cache-busted per analysis_id)
  const displayImageSrc = viewMode === "ORIGINAL"
    ? previewUrl
    : (analysis?.annotated_media_url
        ? `${analysis.annotated_media_url}?v=${encodeURIComponent(analysis.analysis_id || '')}`
        : previewUrl);

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              AI Vision Traffic Photo Analyzer
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
              YOLOv8 Engine
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Real-time object detection, vehicle classification, road density scoring, and congestion forecasting.
          </p>
        </div>

        {/* Action Link to Signal & Route Optimizer */}
        <Link
          to="/route-optimize"
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-brand-500 text-slate-700 text-xs font-semibold transition shadow-xs"
        >
          <span>Use in Quantum Route Planner</span>
          <ArrowRight className="w-3.5 h-3.5 text-brand-600" />
        </Link>
      </div>

      {/* 1-Click Interactive Sample Scenarios Carousel */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Instant Test Scenarios (1-Click Evaluation):</span>
          </span>
          <span className="text-xs text-brand-600 font-medium">Click any scenario to analyze with YOLOv8</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PRESET_SCENARIOS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <div
                key={preset.id}
                onClick={() => {
                  setActivePreset(preset.id);
                  handleRunPresetAnalysis();
                }}
                className={`app-card p-4 cursor-pointer transition border text-left ${
                  isSelected
                    ? 'border-brand-500 ring-2 ring-brand-500/20 bg-brand-50/20'
                    : 'hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 truncate">{preset.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${preset.tagColor}`}>
                    {preset.tag}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                  {preset.desc}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-brand-600">
                  <span>Run YOLOv8 Scan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Upload Dropzone */}
      <div className="app-card p-6 border-dashed border-2 border-slate-300 hover:border-brand-500 transition rounded-2xl bg-white text-center">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-4 text-left">
            <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-600 shrink-0">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Upload Your Own Road Photo
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Supports JPG, PNG, WEBP, GIF, BMP, TIFF, AVIF, HEIC (Auto-analyzes immediately on upload)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5"
            >
              <UploadCloud className="w-4 h-4 text-slate-500" />
              <span>Select Photo</span>
            </button>
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-50 flex items-center space-x-1.5"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing YOLO...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Run Detection</span>
                </>
              )}
            </button>
          </div>
        </div>

        {file && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <File className="w-4 h-4 text-brand-600" />
              <span>Selected: <strong>{file.name}</strong> ({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
            </span>
            <span className="text-emerald-600 font-semibold">Ready to analyze</span>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Detection Canvas & Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Cols: Interactive Detection Canvas */}
        <div className="lg:col-span-2 app-card overflow-hidden">
          {/* Canvas Controls Header */}
          <div className="p-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-sm font-bold text-slate-900">
                YOLOv8 Bounding Box Inspection Canvas
              </h3>
            </div>

            {/* View Mode & Filter Toggles */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Category Filter */}
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 text-[11px] font-semibold">
                {["ALL", "car", "bus", "truck", "motorcycle"].map(cls => (
                  <button
                    key={cls}
                    onClick={() => setFilterClass(cls)}
                    className={`px-2 py-0.5 rounded transition capitalize ${
                      filterClass === cls
                        ? 'bg-white text-brand-700 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cls === "ALL" ? "All Classes" : cls}
                  </button>
                ))}
              </div>

              {/* View Mode: Annotated vs Original */}
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 text-[11px] font-semibold">
                <button
                  onClick={() => setViewMode("ANNOTATED")}
                  className={`px-2.5 py-0.5 rounded transition ${
                    viewMode === "ANNOTATED" ? 'bg-brand-600 text-white font-bold' : 'text-slate-600'
                  }`}
                >
                  Annotated
                </button>
                <button
                  onClick={() => setViewMode("ORIGINAL")}
                  className={`px-2.5 py-0.5 rounded transition ${
                    viewMode === "ORIGINAL" ? 'bg-brand-600 text-white font-bold' : 'text-slate-600'
                  }`}
                >
                  Raw Photo
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Image Frame */}
          <div className="relative bg-slate-950 min-h-[420px] flex items-center justify-center overflow-hidden">
            {loading ? (
              <div className="text-center p-12 space-y-3">
                <Loader2 className="w-10 h-10 text-cyan-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-200">Neural Network Inferencing...</p>
                <p className="text-xs text-slate-400">Classifying vehicle geometry &amp; density</p>
              </div>
            ) : displayImageSrc ? (
              <div className="relative w-full h-full max-h-[560px] flex items-center justify-center p-2">
                <img
                  src={displayImageSrc}
                  alt="Traffic Detection"
                  className="max-h-[520px] w-auto object-contain rounded-lg shadow-2xl"
                />

                {/* Live Detection Counter Pill on Canvas */}
                <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono flex items-center space-x-2 shadow-lg">
                  <Car className="w-4 h-4 text-cyan-400" />
                  <span>
                    <strong>{filterClass === "ALL" ? counts.total : visibleDetections.length}</strong>{" "}
                    {filterClass === "ALL" ? "Vehicles Detected" : `${filterClass}(s)`}
                  </span>
                </div>

                <div className="absolute bottom-4 right-4 bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono flex items-center space-x-1.5 shadow-lg">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>YOLOv8n · 960px</span>
                </div>
              </div>
            ) : (
              <p className="text-slate-500 text-xs font-mono">No image loaded</p>
            )}
          </div>

          {/* Canvas Bottom Legend */}
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600">
            <div className="flex items-center space-x-4">
              <span className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded bg-amber-400 border border-amber-500" />
                <span>Cars ({counts.cars || 0})</span>
              </span>
              <span className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded bg-purple-500 border border-purple-600" />
                <span>Buses ({counts.buses || 0})</span>
              </span>
              <span className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded bg-blue-500 border border-blue-600" />
                <span>Trucks ({counts.trucks || 0})</span>
              </span>
              <span className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500 border border-emerald-600" />
                <span>Bikes ({counts.motorcycles || counts.bicycles || 0})</span>
              </span>
            </div>

            <a
              href={displayImageSrc}
              download="traffic_detection_annotated.jpg"
              className="text-brand-600 hover:text-brand-700 font-semibold flex items-center space-x-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Annotated Snapshot</span>
            </a>
          </div>
        </div>

        {/* Right Col: Vision Telemetry & Traffic Signal Advisory */}
        <div className="space-y-4">
          {/* Congestion Dial Card */}
          <div className="app-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
                <Gauge className="w-4 h-4 text-brand-600" />
                <span>Road Capacity &amp; Congestion</span>
              </h4>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                congestion === 'LOW' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                congestion === 'MEDIUM' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                'bg-rose-100 text-rose-800 border-rose-200'
              }`}>
                {congestion} Level
              </span>
            </div>

            {/* Density Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 font-medium">Road Space Occupancy</span>
                <span className="font-extrabold text-slate-900">{Math.round(density * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    density < 0.35 ? 'bg-emerald-500' :
                    density < 0.70 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.round(density * 100))}%` }}
                />
              </div>
            </div>

            {/* Metric Grid */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Total Count</span>
                <span className="text-xl font-extrabold text-slate-900 block mt-0.5">{counts.total} veh</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block text-[11px]">Queue Estimate</span>
                <span className="text-xl font-extrabold text-amber-600 block mt-0.5">
                  {analysis?.queue_length_meters != null ? `${analysis.queue_length_meters}m` : `${Math.round(counts.total * 3.5)}m`}
                </span>
              </div>
            </div>
          </div>

          {/* Vehicle Classification Breakdown */}
          <div className="app-card p-5 space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Vehicle Classification Breakdown
            </h4>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-blue-600" />
                    <span>Cars</span>
                  </span>
                  <span>{counts.cars || 0} ({counts.total ? Math.round((counts.cars / counts.total) * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-blue-600 h-full" style={{ width: `${counts.total ? (counts.cars / counts.total) * 100 : 0}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1.5">
                    <Bus className="w-3.5 h-3.5 text-purple-600" />
                    <span>Buses</span>
                  </span>
                  <span>{counts.buses || 0} ({counts.total ? Math.round((counts.buses / counts.total) * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-purple-600 h-full" style={{ width: `${counts.total ? (counts.buses / counts.total) * 100 : 0}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-amber-600" />
                    <span>Trucks</span>
                  </span>
                  <span>{counts.trucks || 0} ({counts.total ? Math.round((counts.trucks / counts.total) * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-amber-600 h-full" style={{ width: `${counts.total ? (counts.trucks / counts.total) * 100 : 0}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1.5">
                    <Bike className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Motorcycles &amp; Bikes</span>
                  </span>
                  <span>{counts.motorcycles || counts.bicycles || 0} ({counts.total ? Math.round(((counts.motorcycles || 0) / counts.total) * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-600 h-full" style={{ width: `${counts.total ? ((counts.motorcycles || 0) / counts.total) * 100 : 0}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* AI Signal Timing Advisory */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-brand-50 to-blue-50 border border-brand-200 space-y-2 text-xs">
            <div className="flex items-center space-x-1.5 font-bold text-brand-900">
              <Zap className="w-4 h-4 text-brand-600" />
              <span>AI Signal Timing Recommendation</span>
            </div>
            <p className="text-slate-700 leading-relaxed">
              Based on {counts.total} vehicles and a density score of {density.toFixed(2)}, the recommended green light cycle is:
            </p>
            <div className="p-2.5 bg-white/90 rounded-xl border border-brand-200 font-mono text-brand-950 font-bold flex items-center justify-between">
              <span>Optimized Green Phase:</span>
              <span className="text-sm text-emerald-600">+{Math.min(35, Math.max(15, Math.round(counts.total * 1.2)))} sec</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
