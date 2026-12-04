import React from 'react';

export default function MetricCard({ title, value, unit, icon: Icon, trend, color = 'cyan' }) {
  const colorMap = {
    cyan: 'border-cyan-500/30 text-cyan-400 bg-cyan-500/10',
    blue: 'border-blue-500/30 text-blue-400 bg-blue-500/10',
    purple: 'border-purple-500/30 text-purple-400 bg-purple-500/10',
    emerald: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10',
    amber: 'border-amber-500/30 text-amber-400 bg-amber-500/10',
    rose: 'border-rose-500/30 text-rose-400 bg-rose-500/10',
  };

  return (
    <div className="glass-panel p-5 rounded-xl border border-dark-border relative overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider font-mono">
          {title}
        </span>
        {Icon && (
          <div className={`p-2 rounded-lg border ${colorMap[color]}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline space-x-2">
        <span className="text-2xl font-bold tracking-tight text-white font-mono">{value}</span>
        {unit && <span className="text-xs text-slate-400 font-mono">{unit}</span>}
      </div>

      {trend && (
        <div className="mt-2 text-xs text-slate-400 font-mono flex items-center space-x-1">
          <span>{trend}</span>
        </div>
      )}
    </div>
  );
}
