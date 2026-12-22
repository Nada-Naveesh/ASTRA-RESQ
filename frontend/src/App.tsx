import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Atom,
  Database,
  FileDown,
  GitBranch,
  Info,
  LayoutDashboard,
  Map,
  Play,
  RefreshCw,
  RotateCcw,
  Satellite,
  Shield,
  Truck,
  Zap,
} from 'lucide-react';
import { api } from './api/client';
import type {
  IndiaRegionSlot,
  NavSection,
  ObjectiveWeights,
  RoadEdge,
  SARAnalysis,
  ScenarioBundle,
  ScenarioSummary,
  SolverMode,
} from './types/astra';
import { OverviewView } from './views/OverviewView';
import { IndiaMapView } from './views/IndiaMapView';
import { FloodIntelligenceView } from './views/FloodIntelligenceView';
import { ImpactAssessmentView } from './views/ImpactAssessmentView';
import { ResourceAllocationView } from './views/ResourceAllocationView';
import { QuantumOptimizationView } from './views/QuantumOptimizationView';
import { ResilienceReplayView } from './views/ResilienceReplayView';
import { DataSourcesView } from './views/DataSourcesView';
import { ArchitectureView } from './views/ArchitectureView';
import { AboutView } from './views/AboutView';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.FC<{ className?: string }>; badge?: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'map', label: 'India Map', icon: Map },
  { id: 'flood', label: 'Flood Intelligence', icon: Satellite },
  { id: 'impact', label: 'Impact Assessment', icon: Activity },
  { id: 'allocation', label: 'Resource Allocation', icon: Truck },
  { id: 'quantum', label: 'Quantum Optimization', icon: Atom },
  { id: 'replay', label: 'Resilience Replay', icon: Zap, badge: 'CORE' },
  { id: 'datasources', label: 'Data Sources', icon: Database },
  { id: 'architecture', label: 'Architecture', icon: GitBranch },
  { id: 'about', label: 'About ASTRA-RESQ', icon: Info },
];

const DEFAULT_WEIGHTS: ObjectiveWeights = {
  alpha_time: 1.0,
  beta_unmet: 4.5,
  gamma_risk: 1.6,
  delta_fairness: 2.2,
  uncertainty_lambda: 0.35,
  churn_penalty: 0.6,
  use_warm_start: true,
  use_depth_physics: true,
};

