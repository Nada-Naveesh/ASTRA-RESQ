import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Compass,
  Play,
  RefreshCw,
  ShieldCheck,
  Users,
  Waves,
  Zap,
} from 'lucide-react';
import { KpiCard, ProvenanceBadge, StatusPill } from '../components/Badge';
import { IndiaOverviewMap } from '../components/IndiaOverviewMap';
import type {
  IndiaRegionSlot,
  NavSection,
  ScenarioBundle,
  ScenarioSummary,
} from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
  regions: IndiaRegionSlot[];
  indiaOutline: [number, number][];
  summaries: ScenarioSummary[];
  loading: boolean;
  onSelectScenario: (id: string) => void;
  onRunAnalysis: () => void;
  onQuickReplay: () => void;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<Props> = ({
  bundle,
  regions,
  indiaOutline,
  summaries,
  loading,
  onSelectScenario,
  onRunAnalysis,
  onQuickReplay,
  onNavigate,
}) => {
  const { scenario, impact, latest_run } = bundle;
  const activeMetrics = latest_run
    ? latest_run.selected_solver.startsWith('Hybrid') && latest_run.quantum_metrics
      ? latest_run.quantum_metrics
      : latest_run.classical_metrics
    : null;

  return (
    <div className="space-y-5">
      {/* Hero Positioning Banner */}
      <div className="panel-card p-5 bg-gradient-to-r from-[#0d192e] via-[#0e1f38] to-[#0b1628] border-[#213a60]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusPill label="HACKATHON DEMO MODE" tone="amber" />
              <StatusPill label="DECISION-SUPPORT PROTOTYPE" tone="sky" />
              <span className="text-[11px] font-mono text-slate-400">
                Active: {scenario.short_name} • Stage {scenario.flood_stage}
              </span>
            </div>
            <h1 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
              ASTRA-RESQ — From Satellite Intelligence to Life-Saving Decisions
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              An Uncertainty-Aware Satellite-to-Decision Framework for Adaptive Disaster Response Using Hybrid Quantum Optimization.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              onClick={onRunAnalysis}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs tracking-wide transition cursor-pointer shadow-lg shadow-sky-500/20"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              RUN DISASTER RESPONSE ANALYSIS
            </button>
            <button
              onClick={onQuickReplay}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-semibold text-xs tracking-wide transition cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              SIMULATE DISRUPTION &amp; REPLAY
            </button>
          </div>
        </div>

        {/* 1-Minute Judge Explainer */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-700/50">
          <div className="rounded-lg bg-[#091221] border border-slate-800 p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-rose-400 font-semibold">The Problem</div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              Flood conditions shift rapidly—roads wash out and demand surges faster than static allocation plans can keep up.
            </p>
          </div>
          <div className="rounded-lg bg-[#091221] border border-slate-800 p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-semibold">The Solution</div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              SAR flood assessment, road-network accessibility, uncertainty buffers, and constrained QUBO optimization in one workflow.
            </p>
          </div>
          <div className="rounded-lg bg-[#091221] border border-slate-800 p-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">The Differentiator</div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              <strong className="text-slate-100">Resilience Replay Engine</strong> mutates the live graph, rebuilds the QUBO &amp; Ising model, reruns QAOA, and explains every change.
            </p>
          </div>
        </div>
      </div>

      {/* Live Scenario KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Flood-Affected Area"
          value={`${impact.flood_area_km2.toFixed(1)} km²`}
          subtext={`${impact.active_polygon_count} active demo polygons`}
          icon={<Waves className="w-4 h-4" />}
          accent="sky"
        />
        <KpiCard
          label="Exposed Pop. (Est.)"
          value={impact.estimated_exposed_population.toLocaleString()}
          subtext={`Across ${scenario.zones.length} emergency zones`}
          icon={<Users className="w-4 h-4" />}
          accent="amber"
        />
        <KpiCard
          label="Available Units"
          value={`${impact.available_resources}/${impact.total_resources}`}
          subtext={`Total capacity: ${impact.total_resource_capacity} units`}
          icon={<ShieldCheck className="w-4 h-4" />}
          accent="emerald"
        />
        <KpiCard
          label="Unmet Adj. Demand"
          value={activeMetrics ? activeMetrics.unmet_demand : impact.total_effective_demand}
          subtext={activeMetrics ? `${activeMetrics.coverage_pct.toFixed(1)}% covered (${latest_run?.selected_solver.split(' ')[0]})` : 'Run analysis to allocate'}
          icon={<AlertTriangle className="w-4 h-4" />}
          accent={activeMetrics && activeMetrics.unmet_demand < 100 ? 'emerald' : 'rose'}
        />
        <KpiCard
          label="Latest Optimization"
          value={activeMetrics ? `${activeMetrics.jains_fairness_index.toFixed(2)}` : 'Pending'}
          subtext={activeMetrics ? `Jain fairness • Avg ETA ${activeMetrics.avg_response_time_min}m` : 'QAOA + Exact MILP ready'}
          icon={<Activity className="w-4 h-4" />}
          accent="violet"
        />
      </div>

      {/* India Map + Active Scenario Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 panel-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-400" />
                India-Wide Regional Coverage Overview
              </h2>
              <p className="text-xs text-slate-400">
                Click any green/blue region to switch regional optimization models (3 full scenarios + 5 extensible slots).
              </p>
            </div>
            <button
              onClick={() => onNavigate('map')}
              className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
            >
              Open Tactical Map <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <IndiaOverviewMap
            regions={regions}
            indiaOutline={indiaOutline}
            activeScenarioId={scenario.id}
            onSelectScenario={onSelectScenario}
            height="360px"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="panel-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Active Regional Scenario</h2>
              <ProvenanceBadge provenance="SIMULATED" />
            </div>
            <div className="space-y-2">
              {summaries.map((s) => {
                const active = s.id === scenario.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => onSelectScenario(s.id)}
                    className={`w-full text-left rounded-lg border p-3 transition cursor-pointer ${
                      active
                        ? 'bg-sky-500/12 border-sky-500/50'
                        : 'bg-[#091221] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{s.short_name}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Stage {s.flood_stage} • {s.blocked_roads} blocked
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{s.region_type} — {s.district}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="panel-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Executive Brief</h3>
              <ProvenanceBadge provenance="ESTIMATED" compact />
            </div>
            {latest_run ? (
              <>
                <p className="text-xs text-slate-200 leading-relaxed">{latest_run.executive_summary}</p>
                <div className="flex gap-2 pt-1 flex-wrap">
                  <button
                    onClick={() => onNavigate('quantum')}
                    className="text-[11px] px-2.5 py-1 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 hover:bg-violet-500/25 cursor-pointer"
                  >
                    Inspect QAOA Results
                  </button>
                  <button
                    onClick={() => onNavigate('replay')}
                    className="text-[11px] px-2.5 py-1 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Open Resilience Replay
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                No optimization run executed yet for this scenario. Click{' '}
                <strong className="text-sky-300">RUN DISASTER RESPONSE ANALYSIS</strong> to build the QUBO model, execute QAOA on Qiskit AerSimulator, and generate an initial response plan.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Data Reliability Strip */}
      <div className="panel-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
          <span className="font-semibold text-slate-200">Data Provenance:</span>
          <span className="inline-flex items-center gap-1.5">
            <ProvenanceBadge provenance="REAL" compact />
            <span className="text-[11px] text-slate-400">Reference portals</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProvenanceBadge provenance="SIMULATED" compact />
            <span className="text-[11px] text-slate-400">SAR, polygons &amp; fleet</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProvenanceBadge provenance="USER-REPORTED" compact />
            <span className="text-[11px] text-slate-400">Disruptions &amp; edits</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ProvenanceBadge provenance="ESTIMATED" compact />
            <span className="text-[11px] text-slate-400">Demands, ETAs &amp; metrics</span>
          </span>
        </div>
        <button
          onClick={() => onNavigate('datasources')}
          className="text-[11px] text-sky-400 hover:underline cursor-pointer shrink-0"
        >
          View Data Sources &amp; Limitations →
        </button>
      </div>
    </div>
  );
};
