import React from 'react';
import { Info, Cpu, ShieldCheck, CheckCircle2, Sliders, Network, GitCompare, BarChart3 } from 'lucide-react';

export default function AboutPage({ researchMode, onToggleResearchMode }) {
  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Overview */}
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">About Q-DRIVE</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Q-DRIVE is an intelligent traffic and route optimization platform designed to help everyday drivers find better routes using live traffic information extracted from maps, photos, and video clips.
        </p>
      </div>

      {/* Everyday User Capabilities Card */}
      <div className="app-card p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 text-brand-600" />
          <span>Core Capabilities</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-600">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">1. Smart Route Planning</h4>
            <p className="text-xs">Evaluates candidate routes using Google Maps Platform and live traffic congestion observations.</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">2. Photo & Video Analysis</h4>
            <p className="text-xs">Extracts vehicle counts, queue lengths, and flow rates from uploaded road photos or video clips.</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">3. Explainable Recommendations</h4>
            <p className="text-xs">Explains why the recommended route was selected in simple, data-driven language.</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-bold text-slate-900">4. Privacy & Fallback Protections</h4>
            <p className="text-xs">Runs locally in your browser with full offline grid map fallback when external keys are unavailable.</p>
          </div>
        </div>
      </div>

      {/* Research Mode Controls Card */}
      <div className="app-card p-6 border-purple-200 bg-purple-50/30 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 border border-purple-200 flex items-center justify-center text-purple-700">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Research & Technical Mode</h3>
              <p className="text-xs text-slate-500">For academic review, paper evaluations, and deep technical demonstrations</p>
            </div>
          </div>

          <button
            onClick={onToggleResearchMode}
            className={`px-5 py-2.5 rounded-xl font-semibold text-xs transition shadow-xs ${
              researchMode
                ? 'bg-purple-700 hover:bg-purple-800 text-white'
                : 'bg-white hover:bg-slate-100 text-purple-700 border border-purple-300'
            }`}
          >
            {researchMode ? 'Disable Research Mode' : 'Enable Research Mode'}
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Enabling Research Mode unlocks advanced academic tabs in the sidebar: <strong>Traffic Network Topology</strong>, <strong>Signal Optimization</strong>, <strong>QUBO Formulations</strong>, <strong>Qiskit QAOA Quantum Solvers</strong>, and <strong>Classical vs QAOA Comparative Benchmarks</strong>.
        </p>

        {researchMode && (
          <div className="p-4 rounded-xl bg-white border border-purple-200 space-y-2 text-xs font-mono text-purple-900">
            <p className="font-bold text-purple-950">Research Objective & Methodology:</p>
            <p>
              "Can quantum optimization using QAOA provide competitive solutions for dynamic traffic route optimization when traffic-flow information is automatically extracted from uploaded road videos?"
            </p>
            <p className="text-[11px] text-slate-500 pt-1">
              Note: QAOA is evaluated experimentally on Qiskit Aer simulators without claiming artificial quantum speedup over classical exact solvers.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
