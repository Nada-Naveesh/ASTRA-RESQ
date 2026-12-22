export type DataProvenance = 'REAL' | 'SIMULATED' | 'USER-REPORTED' | 'ESTIMATED';
export type RoadStatus = 'open' | 'congested' | 'flood_adjacent' | 'blocked';
export type ResourceType = 'rescue_team' | 'boat' | 'medical_unit' | 'supply_unit';
export type SolverMode = 'hybrid_qaoa' | 'classical_exact' | 'both';

export type NavSection =
  | 'overview'
  | 'map'
  | 'flood'
  | 'impact'
  | 'allocation'
  | 'quantum'
  | 'replay'
  | 'datasources'
  | 'architecture'
  | 'about';

export interface IndiaRegionSlot {
  id: string;
  state: string;
  city: string;
  lat: number;
  lng: number;
  status: string;
  hazard_type: string;
  river_basin: string;
  summary: string;
  has_full_scenario: boolean;
}

export interface ScenarioSummary {
  id: string;
  name: string;
  short_name: string;
  state: string;
  district: string;
  region_type: string;
  center: { lat: number; lng: number };
  zoom: number;
  summary: string;
  flood_stage: number;
  zone_count: number;
  resource_count: number;
  blocked_roads: number;
  has_run: boolean;
  is_demo: boolean;
}

export interface MapNode {
  id: string;
  name: string;
  node_type: 'base' | 'zone' | 'hospital' | 'shelter' | 'junction';
  lat: number;
  lng: number;
  elevation_m: number;
  capacity?: number;
  metadata?: Record<string, unknown>;
}

export interface RoadEdge {
  id: string;
  name: string;
  source: string;
  target: string;
  distance_km: number;
  base_speed_kmh: number;
  elevation_m: number;
  road_type: string;
  is_bridge: boolean;
  status: RoadStatus;
  flood_overlap_ratio: number;
  risk_factor: number;
  status_note?: string;
  provenance: DataProvenance;
}

export interface FloodPolygon {
  id: string;
  name: string;
  severity: 'moderate' | 'severe' | 'critical';
  stage: number;
  coordinates: [number, number][]; // [lng, lat]
  depth_m_est: number;
  confidence: number;
  provenance: DataProvenance;
}

export interface EmergencyZone {
  id: string;
  name: string;
  node_id: string;
  lat: number;
  lng: number;
  severity: 'moderate' | 'high' | 'critical';
  base_population: number;
  exposed_ratio: number;
  base_demand: number;
  priority: number;
  vulnerable_ratio: number;
  uncertainty: number;
  isolation_index: number;
  terrain: string;
  preferred_types: ResourceType[];
  description: string;
  field_report?: string | null;
  provenance: DataProvenance;
}

export interface RescueResource {
  id: string;
  name: string;
  resource_type: ResourceType;
  capacity: number;
  speed_factor: number;
  available: boolean;
  base_node_id: string;
  home_label: string;
  compatible_terrains: string[];
  max_travel_min: number;
  operational_note?: string;
  provenance: DataProvenance;
}

export interface DisruptionPreset {
  id: string;
  label: string;
  description: string;
  action_type: string;
  payload: Record<string, unknown>;
}

export interface DatasetRecord {
  id: string;
  category: string;
  source: string;
  dataset_name: string;
  data_type: string;
  timestamp: string;
  provenance: DataProvenance;
  processing_status: string;
  reliability_score: number;
  limitations: string;
  url?: string;
}

export interface ScenarioConfig {
  id: string;
  name: string;
  short_name: string;
  state: string;
  district: string;
  region_type: string;
  center: { lat: number; lng: number };
  zoom: number;
  bbox: [number, number, number, number];
  summary: string;
  historical_context: string;
  flood_stage: number;
  sar_acquisition_label: string;
  uncertainty_lambda: number;
  nodes: MapNode[];
  edges: RoadEdge[];
  flood_polygons: FloodPolygon[];
  zones: EmergencyZone[];
  resources: RescueResource[];
  disruption_presets: DisruptionPreset[];
  datasets: DatasetRecord[];
  is_demo: boolean;
}

export interface ObjectiveWeights {
  alpha_time: number;
  beta_unmet: number;
  gamma_risk: number;
  delta_fairness: number;
  uncertainty_lambda: number;
  churn_penalty: number;
  use_warm_start: boolean;
  use_depth_physics: boolean;
}

export interface AssignmentItem {
  resource_id: string;
  resource_name: string;
  resource_type: ResourceType;
  zone_id: string;
  zone_name: string;
  base_node_id: string;
  route_node_ids: string[];
  route_edge_ids: string[];
  route_edge_names: string[];
  route_coords: [number, number][];
  distance_km: number;
  travel_time_min: number;
  demand_served: number;
  zone_effective_demand: number;
  risk_score: number;
  feasibility_status: 'feasible' | 'degraded' | 'fallback';
  rationale: string;
}

export interface ZoneResult {
  zone_id: string;
  zone_name: string;
  severity: string;
  priority: number;
  base_demand: number;
  effective_demand: number;
  uncertainty: number;
  isolation_index: number;
  allocated_capacity: number;
  demand_served: number;
  unmet_demand: number;
  coverage_pct: number;
  assigned_resources: string[];
  nearest_hospital_min: number | null;
  nearest_shelter_min: number | null;
  status: 'covered' | 'partial' | 'critical_gap' | 'isolated';
}

