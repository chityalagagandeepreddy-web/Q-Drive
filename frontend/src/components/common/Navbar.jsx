import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navigation, Cpu, Sparkles, ShieldCheck } from 'lucide-react';

export default function Navbar({ researchMode, onToggleResearchMode }) {
  const navigate = useNavigate();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-50 shadow-xs">
      {/* Brand Logo & Name */}
      <Link to="/" className="flex items-center space-x-3 group">
        <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-md shadow-brand-600/20 group-hover:bg-brand-700 transition">
          <Navigation className="w-5 h-5 fill-white" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xl font-bold tracking-tight text-slate-900 font-sans">Q-DRIVE</span>
            {researchMode && (
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-purple-100 text-purple-700 border border-purple-200 font-semibold">
                Research Mode
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">Smarter routes for everyday travel</p>
        </div>
      </Link>

      {/* Action Area */}
      <div className="flex items-center space-x-3">
        <button
          onClick={() => navigate('/route-optimize')}
          className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-sm transition shadow-sm"
        >
          <Navigation className="w-4 h-4 fill-white" />
          <span>Live Maps</span>
        </button>

        <button
          onClick={onToggleResearchMode}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
            researchMode
              ? 'bg-purple-50 text-purple-700 border-purple-200 font-semibold'
              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
          }`}
          title="Toggle Research Mode for technical graphs and solvers"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{researchMode ? 'Research Mode Active' : 'Research Mode'}</span>
        </button>
      </div>
    </header>
  );
}
