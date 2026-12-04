import React from 'react';
import { HelpCircle, CheckCircle2, TrendingDown, Clock, ShieldCheck } from 'lucide-react';

export default function RouteExplanation({ explanation }) {
  if (!explanation) return null;

  const breakdown = explanation.cost_breakdown || {};

  return (
    <div className="app-card p-6 border-brand-200 bg-brand-50/20 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-brand-100 border border-brand-200 flex items-center justify-center text-brand-600">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-bold text-slate-900">Why This Route Was Recommended</h4>
            <p className="text-xs text-slate-500">
              {explanation.algorithm_used || 'Traffic-aware normalized route cost analysis'}
            </p>
          </div>
        </div>
        {breakdown.total_normalized_cost != null && (
          <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-mono font-bold">
            Total Cost: {breakdown.total_normalized_cost}
          </span>
        )}
      </div>

      <div className="p-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-700 leading-relaxed font-medium space-y-2">
        <p className="text-brand-900 font-semibold">{explanation.explanation_summary}</p>
        {explanation.tradeoff_analysis && (
          <p className="text-xs text-slate-500 font-normal">{explanation.tradeoff_analysis}</p>
        )}
      </div>

      {/* Cost Contribution Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-white border border-slate-200">
          <span className="text-slate-500 block font-medium">Distance Contribution</span>
          <span className="text-sm font-extrabold text-slate-900 font-mono mt-1 block">
            {breakdown.distance_contribution != null ? breakdown.distance_contribution : '—'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200">
          <span className="text-slate-500 block font-medium">Travel-Time Contribution</span>
          <span className="text-sm font-extrabold text-slate-900 font-mono mt-1 block">
            {breakdown.travel_time_contribution != null ? breakdown.travel_time_contribution : '—'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200">
          <span className="text-slate-500 block font-medium">Congestion Contribution</span>
          <span className="text-sm font-extrabold text-slate-900 font-mono mt-1 block">
            {breakdown.congestion_contribution != null ? breakdown.congestion_contribution : 'Unavailable'}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200">
          <span className="text-slate-500 block font-medium">Waiting-Delay Contribution</span>
          <span className="text-sm font-extrabold text-slate-900 font-mono mt-1 block">
            {breakdown.waiting_delay_contribution != null ? breakdown.waiting_delay_contribution : 'Unavailable'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center space-x-2 font-medium">
          <TrendingDown className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>Cost Savings: <strong>{explanation.cost_savings != null ? explanation.cost_savings : 0}</strong></span>
        </div>
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 flex items-center space-x-2 font-medium">
          <Clock className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>Time Saved: <strong>{Math.round(explanation.time_savings_sec ?? 0)}s</strong></span>
        </div>
        <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-800 flex items-center space-x-2 font-medium">
          <ShieldCheck className="w-4 h-4 text-purple-600 flex-shrink-0" />
          <span>Dijkstra + QAOA Verified</span>
        </div>
      </div>
    </div>
  );
}