export interface SolverMetrics {
  solver_name: string;
  backend: string;
  status: string;
  objective_value: number;
  runtime_ms: number;
  total_demand: number;
  total_effective_demand: number;
  demand_served: number;
  unmet_demand: number;
  coverage_pct: number;
  avg_response_time_min: number;
  max_response_time_min: number;
  resource_utilization_pct: number;
  jains_fairness_index: number;
  constraint_violations: number;
  feasible: boolean;
  time_term: number;
  unmet_term: number;
  risk_term: number;
  fairness_term: number;
  churn_count?: number;
  churn_term?: number;
}

export interface QAOADetails {
  num_full_variables: number;
  num_qubits: number;
  pruned_variables: number;
  circuit_depth: number;
  gate_counts: Record<string, number>;
  qaoa_layers: number;
  shots: number;
  optimizer_method: string;
  optimizer_iterations: number;
  best_gamma: number[];
  best_beta: number[];
  best_bitstring: string;
  best_energy: number;
  ising_offset: number;
  num_linear_terms: number;
  num_quadratic_terms: number;
  energy_convergence: { iter: number; energy: number }[];
  measurement_distribution: {
    bitstring: string;
    count: number;
    probability_pct: number;
    energy: number;
    objective: number;
    feasible: boolean;
    assigned_count: number;
  }[];
  variable_labels: string[];
  qubo_preview: {
    var: string;
    resource: string;
    zone: string;
    diag_q: number;
    h_ising: number;
    travel_min: number;
    risk: number;
    selected: boolean;
  }[];
  circuit_ascii: string;
  circuit_layers_json: { layer: number; type: string; label: string; detail: string }[];
  simulator_note: string;
  feasibility_rate_pct: number;
  warm_started?: boolean;
  penalty_scale?: number;
}

export interface OptimizationResult {
  run_id: string;
  scenario_id: string;
  scenario_name: string;
  tag: string;
  timestamp: string;
  weights: ObjectiveWeights;
  executive_summary: string;
  selected_solver: string;
  assignments: AssignmentItem[];
  zone_results: ZoneResult[];
  quantum_metrics: SolverMetrics | null;
  classical_metrics: SolverMetrics;
  qaoa_details: QAOADetails | null;
  unassigned_resources: string[];
  blocked_edges: string[];
  data_provenance_summary: Record<string, number>;
  assumptions: string[];
}

export interface ReplayEvent {
  id: string;
  timestamp: string;
  event_type: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  provenance: DataProvenance;
  affected_ids: string[];
}

export interface ReplayDiff {
  previous_run_id: string;
  current_run_id: string;
  unchanged_assignments: { resource_id: string; resource_name: string; zone_name: string; travel_time_min: number }[];
  changed_assignments: {
    resource_id: string;
    resource_name: string;
    from_zone: string;
    to_zone: string;
    from_eta: number;
    to_eta: number;
    route_changed: boolean;
    reason: string;
  }[];
  added_assignments: { resource_id: string; resource_name: string; zone_name: string; travel_time_min: number }[];
  removed_assignments: { resource_id: string; resource_name: string; zone_name: string; travel_time_min: number }[];
  resources_lost: string[];
  zones_gained_coverage: string[];
  zones_lost_coverage: string[];
  metric_deltas: Record<string, number>;
  explanations: string[];
}

export interface ImpactAssessment {
  scenario_id: string;
  flood_stage: number;
  flood_area_km2: number;
  active_polygon_count: number;
  total_population_in_zones: number;
  estimated_exposed_population: number;
  total_base_demand: number;
  total_effective_demand: number;
  avg_uncertainty: number;
  blocked_road_count: number;
  flood_adjacent_road_count: number;
  isolated_zone_count: number;
  hospital_count: number;
  shelter_count: number;
  available_resources: number;
  total_resources: number;
  total_resource_capacity: number;
  blocked_roads: { id: string; name: string; is_bridge: boolean; note: string; provenance: DataProvenance }[];
  intersecting_roads: {
    id: string;
    name: string;
    status: RoadStatus;
    overlap_pct: number;
    is_bridge: boolean;
    risk_factor: number;
    caution: string;
  }[];
  zone_impacts: {
    zone_id: string;
    zone_name: string;
    severity: string;
    priority: number;
    terrain: string;
    population: number;
    estimated_exposed_population: number;
    vulnerable_population_est: number;
    base_demand: number;
    uncertainty: number;
    uncertainty_buffer: number;
    effective_demand: number;
    isolation_index: number;
    nearest_hospital_min: number | null;
    nearest_shelter_min: number | null;
    nearest_base_min: number | null;
    road_access_status: string;
    field_report?: string | null;
    provenance: DataProvenance;
  }[];
  assumptions: string[];
}

export interface SARAnalysis {
  scenario_id: string;
  flood_stage: number;
  provenance: DataProvenance;
  disclaimer: string;
  method: string;
  grid_size: number;
  threshold_score: number;
  mean_pre_db: number;
  mean_post_db: number;
  mean_flood_drop_db: number;
  detected_area_km2: number;
  polygon_area_km2: number;
  metrics_vs_reference_mask: { iou: number; precision: number; recall: number; f1: number };
  pre_vv: number[][];
  post_vv: number[][];
  pred_mask: number[][];
  ref_mask: number[][];
  active_polygons: {
    id: string;
    name: string;
    severity: string;
    stage: number;
    area_km2: number;
    depth_m_est: number;
    confidence: number;
    provenance: DataProvenance;
  }[];
}

export interface ScenarioBundle {
  scenario: ScenarioConfig;
  impact: ImpactAssessment;
  initial_run: OptimizationResult | null;
  previous_run: OptimizationResult | null;
  latest_run: OptimizationResult | null;
  diff: ReplayDiff | null;
  events: ReplayEvent[];
}
