import React from 'react';
import { GitBranch } from 'lucide-react';

const STAGES = [
  { num: '01', title: 'Data Acquisition', sub: 'Sentinel-1 SAR, OSM Roads, DEM, Facilities, User Fleet', color: 'border-sky-500/45 bg-sky-500/10' },
  { num: '02', title: 'Preprocessing', sub: 'CRS alignment, raster normalization, missing-data checks', color: 'border-sky-500/45 bg-sky-500/10' },
  { num: '03', title: 'SAR Flood Mapping', sub: 'Log-ratio backscatter change detection + Otsu threshold', color: 'border-cyan-500/45 bg-cyan-500/10' },
  { num: '04', title: 'Geospatial Impact', sub: 'Flood overlap on settlements, roads, hospitals & shelters', color: 'border-amber-500/45 bg-amber-500/10' },
  { num: '05', title: 'Demand & Uncertainty', sub: 'd_eff = d_base × (1 + λ · u_i) risk-buffered demand', color: 'border-amber-500/45 bg-amber-500/10' },
  { num: '06', title: 'Network Accessibility', sub: 'Weighted NetworkX graph, blocked links & detour paths', color: 'border-emerald-500/45 bg-emerald-500/10' },
  { num: '07', title: 'QUBO Formulation', sub: 'J = αT + βU + γR + δF + P_feas → Ising (h, J, c)', color: 'border-violet-500/50 bg-violet-500/12' },
  { num: '08', title: 'Hybrid Quantum Solver', sub: 'Qiskit 2.5 QAOA (AerSimulator) vs. Exact Classical MILP', color: 'border-violet-500/50 bg-violet-500/12' },
  { num: '09', title: 'Response Plan & PDF', sub: 'Assignments, routes, fairness index, rationales & report', color: 'border-emerald-500/45 bg-emerald-500/10' },
  { num: '10', title: 'Resilience Replay', sub: 'Dynamic disruption → re-graph → re-QUBO → causal diff', color: 'border-rose-500/50 bg-rose-500/12' },
];

export const ArchitectureView: React.FC = () => (
  <div className="space-y-5">
    <div>
      <h1 className="text-lg font-bold text-white flex items-center gap-2">
        <GitBranch className="w-5 h-5 text-sky-400" />
        Architecture &amp; End-to-End Decision Workflow
      </h1>
      <p className="text-xs text-slate-400">
        Modular satellite-to-decision pipeline designed so new Indian regions plug in via JSON/GeoJSON configuration without changing UI code.
      </p>
    </div>

    <div className="panel-card p-5 space-y-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
        Closed-Loop Adaptive Pipeline
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {STAGES.map((st) => (
          <div key={st.num} className={`rounded-lg border p-3.5 ${st.color} space-y-1`}>
            <div className="text-[10px] font-mono text-slate-400">STAGE {st.num}</div>
            <div className="text-xs font-semibold text-white">{st.title}</div>
            <p className="text-[11px] text-slate-300 leading-snug">{st.sub}</p>
          </div>
        ))}
      </div>
      <div className="rounded-lg bg-[#091221] border border-dashed border-rose-500/40 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between flex-wrap gap-2">
        <span><strong>Feedback Loop:</strong> Stage 10 (Resilience Replay) feeds field reports, road closures, and flood shifts back into Stage 04 → Stage 08.</span>
        <span className="font-mono text-[10px] text-rose-300">↺ CLOSED ADAPTIVE LOOP</span>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-sky-300">Frontend Layer</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          React 19 + TypeScript + Tailwind CSS v4 command interface. Leaflet geospatial layers for India &amp; regional networks, HTML5 Canvas SAR visualization, Recharts telemetry, and REST integration via typed API client.
        </p>
      </div>
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-violet-300">Optimization &amp; Quantum Core</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          FastAPI + NetworkX + NumPy + SciPy HiGHS exact baseline paired with direct Qiskit 2.5.1 / AerSimulator QAOA circuits (explicit QUBO→Ising conversion, RZZ/RZ cost layer, RX mixer, COBYLA optimizer, bitstring feasibility check).
        </p>
      </div>
      <div className="panel-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-emerald-300">India-Wide Scalability</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Each state scenario loads dynamically from JSON configs under <code className="text-sky-300">backend/app/data/scenarios/</code>. Regional problems stay compact (~10–12 qubits) rather than attempting one intractable all-India circuit.
        </p>
      </div>
    </div>
  </div>
);
