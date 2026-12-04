import React, { useState } from 'react';
import { Sliders, Cpu, Play, CheckCircle } from 'lucide-react';
import { optimizeSignalClassical, optimizeSignalQAOA } from '../services/api';

export default function SignalOptimizePage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleRunOptimization = async () => {
    setLoading(true);
    try {
      const classical = await optimizeSignalClassical({});
      const qaoa = await optimizeSignalQAOA({});
      setResult({ classical, qaoa });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-white">Traffic Signal Timing Optimization</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          QUBO formulation & green phase duration allocation (Classical SciPy vs Qiskit QAOA).
        </p>
      </div>

      <div className="glass-panel p-6 rounded-xl border border-dark-border space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white font-mono flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <span>Green Phase Allocation Settings</span>
          </h3>
          <button
            onClick={handleRunOptimization}
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-semibold text-sm transition shadow-lg shadow-cyan-500/20 disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{loading ? "Running Solvers..." : "Optimize Signals"}</span>
          </button>
        </div>

        {result && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            <div className="p-5 rounded-xl bg-dark-card border border-dark-border space-y-3">
              <h4 className="text-sm font-bold text-cyan-400 font-mono flex items-center space-x-2">
                <CheckCircle className="w-4 h-4" />
                <span>Classical Solution</span>
              </h4>
              <div className="text-xs font-mono space-y-1 text-slate-300">
                <p>Objective Value: <span className="text-white font-bold">{result.classical.result.objective_value}</span></p>
                <p>Runtime: <span className="text-white font-bold">{result.classical.result.runtime_ms} ms</span></p>
                <p>Allocated Green Times:</p>
                <pre className="p-2 rounded bg-slate-950 text-cyan-300 mt-1">{JSON.stringify(result.classical.signal_timings, null, 2)}</pre>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-dark-card border border-purple-800/40 space-y-3">
              <h4 className="text-sm font-bold text-purple-400 font-mono flex items-center space-x-2">
                <Cpu className="w-4 h-4" />
                <span>QAOA Quantum Solution</span>
              </h4>
              <div className="text-xs font-mono space-y-1 text-slate-300">
                <p>Objective Value: <span className="text-white font-bold">{result.qaoa.result.objective_value}</span></p>
                <p>Runtime: <span className="text-white font-bold">{result.qaoa.result.runtime_ms} ms</span></p>
                <p>Qubits / Depth: <span className="text-white font-bold">{result.qaoa.result.num_qubits} Qubits / p={result.qaoa.result.circuit_depth}</span></p>
                <pre className="p-2 rounded bg-slate-950 text-purple-300 mt-1">{JSON.stringify(result.qaoa.signal_timings, null, 2)}</pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
