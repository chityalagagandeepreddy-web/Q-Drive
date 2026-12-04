import React from 'react';
import MetricCard from '../components/common/MetricCard';
import { GitCompare, Cpu, Clock, CheckCircle2, Award } from 'lucide-react';

export default function ComparisonPage({ demoData }) {
  const comp = demoData?.optimization_comparison || {
    classical: { objective_value: 124.5, runtime_ms: 1.85, feasibility: true },
    qaoa: { objective_value: 126.1, runtime_ms: 312.4, feasibility: true, circuit_depth: 14, num_qubits: 8 },
    approximation_ratio: 0.9873,
    summary_message: "Experimental benchmark completed: Classical optimizer was 168x faster, while QAOA achieved 98.7% solution quality on an 8-qubit instance."
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-white">Classical vs QAOA Benchmarks</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          Experimental comparison of solution quality, runtime, objective cost, and constraint satisfaction.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Approx Ratio" value={(comp.approximation_ratio * 100).toFixed(1) + '%'} icon={Award} color="emerald" />
        <MetricCard title="Classical Cost" value={comp.classical.objective_value} icon={CheckCircle2} color="cyan" />
        <MetricCard title="QAOA Cost" value={comp.qaoa.objective_value} icon={Cpu} color="purple" />
        <MetricCard title="QAOA Qubits" value={comp.qaoa.num_qubits || 8} icon={Clock} color="blue" />
      </div>

      <div className="glass-panel p-6 rounded-xl border border-dark-border space-y-4">
        <h3 className="text-base font-bold text-white font-mono flex items-center space-x-2">
          <GitCompare className="w-5 h-5 text-cyan-400" />
          <span>Experimental Benchmark Summary</span>
        </h3>
        <p className="text-sm font-mono text-slate-300 bg-dark-card p-4 rounded-lg border border-dark-border leading-relaxed">
          {comp.summary_message}
        </p>
      </div>
    </div>
  );
}
