import React from 'react';
import MetricCard from '../components/common/MetricCard';
import { LayoutDashboard, Car, Activity, Flame, Clock } from 'lucide-react';

export default function TrafficDashboardPage({ demoData }) {
  const vision = demoData?.vision_analysis || {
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
        <h2 className="text-2xl font-bold text-white">Live Traffic Dashboard</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          Extracted real-time traffic statistics, queue lengths & congestion analytics.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Total Count" value={vision.vehicle_counts.total} icon={Car} color="cyan" />
        <MetricCard title="Traffic Density" value={(vision.density * 100).toFixed(0) + '%'} icon={Activity} color="amber" />
        <MetricCard title="Est. Queue" value={`${vision.queue_length_meters}m`} icon={Clock} color="purple" />
        <MetricCard title="Congestion Status" value={vision.congestion_level} icon={Flame} color="rose" />
      </div>

      <div className="glass-panel p-6 rounded-xl border border-dark-border space-y-4">
        <h3 className="text-base font-bold text-white font-mono">Traffic Flow Dynamics over Time</h3>
        <div className="h-64 bg-slate-950/60 rounded-lg border border-dark-border flex items-center justify-center p-6 text-center">
          <div className="space-y-2">
            <LayoutDashboard className="w-10 h-10 text-cyan-400 mx-auto" />
            <p className="text-sm font-mono text-slate-300">Time-Series Vehicle Density & Queue Chart</p>
            <p className="text-xs text-slate-500 font-mono">Sampled every 5s | Peak Congestion: HIGH at t=20s</p>
          </div>
        </div>
      </div>
    </div>
  );
}
