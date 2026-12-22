import type {
  IndiaRegionSlot,
  ObjectiveWeights,
  OptimizationResult,
  SARAnalysis,
  ScenarioBundle,
  ScenarioSummary,
  SolverMode,
} from '../types/astra';

const API_BASE = '/api';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getIndiaOverview: () =>
    apiJson<{ regions: IndiaRegionSlot[]; india_outline: [number, number][]; loaded_scenarios: ScenarioSummary[] }>(
      '/india-overview'
    ),
  getScenarios: () => apiJson<ScenarioSummary[]>('/scenarios'),
  getScenarioBundle: (id: string) => apiJson<ScenarioBundle>(`/scenarios/${id}`),
  resetScenario: (id: string) => apiJson<ScenarioBundle>(`/scenarios/${id}/reset`, { method: 'POST' }),
  getSarAnalysis: (id: string) => apiJson<SARAnalysis>(`/scenarios/${id}/sar`),
  optimize: (payload: {
    scenario_id: string;
    solver_mode: SolverMode;
    qaoa_layers: number;
    shots: number;
    weights: ObjectiveWeights;
    tag?: string;
  }) =>
    apiJson<{
      result: OptimizationResult;
      initial_run: OptimizationResult | null;
      previous_run: OptimizationResult | null;
      diff: ScenarioBundle['diff'];
      events: ScenarioBundle['events'];
      impact: ScenarioBundle['impact'];
    }>('/optimize', { method: 'POST', body: JSON.stringify(payload) }),
  disrupt: (payload: {
    scenario_id: string;
    event_type: string;
    payload: Record<string, unknown>;
    reoptimize?: boolean;
    solver_mode: SolverMode;
    qaoa_layers: number;
    shots: number;
    weights: ObjectiveWeights;
  }) => apiJson<ScenarioBundle>('/replay/disrupt', { method: 'POST', body: JSON.stringify(payload) }),
  stressTest: (scenario_id: string, weights: ObjectiveWeights) =>
    apiJson<{
      baseline: { scenario: string; coverage_pct: number; unmet_demand: number; avg_eta_min: number; fairness: number; objective: number; delta_coverage: number };
      stress_tests: { scenario: string; coverage_pct: number; unmet_demand: number; avg_eta_min: number; fairness: number; objective: number; delta_coverage: number }[];
      uncertainty_envelope?: { scenario: string; coverage_pct: number; unmet_demand: number; avg_eta_min: number; fairness: number; delta_coverage: number }[];
    }>(`/scenarios/${scenario_id}/stress-test`, { method: 'POST', body: JSON.stringify(weights) }),
  fairnessSweep: (scenario_id: string, weights: ObjectiveWeights) =>
    apiJson<{
      scenario_id: string;
      points: {
        delta_fairness: number;
        jains_fairness_index: number;
        min_isolated_coverage_pct: number;
        avg_response_time_min: number;
        coverage_pct: number;
        unmet_demand: number;
        objective_value: number;
      }[];
    }>(`/scenarios/${scenario_id}/fairness-sweep`, { method: 'POST', body: JSON.stringify(weights) }),
  reportUrl: (scenario_id: string) => `${API_BASE}/scenarios/${scenario_id}/report.pdf`,
};
