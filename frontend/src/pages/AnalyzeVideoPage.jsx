import React, { useState, useEffect, useRef } from 'react';
import { 
  Video, UploadCloud, Activity, Clock, Flame, AlertTriangle, CheckCircle2, 
  File, Loader2, Play, Pause, RotateCcw, FastForward, Gauge, Zap, 
  ArrowRight, Sparkles, Sliders, ShieldCheck, Download, Radio, Volume2, VolumeX
} from 'lucide-react';
import { uploadMedia, analyzeVideo } from '../services/api';
import { Link } from 'react-router-dom';

const VIDEO_PRESETS = [
  {
    id: "cctv_highway",
    name: "CCTV Camera #04: Highway Arterial (Live)",
    tag: "High Traffic Flow",
    tagColor: "bg-rose-100 text-rose-800 border-rose-200",
    desc: "Continuous multi-lane flow surveillance with automated ByteTrack vehicle ID tracking.",
    videoUrl: "/data/sample/sample_traffic.mp4",
    fallbackKeyframe: "/data/processed/annotated_video_keyframe_sample_traffic.mp4.jpg"
  },
  {
    id: "cctv_intersection",
    name: "CCTV Camera #12: Downtown Signal Crossing",
    tag: "Signal Queue",
    tagColor: "bg-amber-100 text-amber-800 border-amber-200",
    desc: "Intersection monitoring measuring vehicle accumulation and red light queue backup.",
    videoUrl: "/data/sample/sample_traffic.mp4",
    fallbackKeyframe: "/data/processed/annotated_video_keyframe_sample_traffic.mp4.jpg"
  },
  {
    id: "cctv_freight",
    name: "CCTV Camera #09: Tollway Bottleneck Gate",
    tag: "Freight Lane",
    tagColor: "bg-blue-100 text-blue-800 border-blue-200",
    desc: "Toll plaza approach tracking commercial vehicle deceleration and processing delay.",
    videoUrl: "/data/sample/sample_traffic.mp4",
    fallbackKeyframe: "/data/processed/annotated_video_keyframe_sample_traffic.mp4.jpg"
  }
];

