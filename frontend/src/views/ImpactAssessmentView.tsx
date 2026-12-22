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
import { AlertTriangle, Building2, Home, Route, Users } from 'lucide-react';
import { KpiCard, ProvenanceBadge, StatusPill } from '../components/Badge';
import type { ScenarioBundle } from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
}

export const ImpactAssessmentView: React.FC<Props> = ({ bundle }) => {
  const { impact } = bundle;
  const demandChart = impact.zone_impacts.map((z) => ({
    zone: z.zone_id,
    name: z.zone_name,
    base: z.base_demand,
    uncertaintyBuffer: z.uncertainty_buffer,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white">Geospatial Impact &amp; Demand Assessment</h1>
          <p className="text-xs text-slate-400">
            Population exposure, uncertainty-adjusted emergency demand, hospital/shelter travel times, and road flood overlap cautions.
          </p>
        </div>
        <ProvenanceBadge provenance="ESTIMATED" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Exposed Pop. (Est.)"
          value={impact.estimated_exposed_population.toLocaleString()}
          subtext={`of ${impact.total_population_in_zones.toLocaleString()} zone pop.`}
          icon={<Users className="w-4 h-4" />}
          accent="amber"
        />
        <KpiCard
          label="Base → Adj. Demand"
          value={`${impact.total_base_demand} → ${impact.total_effective_demand}`}
          subtext={`Avg uncertainty ${Math.round(impact.avg_uncertainty * 100)}%`}
          icon={<AlertTriangle className="w-4 h-4" />}
          accent="sky"
        />
        <KpiCard
          label="Blocked Roads"
          value={impact.blocked_road_count}
          subtext={`${impact.flood_adjacent_road_count} flood-adjacent cautions`}
          icon={<Route className="w-4 h-4" />}
          accent={impact.blocked_road_count > 0 ? 'rose' : 'emerald'}
        />
        <KpiCard
          label="Hospitals"
          value={impact.hospital_count}
          subtext="Emergency medical access"
          icon={<Building2 className="w-4 h-4" />}
          accent="emerald"
        />
        <KpiCard
          label="Relief Shelters"
          value={impact.shelter_count}
          subtext={`${impact.isolated_zone_count} isolated zones`}
          icon={<Home className="w-4 h-4" />}
          accent="violet"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 panel-card p-4 space-y-2">
          <h2 className="text-sm font-semibold text-white">Uncertainty-Adjusted Demand by Zone</h2>
          <p className="text-[11px] text-slate-400">
            Stacked buffer = <span className="font-mono text-amber-300">d_base × λ × u_i</span> accounting for SAR ambiguity &amp; reporting gaps.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demandChart} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="zone" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{ background: '#0d1729', border: '1px solid #1e3252', borderRadius: 8, fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="base" stackId="d" name="Base Demand" fill="#0ea5e9" radius={[0, 0, 0, 0]} />
                <Bar dataKey="uncertaintyBuffer" stackId="d" name="Uncertainty Buffer" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 panel-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">Priority Zones &amp; Facility Accessibility</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <th className="py-2 pr-2">Zone</th>
                  <th className="py-2 pr-2">Prio</th>
                  <th className="py-2 pr-2">Exposed</th>
                  <th className="py-2 pr-2">Demand (Adj)</th>
                  <th className="py-2 pr-2">Uncert.</th>
                  <th className="py-2 pr-2">Hospital ETA</th>
                  <th className="py-2 pr-2">Shelter ETA</th>
                  <th className="py-2">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {impact.zone_impacts.map((z) => (
                  <tr key={z.zone_id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-2">
                      <div className="font-medium text-slate-100">{z.zone_name}</div>
                      <div className="text-[10px] text-slate-400 capitalize">{z.terrain} • Isolation {z.isolation_index.toFixed(2)}</div>
                    </td>
                    <td className="py-2.5 pr-2 font-mono font-semibold text-sky-300">P{z.priority}</td>
                    <td className="py-2.5 pr-2 font-mono tabular-nums">{z.estimated_exposed_population.toLocaleString()}</td>
                    <td className="py-2.5 pr-2 font-mono tabular-nums">
                      {z.base_demand} <span className="text-amber-300">({z.effective_demand})</span>
                    </td>
                    <td className="py-2.5 pr-2 font-mono">{Math.round(z.uncertainty * 100)}%</td>
                    <td className="py-2.5 pr-2 font-mono">{z.nearest_hospital_min !== null ? `${z.nearest_hospital_min}m` : 'N/A'}</td>
                    <td className="py-2.5 pr-2 font-mono">{z.nearest_shelter_min !== null ? `${z.nearest_shelter_min}m` : 'N/A'}</td>
                    <td className="py-2.5">
                      <StatusPill
                        label={z.road_access_status}
                        tone={z.road_access_status === 'accessible' ? 'emerald' : z.road_access_status === 'strained' ? 'amber' : 'rose'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Intersecting Roads Table */}
      <div className="panel-card p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-white">Flood-Adjacent Roads (Require Field Verification)</h2>
          <span className="text-[11px] text-amber-300">
            SAR flood proximity ≠ confirmed road closure
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Corridor</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Flood Overlap</th>
                <th className="py-2 pr-3">Risk Factor</th>
                <th className="py-2">Caution Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {impact.intersecting_roads.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 font-mono text-sky-400">{r.id}</td>
                  <td className="py-2 pr-3 text-slate-100 font-medium">{r.name}</td>
                  <td className="py-2 pr-3">
                    <StatusPill label={r.status.replace('_', ' ')} tone={r.status === 'blocked' ? 'rose' : 'amber'} />
                  </td>
                  <td className="py-2 pr-3 font-mono">{r.overlap_pct.toFixed(1)}%</td>
                  <td className="py-2 pr-3 font-mono">{r.risk_factor.toFixed(2)}</td>
                  <td className="py-2 text-slate-400">{r.caution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assumptions Box */}
      <div className="panel-card p-4 space-y-1.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">Estimation Assumptions</div>
        <ul className="list-disc list-inside text-xs text-slate-400 space-y-1">
          {impact.assumptions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
