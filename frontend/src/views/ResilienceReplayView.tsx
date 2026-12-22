import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Clock,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Waves,
  Zap,
} from 'lucide-react';
import { TacticalMap } from '../components/TacticalMap';
import { ProvenanceBadge, StatusPill } from '../components/Badge';
import type { RoadEdge, ScenarioBundle } from '../types/astra';

interface StressRow {
  scenario: string;
  coverage_pct: number;
  unmet_demand: number;
  avg_eta_min: number;
  fairness: number;
  objective?: number;
  delta_coverage: number;
}

interface Props {
  bundle: ScenarioBundle;
  loading: boolean;
  onToggleRoad: (edge: RoadEdge) => void;
  onApplyPreset: (presetId: string) => void;
  onDisrupt: (eventType: string, payload: Record<string, unknown>) => void;
  onReset: () => void;
  onRunStressTest: () => Promise<{ baseline: StressRow; stress_tests: StressRow[]; uncertainty_envelope?: StressRow[] }>;
}

export const ResilienceReplayView: React.FC<Props> = ({
  bundle,
  loading,
  onToggleRoad,
  onApplyPreset,
  onDisrupt,
  onReset,
  onRunStressTest,
}) => {
  const { scenario, latest_run, previous_run, diff, events } = bundle;
  const [showPrevRoutes, setShowPrevRoutes] = useState(true);
  const [selectedZone, setSelectedZone] = useState(scenario.zones[0]?.id || 'Z1');
  const [surgeDelta, setSurgeDelta] = useState(50);
  const [fieldReportText, setFieldReportText] = useState('Rising water observed near low-lying feeder lane.');
  const [newHamletName, setNewHamletName] = useState('East Riverbank Colony');
  const [stressData, setStressData] = useState<{ baseline: StressRow; stress_tests: StressRow[]; uncertainty_envelope?: StressRow[] } | null>(null);
  const [stressLoading, setStressLoading] = useState(false);

  const handleStress = async () => {
    setStressLoading(true);
    try {
      const res = await onRunStressTest();
      setStressData(res);
    } finally {
      setStressLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" />
            Resilience Replay Engine
          </h1>
          <p className="text-xs text-slate-400">
            Introduce real disruptions below (or click any road on the map). The graph mutates, QUBO rebuilds, QAOA re-solves, and every changed decision is explained.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-300 bg-[#0d1729] border border-[#1e3252] px-2.5 py-1.5 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={showPrevRoutes}
              onChange={(e) => setShowPrevRoutes(e.target.checked)}
              className="accent-amber-500"
            />
            Show Previous Plan (Dashed)
          </label>
          <button
            onClick={onReset}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111e34] border border-slate-600 hover:border-sky-400 text-xs text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Scenario
          </button>
        </div>
      </div>

      {/* Preset Disruption Strip */}
      <div className="panel-card p-4 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          One-Click Demo Disruption Presets
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {scenario.disruption_presets.map((pr) => (
            <button
              key={pr.id}
              onClick={() => onApplyPreset(pr.id)}
              disabled={loading}
              className="text-left rounded-lg border border-amber-500/30 bg-amber-500/8 hover:bg-amber-500/18 hover:border-amber-400/60 p-3 transition cursor-pointer disabled:opacity-50"
            >
              <div className="text-xs font-semibold text-amber-200 flex items-center justify-between gap-1">
                <span>{pr.label}</span>
                {loading && <RefreshCw className="w-3 h-3 animate-spin" />}
              </div>
              <p className="text-[10px] text-slate-300/85 mt-1 leading-snug">{pr.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Interactive Map + Manual Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 panel-card p-3">
          <TacticalMap
            scenario={scenario}
            assignments={latest_run?.assignments || []}
            previousAssignments={showPrevRoutes ? previous_run?.assignments || [] : []}
            layers={{
              flood: true,
              roads: true,
              routes: true,
              facilities: true,
              zones: true,
              previousRoutes: showPrevRoutes,
            }}
            height="470px"
            interactiveRoadToggle
            onRoadClick={onToggleRoad}
          />
        </div>

        <div className="lg:col-span-4 space-y-3">
          {/* Flood Expansion */}
          <div className="panel-card p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <Waves className="w-4 h-4 text-sky-400" />
                Flood Extent Expansion
              </span>
              <span className="font-mono text-[10px] text-sky-300">Stage {scenario.flood_stage}</span>
            </div>
            <button
              onClick={() => onDisrupt('expand_flood', { stage: scenario.flood_stage + 1 })}
              disabled={loading}
              className="w-full py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-xs font-medium text-sky-200 cursor-pointer"
            >
              Expand Flood Extent &amp; Replan
            </button>
          </div>

          {/* Demand Surge */}
          <div className="panel-card p-3.5 space-y-2">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Surge Emergency Demand
            </span>
            <div className="flex gap-2">
              <select
                value={selectedZone}
                onChange={(e) => setSelectedZone(e.target.value)}
                className="flex-1 rounded bg-[#091221] border border-slate-700 px-2 py-1 text-xs text-slate-100"
              >
                {scenario.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.id}: {z.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={surgeDelta}
                onChange={(e) => setSurgeDelta(Number(e.target.value))}
                className="w-16 rounded bg-[#091221] border border-slate-700 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              onClick={() => onDisrupt('demand_surge', { zone_id: selectedZone, delta: surgeDelta })}
              disabled={loading}
              className="w-full py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-medium text-amber-200 cursor-pointer"
            >
              Apply Demand Surge &amp; Replan
            </button>
          </div>

          {/* Field Report */}
          <div className="panel-card p-3.5 space-y-2">
            <span className="text-xs font-semibold text-slate-100">Submit Field Report</span>
            <input
              type="text"
              value={fieldReportText}
              onChange={(e) => setFieldReportText(e.target.value)}
              className="w-full rounded bg-[#091221] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <button
              onClick={() =>
                onDisrupt('field_report', {
                  zone_id: selectedZone,
                  report: fieldReportText,
                  uncertainty_delta: 0.12,
                  demand_delta: 20,
                })
              }
              disabled={loading}
              className="w-full py-1.5 rounded bg-[#111e34] hover:border-sky-400 border border-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              Log Report (+12% Uncertainty) &amp; Replan
            </button>
          </div>

          {/* Add Settlement */}
          <div className="panel-card p-3.5 space-y-2">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              Add New Affected Settlement
            </span>
            <input
              type="text"
              value={newHamletName}
              onChange={(e) => setNewHamletName(e.target.value)}
              className="w-full rounded bg-[#091221] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <button
              onClick={() =>
                onDisrupt('add_settlement', {
                  name: newHamletName,
                  lat: scenario.center.lat + (Math.random() - 0.5) * 0.03,
                  lng: scenario.center.lng + (Math.random() - 0.5) * 0.03,
                  base_demand: 115,
                  priority: 4,
                  terrain: 'riverine',
                })
              }
              disabled={loading}
              className="w-full py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-medium text-emerald-200 cursor-pointer"
            >
              Insert Settlement &amp; Replan
            </button>
          </div>
        </div>
      </div>

      {/* Before / After Diff Panel */}
      {diff ? (
        <div className="panel-card p-4 space-y-4 border-sky-500/35">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Before vs. After Plan Comparison</h2>
            <div className="flex gap-2 flex-wrap font-mono text-[11px]">
              <StatusPill
                label={`Coverage Δ: ${diff.metric_deltas.coverage_pct >= 0 ? '+' : ''}${diff.metric_deltas.coverage_pct}%`}
                tone={diff.metric_deltas.coverage_pct >= 0 ? 'emerald' : 'rose'}
              />
              <StatusPill
                label={`Unmet Δ: ${diff.metric_deltas.unmet_demand >= 0 ? '+' : ''}${diff.metric_deltas.unmet_demand}`}
                tone={diff.metric_deltas.unmet_demand <= 0 ? 'emerald' : 'amber'}
              />
              <StatusPill
                label={`Avg ETA Δ: ${diff.metric_deltas.avg_response_time_min >= 0 ? '+' : ''}${diff.metric_deltas.avg_response_time_min}m`}
                tone={diff.metric_deltas.avg_response_time_min <= 0 ? 'emerald' : 'amber'}
              />
              <StatusPill
                label={`Fairness Δ: ${diff.metric_deltas.jains_fairness_index >= 0 ? '+' : ''}${diff.metric_deltas.jains_fairness_index}`}
                tone={diff.metric_deltas.jains_fairness_index >= 0 ? 'emerald' : 'amber'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg bg-amber-500/8 border border-amber-500/30 p-3 space-y-2">
              <div className="font-semibold text-amber-300">
                Changed / Rerouted ({diff.changed_assignments.length})
              </div>
              {diff.changed_assignments.length === 0 ? (
                <div className="text-slate-400">None shifted</div>
              ) : (
                diff.changed_assignments.map((c) => (
                  <div key={c.resource_id} className="bg-[#091221]/80 rounded p-2 border border-slate-800">
                    <div className="font-semibold text-slate-100">
                      {c.resource_id}: {c.from_zone} <ArrowRight className="inline w-3 h-3 text-amber-400" /> {c.to_zone}
                    </div>
                    <div className="text-[10px] font-mono text-sky-300">ETA: {c.from_eta}m → {c.to_eta}m</div>
                    <div className="text-[11px] text-slate-300 mt-1">{c.reason}</div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/30 p-3 space-y-2">
              <div className="font-semibold text-emerald-300">
                Unchanged ({diff.unchanged_assignments.length}) • Added ({diff.added_assignments.length})
              </div>
              {diff.unchanged_assignments.map((u) => (
                <div key={u.resource_id} className="flex justify-between text-[11px] text-slate-300">
                  <span>{u.resource_id} → {u.zone_name}</span>
                  <span className="font-mono">{u.travel_time_min}m</span>
                </div>
              ))}
              {diff.added_assignments.map((a) => (
                <div key={a.resource_id} className="text-[11px] text-emerald-200 font-medium">
                  + {a.resource_id} newly assigned → {a.zone_name} ({a.travel_time_min}m)
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-rose-500/8 border border-rose-500/30 p-3 space-y-2">
              <div className="font-semibold text-rose-300">Removed / Coverage Shifts</div>
              {diff.removed_assignments.map((r) => (
                <div key={r.resource_id} className="text-[11px] text-rose-200">
                  − {r.resource_id} removed from {r.zone_name}
                </div>
              ))}
              {diff.zones_lost_coverage.map((z, i) => (
                <div key={i} className="text-[11px] text-amber-200">Coverage drop: {z}</div>
              ))}
              {diff.zones_gained_coverage.map((z, i) => (
                <div key={i} className="text-[11px] text-emerald-200">Coverage gain: {z}</div>
              ))}
              {!diff.removed_assignments.length && !diff.zones_lost_coverage.length && !diff.zones_gained_coverage.length && (
                <div className="text-slate-400">No units dropped.</div>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-[#091221] border border-slate-800 p-3 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
              Plain-Language Causal Explanations
            </div>
            {diff.explanations.map((ex, i) => (
              <p key={i} className="text-xs text-slate-200 leading-relaxed">• {ex}</p>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel-card p-5 text-center text-xs text-slate-400">
          Trigger a disruption above (or click a road on the map) to generate a live before-and-after diff and causal explanation.
        </div>
      )}

      {/* Multi-Scenario Stress Test + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 panel-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Multi-Scenario Resilience Stress Test
            </h2>
            <button
              onClick={handleStress}
              disabled={stressLoading}
              className="text-xs px-3 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 cursor-pointer"
            >
              {stressLoading ? 'Testing…' : 'Run Stress Test'}
            </button>
          </div>
          {stressData ? (
            <div className="space-y-3">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="py-1.5 pr-2">Hypothetical Shock</th>
                    <th className="py-1.5 pr-2">Coverage</th>
                    <th className="py-1.5 pr-2">Δ Cov</th>
                    <th className="py-1.5 pr-2">Avg ETA</th>
                    <th className="py-1.5">Fairness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[stressData.baseline, ...stressData.stress_tests].map((st, idx) => (
                    <tr key={idx} className={idx === 0 ? 'bg-slate-800/30' : ''}>
                      <td className="py-2 pr-2 font-medium text-slate-100">{st.scenario}</td>
                      <td className="py-2 pr-2 font-mono">{st.coverage_pct.toFixed(1)}%</td>
                      <td className={`py-2 pr-2 font-mono ${st.delta_coverage < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {st.delta_coverage >= 0 ? '+' : ''}{st.delta_coverage}%
                      </td>
                      <td className="py-2 pr-2 font-mono">{st.avg_eta_min}m</td>
                      <td className="py-2 font-mono">{st.fairness.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {stressData.uncertainty_envelope && stressData.uncertainty_envelope.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                    Low / Nominal / High Uncertainty Envelope
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {stressData.uncertainty_envelope.map((env) => (
                      <div key={env.scenario} className="rounded bg-[#091221] border border-slate-800 p-2">
                        <div className="text-slate-300 font-medium">{env.scenario}</div>
                        <div className="font-mono text-sky-300 mt-0.5">{env.coverage_pct.toFixed(1)}% cov</div>
                        <div className="font-mono text-slate-400 text-[10px]">Unmet: {env.unmet_demand} • Jain: {env.fairness.toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Evaluates how well the active fleet adapts to bridge failure, +35% demand surge, or loss of the highest-capacity unit without mutating your live plan.
            </p>
          )}
        </div>

        <div className="lg:col-span-6 panel-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Disruption &amp; Replanning Timeline</h2>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {[...events].reverse().map((ev) => (
              <div key={ev.id} className="rounded-lg bg-[#091221] border border-slate-800 p-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">{ev.title}</span>
                  <ProvenanceBadge provenance={ev.provenance} compact />
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{ev.description}</p>
                <div className="text-[10px] font-mono text-slate-500">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