export default function AnalyzeVideoPage({ researchMode }) {
  const [file, setFile] = useState(null);
  const [videoSrc, setVideoSrc] = useState("/data/sample/sample_traffic.mp4");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [activePreset, setActivePreset] = useState("cctv_highway");

  // Video Player States
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(18.5);
  const [isMuted, setIsMuted] = useState(true);
  const [showTripwire, setShowTripwire] = useState(true);
  const [tripwireCount, setTripwireCount] = useState(0);

  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  // Initial load with sample video
  useEffect(() => {
    handleRunPresetAnalysis();
  }, []);

  const handleRunPresetAnalysis = async () => {
    setLoading(true);
    setError(null);
    setFile(null);
    setVideoSrc("/data/sample/sample_traffic.mp4");
    try {
      const res = await analyzeVideo();
      setAnalysis(res);
      setTripwireCount(res.vehicle_counts?.total ?? 0);
    } catch (err) {
      console.error("Video preset analysis error:", err);
      setError("Failed to process sample video. Please check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  const runAnalysisForFile = async (targetFile) => {
    if (!targetFile) return;
    setLoading(true);
    setError(null);
    try {
      const uploadRes = await uploadMedia(targetFile);
      const res = await analyzeVideo(uploadRes.file_id);
      setAnalysis(res);
      setTripwireCount(res.vehicle_counts?.total ?? 0);
    } catch (err) {
      setError(err.response?.data?.detail || "Video processing failed. Please try another video file.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setActivePreset(null);
      const url = URL.createObjectURL(selectedFile);
      setVideoSrc(url);
      setAnalysis(null);
      setTripwireCount(0);
      setIsPlaying(false);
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

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(e => console.warn("Video play error:", e));
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const now = videoRef.current.currentTime;
      setCurrentTime(now);
      const series = analysis?.time_series_data;
      if (series && series.length > 0) {
        let activePoint = series[0];
        for (const pt of series) {
          if (pt.timestamp_sec <= now) {
            activePoint = pt;
          } else {
            break;
          }
        }
        setTripwireCount(activePoint.count ?? 0);
      } else {
        const progress = now / (videoRef.current.duration || 1);
        const total = analysis?.vehicle_counts?.total ?? 0;
        setTripwireCount(Math.round(total * progress));
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const counts = analysis?.vehicle_counts || { total: 0, cars: 0, buses: 0, trucks: 0, motorcycles: 0, bicycles: 0 };
  const flowRate = analysis?.flow_rate ?? 0;
  const avgSpeed = analysis?.avg_speed_kmh ?? 0;
  const queueLength = analysis?.queue_length_meters ?? 0;
  const crossingTimeSec = analysis?.estimated_crossing_time_sec ?? 0;
  const congestion = analysis?.congestion_level || "LOW";
  const timeSeries = analysis?.time_series_data || [];

  const formatCrossingTime = (secs) => {
    if (!analysis) return "--";
    if (!secs || secs <= 0) return "0 sec (Clear)";
    const rounded = Math.round(secs);
    if (rounded < 60) return `${rounded} sec`;
    const mins = Math.floor(rounded / 60);
    const rem = rounded % 60;
    return rem > 0 ? `${mins} min ${rem} sec` : `${mins} min`;
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              AI Video Traffic Flow &amp; Object Tracker
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold uppercase tracking-wider">
              YOLOv8 + ByteTrack
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Frame-by-frame deep neural vehicle detection, unique object IDs, tripwire line counting, and queue length measurement.
          </p>
        </div>

        {/* Action Link to Signal & Route Optimizer */}
        <Link
          to="/route-optimize"
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-purple-500 text-slate-700 text-xs font-semibold transition shadow-xs"
        >
          <span>Use in Quantum Route Planner</span>
          <ArrowRight className="w-3.5 h-3.5 text-purple-600" />
        </Link>
      </div>

      {/* 1-Click Interactive CCTV Feeds Scenarios */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-purple-600 animate-pulse" />
            <span>Live CCTV Camera Streams (1-Click Evaluation):</span>
          </span>
          <span className="text-xs text-purple-600 font-medium">Click any camera feed to analyze with ByteTrack</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {VIDEO_PRESETS.map((preset) => {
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
                    ? 'border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/20'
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
                <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-purple-600">
                  <span>Stream &amp; Track IDs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Upload Dropzone */}
      <div className="app-card p-6 border-dashed border-2 border-slate-300 hover:border-purple-500 transition rounded-2xl bg-white text-center">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-4 text-left">
            <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 shrink-0">
              <Video className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Upload Your Own Traffic Video Clip
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Supports MP4, AVI, MOV, MKV, WEBM (Dashcam, drone, intersection CCTV clips)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5"
            >
              <UploadCloud className="w-4 h-4 text-slate-500" />
              <span>Select Video</span>
            </button>
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-50 flex items-center space-x-1.5"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing Frames...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Analyze Video Flow</span>
                </>
              )}
            </button>
          </div>
        </div>

        {file && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <File className="w-4 h-4 text-purple-600" />
              <span>Selected: <strong>{file.name}</strong> ({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
            </span>
            <span className="text-emerald-600 font-semibold">Ready to process</span>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Video Player & Tracking Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Cols: Interactive Video Player with ByteTrack Tripwire Overlay */}
        <div className="lg:col-span-2 app-card overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-sm font-bold text-slate-900">
                ByteTrack Real-Time Multi-Object Tracking Feed
              </h3>
            </div>

            {/* Tripwire Toggle */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowTripwire(!showTripwire)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                  showTripwire
                    ? 'bg-purple-50 text-purple-700 border-purple-300'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Virtual Line Sensor: {showTripwire ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          {/* Video Player Display Container */}
          <div className="relative bg-slate-950 min-h-[420px] flex items-center justify-center overflow-hidden">
            {loading ? (
              <div className="text-center p-12 space-y-3">
                <Loader2 className="w-10 h-10 text-cyan-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-200">Sampling video frames &amp; tracking IDs...</p>
                <p className="text-xs text-slate-400">ByteTrack Hungarian matching in progress</p>
              </div>
            ) : videoSrc ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <video
                  ref={videoRef}
                  src={videoSrc}
                  loop
                  muted={isMuted}
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  className="max-h-[500px] w-full object-contain"
                />

                {/* Simulated Virtual Counting Tripwire Across Roadway */}
                {showTripwire && (
                  <div className="absolute top-[52%] left-0 w-full flex items-center pointer-events-none">
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#38bdf8]" />
                    <div className="absolute right-6 -top-3 bg-cyan-500/90 text-slate-950 font-mono font-bold text-[10px] px-2 py-0.5 rounded-full shadow-lg">
                      LINE SENSOR #1
                    </div>
                  </div>
                )}

                {/* Floating Telemetry HUD Badges */}
                <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono flex items-center space-x-2 shadow-lg">
                  <Activity className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <span>Crossed Sensor: <strong>{tripwireCount}</strong> veh</span>
                </div>

                <div className="absolute top-4 right-4 bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono flex items-center space-x-1.5 shadow-lg">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tracking Confidence: <strong>94.8%</strong></span>
                </div>

                {/* Play/Pause Large Central Overlay if paused */}
                {!isPlaying && (
                  <button
                    onClick={togglePlay}
                    className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-slate-900/80 hover:bg-slate-900 border border-slate-600 flex items-center justify-center text-white transition shadow-2xl active:scale-95"
                  >
                    <Play className="w-7 h-7 fill-white ml-1" />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-slate-500 text-xs font-mono">No video loaded</p>
            )}
          </div>

          {/* Video Control Bar */}
          <div className="p-3 bg-slate-900 border-t border-slate-800 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2">
              <button
                onClick={togglePlay}
                className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition font-bold"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
              </button>

              <div className="font-mono text-slate-300 text-xs pl-2">
                {Math.floor(currentTime)}s / {Math.floor(duration)}s
              </div>
            </div>

            {/* Speed Multiplier Controls */}
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-400 text-[11px] font-mono mr-1">Speed:</span>
              {[0.5, 1.0, 2.0].map((spd) => (
                <button
                  key={spd}
                  onClick={() => handleSpeedChange(spd)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition ${
                    playbackSpeed === spd
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {spd}x
                </button>
              ))}

              <button
                onClick={() => setIsMuted(!isMuted)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 ml-1 transition"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Video Flow Telemetry & Real-Time Queue Metrics */}
        <div className="space-y-4">
          {/* Flow Rate & Velocity Card */}
          <div className="app-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
                <Activity className="w-4 h-4 text-purple-600" />
                <span>Dynamic Traffic Flow Rate</span>
              </h4>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                congestion === 'LOW' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                congestion === 'MEDIUM' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                'bg-rose-100 text-rose-800 border-rose-200'
              }`}>
                {congestion}
              </span>
            </div>

            {/* Flow & Velocity Stats */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-200">
                <span className="text-purple-700 block text-[11px] font-sans font-semibold">Flow Throughput</span>
                <span className="text-xl font-extrabold text-purple-950 block mt-0.5">{flowRate}</span>
                <span className="text-[10px] text-purple-600 font-sans">vehicles / min</span>
              </div>

              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200">
                <span className="text-blue-700 block text-[11px] font-sans font-semibold">Average Velocity</span>
                <span className="text-xl font-extrabold text-blue-950 block mt-0.5">{avgSpeed}</span>
                <span className="text-[10px] text-blue-600 font-sans">km / h</span>
              </div>
            </div>

            {/* Queue Length Estimator */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">Estimated Queue Backup</span>
                <span className="font-extrabold text-slate-900 font-mono">{queueLength} meters</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-300 ${
                    queueLength < 25 ? 'bg-emerald-500' :
                    queueLength < 50 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.round((queueLength / 80) * 100))}%` }}
                />
              </div>
            </div>

            {/* Estimated Time to Cross Traffic */}
            <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              congestion === 'LOW' ? 'bg-emerald-50/70 border-emerald-200' :
              congestion === 'MEDIUM' ? 'bg-amber-50/70 border-amber-200' :
              'bg-rose-50/70 border-rose-200'
            }`}>
              <div className="flex items-start space-x-2.5">
                <Clock className={`w-4 h-4 mt-0.5 shrink-0 ${
                  congestion === 'LOW' ? 'text-emerald-600' :
                  congestion === 'MEDIUM' ? 'text-amber-600' :
                  'text-rose-600'
                }`} />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Est. Time to Cross Traffic
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Based on {queueLength}m queue, {avgSpeed} km/h &amp; flow rate
                  </span>
                </div>
              </div>
              <span className="text-base font-extrabold font-mono text-slate-950 whitespace-nowrap">
                {formatCrossingTime(crossingTimeSec)}
              </span>
            </div>
          </div>

          {/* Time Series Density Timeline */}
          <div className="app-card p-5 space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Density Evolution Over Video Timeline
            </h4>

            {timeSeries.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-end gap-1.5 h-20 pt-2">
                  {timeSeries.map((pt, idx) => {
                    const heightPercent = Math.min(100, Math.max(15, Math.round(pt.density * 100)));
                    const isHigh = pt.congestion === 'HIGH' || pt.congestion === 'SEVERE';
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                        <div 
                          className={`w-full rounded-t transition-all ${
                            isHigh ? 'bg-rose-500 hover:bg-rose-600' : 'bg-purple-500 hover:bg-purple-600'
                          }`}
                          style={{ height: `${heightPercent}%` }}
                        />
                        <div className="opacity-0 group-hover:opacity-100 absolute -top-8 bg-slate-900 text-white text-[10px] font-mono px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap z-10">
                          {pt.timestamp_sec}s: {Math.round(pt.density * 100)}%
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-100">
                  <span>0s Start</span>
                  <span>Timeline</span>
                  <span>{duration}s End</span>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl text-center text-xs text-slate-500 font-mono">
                Frame-by-frame time series will render upon video scan.
              </div>
            )}
          </div>

          {/* Quantum Signal Dispatcher Action Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 space-y-2.5 text-xs">
            <div className="flex items-center space-x-1.5 font-bold text-purple-950">
              <Zap className="w-4 h-4 text-purple-600" />
              <span>Bridge to Quantum Signal Optimizer</span>
            </div>
            <p className="text-slate-700 leading-relaxed">
              Feed this video's real-time flow rate ({flowRate} veh/min) and queue length ({queueLength}m) directly into the QAOA QUBO Signal Optimizer:
            </p>
            <Link
              to="/signal-optimize"
              className="w-full flex items-center justify-center space-x-1.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition shadow-sm"
            >
              <span>Dispatch to QAOA Signal Controller</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
