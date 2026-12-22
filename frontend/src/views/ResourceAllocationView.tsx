import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play, RefreshCw, Truck } from 'lucide-react';
import { KpiCard, ProvenanceBadge, StatusPill } from '../components/Badge';
import type { ScenarioBundle } from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
  loading: boolean;
  onRunAnalysis: () => void;
  onUpdateResource: (resourceId: string, patch: { available?: boolean; capacity?: number }) => void;
}

export const ResourceAllocationView: React.FC<Props> = ({
  bundle,
  loading,
  onRunAnalysis,
  onUpdateResource,
}) => {
  const { scenario, latest_run } = bundle;
  const metrics = latest_run
    ? latest_run.selected_solver.startsWith('Hybrid') && latest_run.quantum_metrics
      ? latest_run.quantum_metrics
      : latest_run.classical_metrics
    : null;

  const zoneChart = (latest_run?.zone_results || []).map((z) => ({
    zone: z.zone_id,
    served: z.demand_served,
    unmet: z.unmet_demand,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-sky-400" />
            Emergency Resource Allocation
          </h1>
          <p className="text-xs text-slate-400">
            Adjust fleet availability or capacities below — optimization re-evaluates actual route feasibility and fairness.
          </p>
        </div>
        <button
          onClick={onRunAnalysis}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
        >
          {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          Re-optimize Allocation
        </button>
      </div>

      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <KpiCard label="Coverage" value={`${metrics.coverage_pct.toFixed(1)}%`} subtext={`${metrics.demand_served}/${metrics.total_effective_demand} served`} accent="emerald" />
          <KpiCard label="Unmet Demand" value={metrics.unmet_demand} subtext="Uncertainty-adjusted gap" accent={metrics.unmet_demand > 100 ? 'rose' : 'amber'} />
          <KpiCard label="Avg Response ETA" value={`${metrics.avg_response_time_min}m`} subtext={`Max ETA: ${metrics.max_response_time_min}m`} accent="sky" />
          <KpiCard label="Resource Utilization" value={`${metrics.resource_utilization_pct}%`} subtext={`${latest_run?.unassigned_resources.length || 0} unassigned`} accent="sky" />
          <KpiCard label="Jain Fairness Index" value={metrics.jains_fairness_index.toFixed(3)} subtext={`${metrics.constraint_violations} violations`} accent="violet" />
        </div>
      )}

      {/* Editable Fleet Table */}
      <div className="panel-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Available Emergency Fleet (Editable Inputs)</h2>
          <ProvenanceBadge provenance="USER-REPORTED" compact />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Unit Name</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Base Location</th>
                <th className="py-2 pr-3">Terrains</th>
                <th className="py-2 pr-3">Capacity</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {scenario.resources.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-mono text-sky-400">{r.id}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-100">{r.name}</td>
                  <td className="py-2.5 pr-3 capitalize text-slate-300">{r.resource_type.replace('_', ' ')}</td>
                  <td className="py-2.5 pr-3 text-slate-400">{r.home_label}</td>
                  <td className="py-2.5 pr-3 text-[11px] text-slate-400">{r.compatible_terrains.join(', ')}</td>
                  <td className="py-2.5 pr-3">
                    <input
                      type="number"
                      min={20}
                      max={500}
                      step={10}
                      defaultValue={r.capacity}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val !== r.capacity) onUpdateResource(r.id, { capacity: val });
                      }}
                      className="w-20 rounded bg-[#091221] border border-slate-700 px-2 py-1 font-mono text-xs text-slate-100"
                    />
                  </td>
                  <td className="py-2.5">
                    <button
                      onClick={() => onUpdateResource(r.id, { available: !r.available })}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer transition ${
                        r.available
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
                      }`}
                    >
                      {r.available ? 'Available' : 'Offline'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {latest_run ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 panel-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">Active Team-to-Zone Assignments</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="py-2 pr-2">Resource</th>
                    <th className="py-2 pr-2">Assigned Zone</th>
                    <th className="py-2 pr-2">Route</th>
                    <th className="py-2 pr-2">ETA</th>
                    <th className="py-2 pr-2">Risk</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {latest_run.assignments.map((a) => (
                    <tr key={`${a.resource_id}-${a.zone_id}`} className="align-top">
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-slate-100">{a.resource_id}</div>
                        <div className="text-[10px] text-slate-400">{a.resource_name}</div>
                      </td>
                      <td className="py-2.5 pr-2">
                        <div className="font-medium text-sky-300">{a.zone_name}</div>
                        <div className="text-[10px] text-slate-400">Served: {a.demand_served}</div>
                      </td>
                      <td className="py-2.5 pr-2 text-[11px] text-slate-300 max-w-[200px]">
                        {a.route_edge_names.slice(0, 2).join(' → ')}
                        {a.route_edge_names.length > 2 ? ` (+${a.route_edge_names.length - 2})` : ''}
                      </td>
                      <td className="py-2.5 pr-2 font-mono">{a.travel_time_min}m</td>
                      <td className="py-2.5 pr-2 font-mono">{a.risk_score.toFixed(2)}</td>
                      <td className="py-2.5">
                        <StatusPill label={a.feasibility_status} tone={a.feasibility_status === 'feasible' ? 'emerald' : 'amber'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 panel-card p-4 space-y-2">
            <h2 className="text-sm font-semibold text-white">Zone-wise Demand Served vs Unmet</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={zoneChart} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="zone" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0d1729', border: '1px solid #1e3252', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="served" stackId="z" name="Served" fill="#10b981" />
                  <Bar dataKey="unmet" stackId="z" name="Unmet" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel-card p-8 text-center text-sm text-slate-400">
          Click <strong className="text-sky-300">Re-optimize Allocation</strong> to compute resource assignments.
        </div>
      )}
    </div>
  );
};