export function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [regions, setRegions] = useState<IndiaRegionSlot[]>([]);
  const [indiaOutline, setIndiaOutline] = useState<[number, number][]>([]);
  const [summaries, setSummaries] = useState<ScenarioSummary[]>([]);
  const [activeId, setActiveId] = useState<string>('vijayawada_ap');
  const [bundle, setBundle] = useState<ScenarioBundle | null>(null);
  const [sar, setSar] = useState<SARAnalysis | null>(null);

  const [weights, setWeights] = useState<ObjectiveWeights>(DEFAULT_WEIGHTS);
  const [solverMode, setSolverMode] = useState<SolverMode>('both');
  const [qaoaLayers, setQaoaLayers] = useState<number>(2);
  const [shots, setShots] = useState<number>(512);

  const [loading, setLoading] = useState(false);
  const [sarLoading, setSarLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3600);
  };

  const refreshSummaries = useCallback(async () => {
    const list = await api.getScenarios();
    setSummaries(list);
  }, []);

  const loadScenario = useCallback(
    async (id: string, autoRun = false) => {
      setLoading(true);
      setError(null);
      try {
        const [b, s] = await Promise.all([api.getScenarioBundle(id), api.getSarAnalysis(id)]);
        setActiveId(id);
        setBundle(b);
        setSar(s);
        setWeights((prev) => ({ ...prev, uncertainty_lambda: b.scenario.uncertainty_lambda }));
        if (autoRun && !b.latest_run) {
          const opt = await api.optimize({
            scenario_id: id,
            solver_mode: solverMode,
            qaoa_layers: qaoaLayers,
            shots,
            weights: { ...weights, uncertainty_lambda: b.scenario.uncertainty_lambda },
            tag: 'Initial Baseline Plan',
          });
          setBundle((prev) =>
            prev
              ? {
                  ...prev,
                  latest_run: opt.result,
                  initial_run: opt.initial_run,
                  previous_run: opt.previous_run,
                  diff: opt.diff,
                  events: opt.events,
                  impact: opt.impact,
                }
              : prev
          );
        }
        await refreshSummaries();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load scenario');
      } finally {
        setLoading(false);
      }
    },
    [qaoaLayers, refreshSummaries, shots, solverMode, weights]
  );

  useEffect(() => {
    (async () => {
      try {
        const ov = await api.getIndiaOverview();
        setRegions(ov.regions);
        setIndiaOutline(ov.india_outline);
        setSummaries(ov.loaded_scenarios);
        await loadScenario('vijayawada_ap', true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Cannot reach ASTRA-RESQ backend API (port 8000).');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRunAnalysis = async (tag = 'Manual Re-optimization') => {
    if (!activeId) return;
    setLoading(true);
    setError(null);
    try {
      const opt = await api.optimize({
        scenario_id: activeId,
        solver_mode: solverMode,
        qaoa_layers: qaoaLayers,
        shots,
        weights,
        tag,
      });
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              latest_run: opt.result,
              initial_run: opt.initial_run,
              previous_run: opt.previous_run,
              diff: opt.diff,
              events: opt.events,
              impact: opt.impact,
            }
          : prev
      );
      await refreshSummaries();
      showToast(`Optimization complete via ${opt.result.selected_solver}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDisrupt = async (eventType: string, payload: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const next = await api.disrupt({
        scenario_id: activeId,
        event_type: eventType,
        payload,
        reoptimize: true,
        solver_mode: solverMode,
        qaoa_layers: qaoaLayers,
        shots,
        weights,
      });
      setBundle(next);
      if (eventType === 'expand_flood' || eventType === 'preset') {
        const s = await api.getSarAnalysis(activeId);
        setSar(s);
      }
      await refreshSummaries();
      showToast(`Resilience Replay updated — ${next.diff?.changed_assignments.length ?? 0} unit(s) changed`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disruption replay failed');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRoad = (edge: RoadEdge) => {
    const isBlocked = edge.status === 'blocked';
    void handleDisrupt(isBlocked ? 'restore_road' : 'block_road', {
      edge_id: edge.id,
      note: isBlocked ? 'Road cleared & restored' : `Clicked on map: ${edge.name} marked impassable`,
    });
  };

  const handleQuickReplay = async () => {
    if (!bundle) return;
    const preset = bundle.scenario.disruption_presets[0];
    if (preset) {
      await handleDisrupt('preset', { preset_id: preset.id });
    }
    setSection('replay');
  };

  const handleReset = async () => {
    setLoading(true);
    setError(null);
    try {
      const fresh = await api.resetScenario(activeId);
      setBundle(fresh);
      const s = await api.getSarAnalysis(activeId);
      setSar(s);
      await refreshSummaries();
      showToast(`Reset ${fresh.scenario.short_name} to baseline state`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshSar = async () => {
    setSarLoading(true);
    try {
      const s = await api.getSarAnalysis(activeId);
      setSar(s);
      showToast('SAR Otsu change detection refreshed');
    } finally {
      setSarLoading(false);
    }
  };

  const handleUpdateResource = (resourceId: string, patch: { available?: boolean; capacity?: number }) => {
    void handleDisrupt('update_resource', { resource_id: resourceId, ...patch });
  };

  return (
    <div className="h-screen flex flex-col bg-[#070d18] text-slate-100 overflow-hidden">
      {/* Persistent Top Command Header */}
      <header className="h-14 shrink-0 border-b border-[#1a2d4a] bg-[#091221] px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-sky-400" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-wider text-white text-sm">ASTRA-RESQ</span>
              <span className="hidden md:inline text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35">
                DEMO MODE
              </span>
            </div>
            <div className="hidden sm:block text-[10px] text-slate-400 truncate">
              Adaptive Satellite-based Tactical Response &amp; Allocation
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={activeId}
            onChange={(e) => void loadScenario(e.target.value, true)}
            className="rounded-lg bg-[#0d1729] border border-[#23385c] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 outline-none cursor-pointer"
          >
            {summaries.map((s) => (
              <option key={s.id} value={s.id}>
                {s.short_name} (Stage {s.flood_stage})
              </option>
            ))}
          </select>

          <button
            onClick={() => void handleRunAnalysis('Command Bar Run')}
            disabled={loading || !bundle}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer transition"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            Run Analysis
          </button>

          <button
            onClick={() => void handleReset()}
            disabled={loading || !bundle}
            title="Reset active scenario"
            className="p-1.5 rounded-lg bg-[#0d1729] border border-[#23385c] hover:border-sky-400 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {bundle && (
            <a
              href={api.reportUrl(activeId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1729] border border-[#23385c] hover:border-emerald-400 text-emerald-300 text-xs font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden md:inline">PDF Report</span>
            </a>
          )}
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="w-56 shrink-0 border-r border-[#1a2d4a] bg-[#091221] p-2.5 overflow-y-auto hidden md:flex flex-col justify-between">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 text-sky-200 border border-sky-500/35'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : ''}`} />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-4 pt-3 border-t border-slate-800 px-2 space-y-1 text-[10px] text-slate-500">
            <div className="font-mono text-slate-400">ENGINE: QISKIT 2.5 + AER</div>
            <div>Decision-support only. Human verification required.</div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {/* Mobile Quick Nav */}
          <div className="md:hidden flex gap-1.5 overflow-x-auto pb-3 mb-3 border-b border-slate-800">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`shrink-0 px-2.5 py-1 rounded text-[11px] border ${
                  section === item.id ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold' : 'bg-[#0d1729] text-slate-300 border-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200 flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError(null)} className="underline ml-4 cursor-pointer">Dismiss</button>
            </div>
          )}

          {!bundle ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
              <RefreshCw className="w-6 h-6 animate-spin text-sky-400" />
              Loading ASTRA-RESQ regional scenario &amp; executing QAOA baseline…
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <OverviewView
                  bundle={bundle}
                  regions={regions}
                  indiaOutline={indiaOutline}
                  summaries={summaries}
                  loading={loading}
                  onSelectScenario={(id) => void loadScenario(id, true)}
                  onRunAnalysis={() => void handleRunAnalysis('Overview Run')}
                  onQuickReplay={() => void handleQuickReplay()}
                  onNavigate={setSection}
                />
              )}
              {section === 'map' && (
                <IndiaMapView
                  bundle={bundle}
                  regions={regions}
                  indiaOutline={indiaOutline}
                  onSelectScenario={(id) => void loadScenario(id, true)}
                  onToggleRoad={handleToggleRoad}
                />
              )}
              {section === 'flood' && (
                <FloodIntelligenceView
                  bundle={bundle}
                  sar={sar}
                  loading={sarLoading}
                  onRefreshSar={() => void handleRefreshSar()}
                />
              )}
              {section === 'impact' && <ImpactAssessmentView bundle={bundle} />}
              {section === 'allocation' && (
                <ResourceAllocationView
                  bundle={bundle}
                  loading={loading}
                  onRunAnalysis={() => void handleRunAnalysis('Allocation Update')}
                  onUpdateResource={handleUpdateResource}
                />
              )}
              {section === 'quantum' && (
                <QuantumOptimizationView
                  bundle={bundle}
                  weights={weights}
                  solverMode={solverMode}
                  qaoaLayers={qaoaLayers}
                  shots={shots}
                  loading={loading}
                  onChangeWeights={setWeights}
                  onChangeSolverMode={setSolverMode}
                  onChangeLayers={setQaoaLayers}
                  onChangeShots={setShots}
                  onRunAnalysis={() => void handleRunAnalysis('Quantum Benchmark')}
                  onRunFairnessSweep={() => api.fairnessSweep(activeId, weights)}
                />
              )}
              {section === 'replay' && (
                <ResilienceReplayView
                  bundle={bundle}
                  loading={loading}
                  onToggleRoad={handleToggleRoad}
                  onApplyPreset={(pid) => void handleDisrupt('preset', { preset_id: pid })}
                  onDisrupt={(et, payload) => void handleDisrupt(et, payload)}
                  onReset={() => void handleReset()}
                  onRunStressTest={() => api.stressTest(activeId, weights)}
                />
              )}
              {section === 'datasources' && <DataSourcesView bundle={bundle} />}
              {section === 'architecture' && <ArchitectureView />}
              {section === 'about' && <AboutView />}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg bg-[#0d1f36] border border-sky-400/50 px-4 py-2.5 text-xs text-sky-100 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
