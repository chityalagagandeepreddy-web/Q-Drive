import React from 'react';
import MetricCard from '../components/common/MetricCard';
import { Video, Activity, Gauge, Clock, Flame } from 'lucide-react';

export default function VideoAnalysisPage({ data }) {
  const analysis = data || {
    filename: "sample_traffic.mp4",
    vehicle_counts: { total: 42, cars: 26, buses: 4, trucks: 3, motorcycles: 7, bicycles: 2 },
    density: 0.68,
    flow_rate: 36.5,
    avg_speed_kmh: 28.4,
    queue_length_meters: 42.0,
    congestion_level: "HIGH"
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-white">Video Vehicle Detection & Object Tracking</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          Frame-by-frame YOLO detection + ByteTrack tracking IDs, flow rate & queue estimation.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Flow Rate" value={`${analysis.flow_rate} veh/min`} icon={Activity} color="emerald" />
        <MetricCard title="Avg Speed" value={`${analysis.avg_speed_kmh} km/h`} icon={Gauge} color="blue" />
        <MetricCard title="Queue Length" value={`${analysis.queue_length_meters} m`} icon={Clock} color="purple" />
        <MetricCard title="Congestion Level" value={analysis.congestion_level} icon={Flame} color="rose" />
      </div>

      <div className="glass-panel p-6 rounded-xl border border-dark-border space-y-4">
        <h3 className="text-base font-bold text-white font-mono flex items-center space-x-2">
          <Video className="w-5 h-5 text-cyan-400" />
          <span>Frame-by-Frame ByteTrack Tracking Streams</span>
        </h3>
        <div className="relative rounded-lg overflow-hidden border border-dark-border bg-slate-950 h-80 flex items-center justify-center">
          <div className="text-center p-6 space-y-2">
            <Activity className="w-12 h-12 text-cyan-400 mx-auto animate-pulse" />
            <p className="text-sm font-mono text-slate-300">Multi-Object Vehicle Tracking (IDs #1 - #42)</p>
            <p className="text-xs text-slate-500 font-mono">Unique Vehicles Tracked: {analysis.vehicle_counts.total} | Flow Rate: {analysis.flow_rate} v/m</p>
          </div>
        </div>
      </div>
    </div>
  );
}
