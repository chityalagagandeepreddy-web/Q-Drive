import React from 'react';
import MetricCard from '../components/common/MetricCard';
import { Car, Truck, Bus, Bike, Gauge, AlertTriangle } from 'lucide-react';

export default function ImageAnalysisPage({ data }) {
  const analysis = data || {
    filename: "sample_traffic.jpg",
    vehicle_counts: { total: 28, cars: 18, buses: 3, trucks: 2, motorcycles: 4, bicycles: 1 },
    density: 0.58,
    congestion_level: "MEDIUM",
  };

  const counts = analysis.vehicle_counts || {};

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-white">Traffic Image Vehicle Detection</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          YOLO-based object detection, classification, density calculation & congestion estimation.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Total Vehicles" value={counts.total || 0} icon={Car} color="cyan" />
        <MetricCard title="Cars" value={counts.cars || 0} icon={Car} color="blue" />
        <MetricCard title="Buses & Trucks" value={(counts.buses || 0) + (counts.trucks || 0)} icon={Bus} color="purple" />
        <MetricCard title="Density Score" value={(analysis.density || 0).toFixed(2)} icon={Gauge} color="amber" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 glass-panel p-6 rounded-xl border border-dark-border space-y-4">
          <h3 className="text-base font-bold text-white font-mono">Annotated Vehicle Bounding Boxes</h3>
          <div className="relative rounded-lg overflow-hidden border border-dark-border bg-slate-950 h-80 flex items-center justify-center">
            <div className="text-center p-6 space-y-2">
              <Car className="w-12 h-12 text-cyan-400 mx-auto animate-pulse" />
              <p className="text-sm font-mono text-slate-300">YOLO Vehicle Detection Bounding Overlay</p>
              <p className="text-xs text-slate-500 font-mono">{counts.cars} Cars, {counts.buses} Buses, {counts.trucks} Trucks, {counts.motorcycles} Motorcycles</p>
            </div>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-xl border border-dark-border space-y-6">
          <h3 className="text-base font-bold text-white font-mono">Traffic Analytics</h3>
          <div className="space-y-4">
            <div>
              <span className="text-xs text-slate-400 font-mono uppercase">Congestion Level</span>
              <div className="mt-1 px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-700/50 text-amber-300 font-bold text-sm flex items-center justify-between">
                <span>{analysis.congestion_level || "MEDIUM"}</span>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>
            </div>

            <div className="space-y-2 text-xs font-mono text-slate-300">
              <div className="flex justify-between py-1 border-b border-dark-border">
                <span>Cars</span>
                <span className="text-white font-bold">{counts.cars || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-dark-border">
                <span>Buses</span>
                <span className="text-white font-bold">{counts.buses || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-dark-border">
                <span>Trucks</span>
                <span className="text-white font-bold">{counts.trucks || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-dark-border">
                <span>Motorcycles</span>
                <span className="text-white font-bold">{counts.motorcycles || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
