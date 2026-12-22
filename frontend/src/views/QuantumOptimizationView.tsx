import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Atom, Info, Play, RefreshCw, Scale } from 'lucide-react';
import { KpiCard, StatusPill } from '../components/Badge';
import type { ObjectiveWeights, ScenarioBundle, SolverMode } from '../types/astra';

interface FairnessPoint {
  delta_fairness: number;
  jains_fairness_index: number;
  min_isolated_coverage_pct: number;
  avg_response_time_min: number;
  coverage_pct: number;
  unmet_demand: number;
  objective_value: number;
}

interface Props {
  bundle: ScenarioBundle;
  weights: ObjectiveWeights;
  solverMode: SolverMode;
  qaoaLayers: number;
  shots: number;
  loading: boolean;
  onChangeWeights: (w: ObjectiveWeights) => void;
  onChangeSolverMode: (m: SolverMode) => void;
  onChangeLayers: (p: number) => void;
  onChangeShots: (s: number) => void;
  onRunAnalysis: () => void;
  onRunFairnessSweep: () => Promise<{ scenario_id: string; points: FairnessPoint[] }>;
}

export const QuantumOptimizationView: React.FC<Props> = ({
  bundle,
  weights,
  solverMode,
  qaoaLayers,
  shots,
  loading,
  onChangeWeights,
  onChangeSolverMode,
  onChangeLayers,
  onChangeShots,
  onRunAnalysis,
  onRunFairnessSweep,
}) => {
  const { latest_run } = bundle;
  const qm = latest_run?.quantum_metrics;
  const cm = latest_run?.classical_metrics;
  const qd = latest_run?.qaoa_details;
  const [showAscii, setShowAscii] = useState(false);
  const [sweepPoints, setSweepPoints] = useState<FairnessPoint[] | null>(null);
  const [sweepLoading, setSweepLoading] = useState(false);

  const handleSweep = async () => {
    setSweepLoading(true);
    try {
      const res = await onRunFairnessSweep();
      setSweepPoints(res.points);
    } finally {
      setSweepLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Atom className="w-5 h-5 text-violet-400" />
            Hybrid Quantum-Classical Optimization (QUBO + QAOA)
          </h1>
          <p className="text-xs text-slate-400">
            Real Qiskit 2.5.1 + AerSimulator execution benchmarked directly against an exact classical solver under identical constraints.
          </p>
        </div>
        <button
          onClick={onRunAnalysis}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
        >
          {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          Execute Solver Benchmark
        </button>
      </div>

      {/* Honest scientific notice */}
      <div className="rounded-lg bg-violet-500/10 border border-violet-500/35 px-4 py-2.5 flex items-start gap-2.5 text-xs text-violet-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-violet-400" />
        <div>
          <strong>Scientific Honesty Notice:</strong> QAOA runs on a noise-free local <span className="font-mono">Qiskit AerSimulator</span> (not physical quantum hardware). Reported runtime includes simulator and COBYLA loop overhead. <strong>No quantum advantage or speedup is claimed.</strong>
        </div>
      </div>

      {/* Formulation + Interactive Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 panel-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">QUBO Formulation (Plain Language + Math)</h2>
          <div className="rounded-lg bg-[#091221] border border-slate-800 p-3 font-mono text-xs text-sky-200">
            Minimize: J = α·T + β·U + γ·R + δ·F + P_feas
            <div className="text-[10px] text-slate-400 mt-1">
              x(r,z) ∈ {'{0,1}'} • Ising map: x_k = (1 − Z_k) / 2
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Each qubit represents a feasible <strong>(resource → zone)</strong> dispatch option. The solver balances faster arrival (<strong>T</strong>), less unmet priority demand (<strong>U</strong>), lower flood-route risk (<strong>R</strong>), and equitable coverage for isolated communities (<strong>F</strong>), while penalizing double-assignments.
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Solver Mode</span>
              <select
                value={solverMode}
                onChange={(e) => onChangeSolverMode(e.target.value as SolverMode)}
                className="w-full rounded bg-[#091221] border border-slate-700 px-2 py-1.5 text-slate-100"
              >
                <option value="both">Both (Compare QAOA + Classical)</option>
                <option value="hybrid_qaoa">Hybrid QAOA Only</option>
                <option value="classical_exact">Exact Classical Only</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">QAOA Layers (p)</span>
              <select
                value={qaoaLayers}
                onChange={(e) => onChangeLayers(Number(e.target.value))}
                className="w-full rounded bg-[#091221] border border-slate-700 px-2 py-1.5 text-slate-100"
              >
                <option value={1}>p = 1 (Shallow)</option>
                <option value={2}>p = 2 (Balanced)</option>
                <option value={3}>p = 3 (Deeper)</option>
              </select>
            </label>
            <label className="space-y-1 col-span-2">
              <span className="text-[11px] text-slate-400">Measurement Shots: <strong className="text-sky-300 font-mono">{shots}</strong></span>
              <input
                type="range"
                min={128}
                max={2048}
                step={128}
                value={shots}
                onChange={(e) => onChangeShots(Number(e.target.value))}
                className="w-full accent-violet-500"
              />
            </label>
          </div>
        </div>

        <div className="lg:col-span-7 panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Objective Weights &amp; Uncertainty Buffer</h2>
            <span className="text-[10px] font-mono text-slate-400">Live tunable before re-solve</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {[
              { key: 'alpha_time' as const, label: 'α — Response Time Penalty', min: 0, max: 5, step: 0.2, desc: 'Prefer shorter travel times' },
              { key: 'beta_unmet' as const, label: 'β — Unmet Critical Demand', min: 1, max: 10, step: 0.5, desc: 'Prioritize high-priority coverage' },
              { key: 'gamma_risk' as const, label: 'γ — Flood-Route Risk', min: 0, max: 5, step: 0.2, desc: 'Avoid flood-adjacent corridors' },
              { key: 'delta_fairness' as const, label: 'δ — Fairness / Isolation', min: 0, max: 6, step: 0.2, desc: 'Protect isolated settlements' },
              { key: 'uncertainty_lambda' as const, label: 'λ — Uncertainty Buffer', min: 0, max: 1, step: 0.05, desc: 'Safety margin for uncertain demand' },
              { key: 'churn_penalty' as const, label: 'λ_churn — Stability Penalty', min: 0, max: 4, step: 0.2, desc: 'Penalize unnecessary unit reshuffling' },
            ].map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-200 font-medium">{item.label}</span>
                  <span className="font-mono text-sky-300">{weights[item.key].toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={weights[item.key]}
                  onChange={(e) => onChangeWeights({ ...weights, [item.key]: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
                <div className="text-[10px] text-slate-500">{item.desc}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-800 text-xs text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={weights.use_warm_start}
                onChange={(e) => onChangeWeights({ ...weights, use_warm_start: e.target.checked })}
                className="accent-violet-500"
              />
              Warm-Start QAOA Angles (γ*, β*)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={weights.use_depth_physics}
                onChange={(e) => onChangeWeights({ ...weights, use_depth_physics: e.target.checked })}
                className="accent-sky-500"
              />
              Pregnolato (2017) Vehicle Depth Physics
            </label>
          </div>
        </div>
      </div>

      {/* QAOA Circuit Telemetry & Benchmark */}
      {latest_run && (
        <>
          {qd && (
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              <KpiCard label="Active Qubits" value={qd.num_qubits} subtext={`Pruned from ${qd.num_full_variables} vars`} accent="violet" />
              <KpiCard label="Circuit Depth" value={qd.circuit_depth} subtext={`p = ${qd.qaoa_layers} layers`} accent="sky" />
              <KpiCard label="Shots Sampled" value={qd.shots} subtext={`${qd.feasibility_rate_pct}% feasible`} accent="emerald" />
              <KpiCard label="Ising Terms" value={`${qd.num_linear_terms} + ${qd.num_quadratic_terms}`} subtext="Linear (Z) + ZZ couplers" accent="sky" />
              <KpiCard label="Best Bitstring" value={qd.best_bitstring.slice(0, 12)} subtext={`Energy: ${qd.best_energy}`} accent="violet" />
              <KpiCard label="Optimizer Iters" value={qd.optimizer_iterations} subtext={qd.warm_started ? 'Warm-started from prior replay' : 'Cold linear-ramp start'} accent="amber" />
            </div>
          )}

          {qd && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              <StatusPill label={`Adaptive QUBO Penalty: ${qd.penalty_scale?.toFixed(2) ?? '6.50'}`} tone="sky" />
              <StatusPill label={qd.warm_started ? 'QAOA Warm-Start: ACTIVE' : 'QAOA Warm-Start: COLD'} tone={qd.warm_started ? 'emerald' : 'slate'} />
              <StatusPill label={weights.use_depth_physics ? 'Pregnolato Depth Physics: ON' : 'Flat Speed Multipliers'} tone={weights.use_depth_physics ? 'violet' : 'slate'} />
              <StatusPill label={`Plan Churn: ${qm?.churn_count ?? cm?.churn_count ?? 0} changes (λ=${weights.churn_penalty.toFixed(1)})`} tone="amber" />
            </div>
          )}

          {/* Fairness vs Efficiency Pareto Sweep */}
          <div className="panel-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Fairness vs. Efficiency Pareto Sweep (δ = 0 → 6)</h2>
                <p className="text-[11px] text-slate-400">
                  Measures horizontal &amp; vertical fairness trade-off (Jain index &amp; min isolated-zone coverage vs. Avg ETA).
                </p>
              </div>
              <button
                onClick={handleSweep}
                disabled={sweepLoading}
                className="text-xs px-3 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 cursor-pointer"
              >
                {sweepLoading ? 'Sweeping…' : 'Run Fairness Sweep'}
              </button>
            </div>
            {sweepPoints && (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sweepPoints} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="delta_fairness" stroke="#94a3b8" fontSize={11} label={{ value: 'δ (Fairness Weight)', position: 'insideBottomRight', offset: -2, fill: '#94a3b8', fontSize: 10 }} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0d1729', border: '1px solid #1e3252', borderRadius: 8, fontSize: 11 }} />
                    <Line type="monotone" dataKey="min_isolated_coverage_pct" name="Min Isolated Cov (%)" stroke="#10b981" strokeWidth={2} isAnimationActive={false} />
                    <Line type="monotone" dataKey="avg_response_time_min" name="Avg ETA (min)" stroke="#f59e0b" strokeWidth={2} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Side-by-Side Comparison */}
          <div className="panel-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">Quantum vs. Classical Comparison (Identical Inputs &amp; Constraints)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="py-2 pr-3">Solver</th>
                    <th className="py-2 pr-3">Objective J ↓</th>
                    <th className="py-2 pr-3">Coverage</th>
                    <th className="py-2 pr-3">Unmet</th>
                    <th className="py-2 pr-3">Avg ETA</th>
                    <th className="py-2 pr-3">Jain Fairness</th>
                    <th className="py-2 pr-3">Feasible</th>
                    <th className="py-2">Runtime (ms)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {qm && (
                    <tr className="bg-violet-500/5">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-violet-200">{qm.solver_name}</div>
                        <div className="text-[10px] text-slate-400">{qm.backend}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-100">{qm.objective_value.toFixed(4)}</td>
                      <td className="py-2.5 pr-3 font-mono">{qm.coverage_pct.toFixed(1)}%</td>
                      <td className="py-2.5 pr-3 font-mono">{qm.unmet_demand}</td>
                      <td className="py-2.5 pr-3 font-mono">{qm.avg_response_time_min}m</td>
                      <td className="py-2.5 pr-3 font-mono">{qm.jains_fairness_index.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">
                        <StatusPill label={qm.feasible ? 'Feasible' : 'Violation'} tone={qm.feasible ? 'emerald' : 'rose'} />
                      </td>
                      <td className="py-2.5 font-mono">{qm.runtime_ms.toFixed(1)} ms</td>
                    </tr>
                  )}
                  {cm && (
                    <tr>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-emerald-200">{cm.solver_name}</div>
                        <div className="text-[10px] text-slate-400">{cm.backend}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-100">{cm.objective_value.toFixed(4)}</td>
                      <td className="py-2.5 pr-3 font-mono">{cm.coverage_pct.toFixed(1)}%</td>
                      <td className="py-2.5 pr-3 font-mono">{cm.unmet_demand}</td>
                      <td className="py-2.5 pr-3 font-mono">{cm.avg_response_time_min}m</td>
                      <td className="py-2.5 pr-3 font-mono">{cm.jains_fairness_index.toFixed(3)}</td>
                      <td className="py-2.5 pr-3">
                        <StatusPill label={cm.feasible ? 'Feasible' : 'Violation'} tone={cm.feasible ? 'emerald' : 'rose'} />
                      </td>
                      <td className="py-2.5 font-mono">{cm.runtime_ms.toFixed(1)} ms</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {qd && (
            <>
              {/* Circuit Layer Schematic */}
              <div className="panel-card p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-white">QAOA Circuit Architecture</h2>
                    <p className="text-[11px] text-slate-400">
                      Optimal angles: γ = [{qd.best_gamma.map((v) => v.toFixed(3)).join(', ')}] • β = [{qd.best_beta.map((v) => v.toFixed(3)).join(', ')}]
                    </p>
                  </div>
                  <button
                    onClick={() => setShowAscii((v) => !v)}
                    className="text-xs px-2.5 py-1 rounded bg-[#111e34] border border-slate-700 hover:border-violet-400 text-slate-300 cursor-pointer"
                  >
                    {showAscii ? 'Hide Qiskit ASCII' : 'Show Qiskit ASCII Diagram'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pb-1">
                  {qd.circuit_layers_json.map((blk, i) => {
                    const col =
                      blk.type === 'init'
                        ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                        : blk.type === 'cost'
                        ? 'border-violet-500/50 bg-violet-500/15 text-violet-200'
                        : blk.type === 'mixer'
                        ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-200'
                        : 'border-amber-500/50 bg-amber-500/12 text-amber-200';
                    return (
                      <React.Fragment key={i}>
                        <div className={`rounded-lg border px-3 py-2 min-w-[125px] flex-1 max-w-[200px] ${col}`}>
                          <div className="font-mono font-semibold text-xs">{blk.label}</div>
                          <div className="text-[10px] opacity-80 mt-0.5 leading-snug">{blk.detail}</div>
                        </div>
                        {i < qd.circuit_layers_json.length - 1 && (
                          <span className="text-slate-600 font-mono text-sm">→</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {showAscii && (
                  <pre className="rounded-lg bg-[#050a14] border border-slate-800 p-3 text-[10px] text-sky-200 overflow-x-auto max-h-64">
                    {qd.circuit_ascii}
                  </pre>
                )}
              </div>

              {/* Histogram + Convergence */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 panel-card p-4 space-y-2">
                  <h2 className="text-sm font-semibold text-white">AerSimulator Measurement Distribution (Top Bitstrings)</h2>
                  <p className="text-[11px] text-slate-400">Green = feasible allocation • Rose = constraint violation penalized in QUBO.</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={qd.measurement_distribution} margin={{ top: 10, right: 10, left: -12, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="bitstring" stroke="#94a3b8" fontSize={9} angle={-35} textAnchor="end" interval={0} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip
                          contentStyle={{ background: '#0d1729', border: '1px solid #1e3252', borderRadius: 8, fontSize: 11 }}
                        />
                        <Bar dataKey="count" name="Shot Count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                          {qd.measurement_distribution.map((entry, idx) => (
                            <Cell key={idx} fill={entry.feasible ? '#10b981' : '#f43f5e'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 panel-card p-4 space-y-2">
                  <h2 className="text-sm font-semibold text-white">COBYLA Energy Convergence ⟨H_C⟩</h2>
                  <p className="text-[11px] text-slate-400">Expectation value across parameter optimization steps.</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={qd.energy_convergence} margin={{ top: 10, right: 10, left: -12, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="iter" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} domain={['auto', 'auto']} />
                        <Tooltip contentStyle={{ background: '#0d1729', border: '1px solid #1e3252', borderRadius: 8, fontSize: 11 }} />
                        <Line type="monotone" dataKey="energy" stroke="#a78bfa" strokeWidth={2} dot={{ r: 3, fill: '#a78bfa' }} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Decision Variables Table */}
              <div className="panel-card p-4 space-y-3">
                <h2 className="text-sm font-semibold text-white">QUBO Decision Variables &amp; Ising Linear Fields (h_i)</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                        <th className="py-2 pr-3">Qubit</th>
                        <th className="py-2 pr-3">Resource</th>
                        <th className="py-2 pr-3">Target Zone</th>
                        <th className="py-2 pr-3">Q[i,i]</th>
                        <th className="py-2 pr-3">Ising h_i</th>
                        <th className="py-2 pr-3">ETA</th>
                        <th className="py-2 pr-3">Risk</th>
                        <th className="py-2">Bit Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {qd.qubo_preview.map((row) => (
                        <tr key={row.var} className={row.selected ? 'bg-emerald-500/5' : ''}>
                          <td className="py-2 pr-3 font-mono text-violet-300">{row.var}</td>
                          <td className="py-2 pr-3 text-slate-200">{row.resource}</td>
                          <td className="py-2 pr-3 text-slate-300">{row.zone}</td>
                          <td className="py-2 pr-3 font-mono">{row.diag_q.toFixed(3)}</td>
                          <td className="py-2 pr-3 font-mono">{row.h_ising.toFixed(3)}</td>
                          <td className="py-2 pr-3 font-mono">{row.travel_min}m</td>
                          <td className="py-2 pr-3 font-mono">{row.risk.toFixed(2)}</td>
                          <td className="py-2">
                            <StatusPill label={row.selected ? 'x = 1 (SELECTED)' : 'x = 0'} tone={row.selected ? 'emerald' : 'slate'} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
