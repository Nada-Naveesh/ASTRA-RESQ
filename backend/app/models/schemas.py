from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

DataProvenance = Literal["REAL", "SIMULATED", "USER-REPORTED", "ESTIMATED"]
RoadStatus = Literal["open", "congested", "flood_adjacent", "blocked"]
ResourceType = Literal["rescue_team", "boat", "medical_unit", "supply_unit"]
SolverMode = Literal["hybrid_qaoa", "classical_exact", "both"]


class Coordinate(BaseModel):
    lat: float
    lng: float


class DatasetRecord(BaseModel):
    id: str
    category: str
    source: str
    dataset_name: str
    data_type: str
    timestamp: str
    provenance: DataProvenance
    processing_status: str
    reliability_score: float = Field(ge=0.0, le=1.0)
    limitations: str
    url: str | None = None


class MapNode(BaseModel):
    id: str
    name: str
    node_type: Literal["base", "zone", "hospital", "shelter", "junction"]
    lat: float
    lng: float
    elevation_m: float = 15.0
    capacity: int | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class RoadEdge(BaseModel):
    id: str
    name: str
    source: str
    target: str
    distance_km: float
    base_speed_kmh: float
    elevation_m: float = 15.0
    road_type: str = "arterial"
    is_bridge: bool = False
    status: RoadStatus = "open"
    flood_overlap_ratio: float = 0.0
    risk_factor: float = 0.1
    status_note: str = ""
    provenance: DataProvenance = "SIMULATED"


class FloodPolygon(BaseModel):
    id: str
    name: str
    severity: Literal["moderate", "severe", "critical"]
    stage: int = 1
    coordinates: list[list[float]]  # [[lng, lat], ...]
    depth_m_est: float = 1.0
    confidence: float = 0.85
    provenance: DataProvenance = "SIMULATED"


class EmergencyZone(BaseModel):
    id: str
    name: str
    node_id: str
    lat: float
    lng: float
    severity: Literal["moderate", "high", "critical"]
    base_population: int
    exposed_ratio: float = 0.35
    base_demand: int
    priority: int = Field(ge=1, le=5)  # 5 = highest
    vulnerable_ratio: float = 0.25
    uncertainty: float = Field(default=0.18, ge=0.0, le=1.0)
    isolation_index: float = Field(default=0.2, ge=0.0, le=1.0)
    terrain: str = "urban"
    preferred_types: list[ResourceType] = Field(default_factory=lambda: ["rescue_team", "boat"])
    description: str = ""
    field_report: str | None = None
    provenance: DataProvenance = "ESTIMATED"


class RescueResource(BaseModel):
    id: str
    name: str
    resource_type: ResourceType
    capacity: int
    speed_factor: float = 1.0
    available: bool = True
    base_node_id: str
    home_label: str
    compatible_terrains: list[str] = Field(default_factory=lambda: ["urban", "riverine", "island", "coastal"])
    max_travel_min: float = 90.0
    operational_note: str = ""
    provenance: DataProvenance = "USER-REPORTED"


class DisruptionPreset(BaseModel):
    id: str
    label: str
    description: str
    action_type: Literal["block_road", "expand_flood", "demand_surge", "resource_offline", "compound"]
    payload: dict[str, Any] = Field(default_factory=dict)


class ScenarioConfig(BaseModel):
    id: str
    name: str
    short_name: str
    state: str
    district: str
    region_type: str
    center: Coordinate
    zoom: int = 12
    bbox: list[float]  # [south, west, north, east]
    summary: str
    historical_context: str
    flood_stage: int = 1
    sar_acquisition_label: str
    uncertainty_lambda: float = 0.35
    nodes: list[MapNode]
    edges: list[RoadEdge]
    flood_polygons: list[FloodPolygon]
    zones: list[EmergencyZone]
    resources: list[RescueResource]
    disruption_presets: list[DisruptionPreset]
    datasets: list[DatasetRecord]
    is_demo: bool = True


class ObjectiveWeights(BaseModel):
    alpha_time: float = Field(default=1.0, ge=0.0, le=10.0)
    beta_unmet: float = Field(default=4.5, ge=0.0, le=15.0)
    gamma_risk: float = Field(default=1.6, ge=0.0, le=10.0)
    delta_fairness: float = Field(default=2.2, ge=0.0, le=10.0)
    uncertainty_lambda: float = Field(default=0.35, ge=0.0, le=1.5)
    churn_penalty: float = Field(default=0.0, ge=0.0, le=5.0)
    use_warm_start: bool = Field(default=True)
    use_depth_physics: bool = Field(default=True)


class OptimizeRequest(BaseModel):
    scenario_id: str
    solver_mode: SolverMode = "both"
    qaoa_layers: int = Field(default=2, ge=1, le=3)
    shots: int = Field(default=512, ge=64, le=4096)
    weights: ObjectiveWeights = Field(default_factory=ObjectiveWeights)
    tag: str = "Initial Plan"


class DisruptionRequest(BaseModel):
    scenario_id: str
    event_type: Literal[
        "block_road",
        "restore_road",
        "expand_flood",
        "demand_surge",
        "add_settlement",
        "resource_availability",
        "field_report",
        "update_resource",
        "update_zone",
        "preset",
    ]
    payload: dict[str, Any] = Field(default_factory=dict)
    reoptimize: bool = True
    solver_mode: SolverMode = "both"
    qaoa_layers: int = Field(default=2, ge=1, le=3)
    shots: int = Field(default=512, ge=64, le=4096)
    weights: ObjectiveWeights = Field(default_factory=ObjectiveWeights)


class AssignmentItem(BaseModel):
    resource_id: str
    resource_name: str
    resource_type: ResourceType
    zone_id: str
    zone_name: str
    base_node_id: str
    route_node_ids: list[str]
    route_edge_ids: list[str]
    route_edge_names: list[str]
    route_coords: list[list[float]]  # [[lat, lng], ...]
    distance_km: float
    travel_time_min: float
    demand_served: int
    zone_effective_demand: int
    risk_score: float
    feasibility_status: Literal["feasible", "degraded", "fallback"]
    rationale: str


class ZoneResult(BaseModel):
    zone_id: str
    zone_name: str
    severity: str
    priority: int
    base_demand: int
    effective_demand: int
    uncertainty: float
    isolation_index: float
    allocated_capacity: int
    demand_served: int
    unmet_demand: int
    coverage_pct: float
    assigned_resources: list[str]
    nearest_hospital_min: float | None
    nearest_shelter_min: float | None
    status: Literal["covered", "partial", "critical_gap", "isolated"]


class SolverMetrics(BaseModel):
    solver_name: str
    backend: str
    status: str
    objective_value: float
    runtime_ms: float
    total_demand: int
    total_effective_demand: int
    demand_served: int
    unmet_demand: int
    coverage_pct: float
    avg_response_time_min: float
    max_response_time_min: float
    resource_utilization_pct: float
    jains_fairness_index: float
    constraint_violations: int
    feasible: bool
    time_term: float
    unmet_term: float
    risk_term: float
    fairness_term: float
    churn_count: int = 0
    churn_term: float = 0.0


class QAOADetails(BaseModel):
    num_full_variables: int
    num_qubits: int
    pruned_variables: int
    circuit_depth: int
    gate_counts: dict[str, int]
    qaoa_layers: int
    shots: int
    optimizer_method: str
    optimizer_iterations: int
    best_gamma: list[float]
    best_beta: list[float]
    best_bitstring: str
    best_energy: float
    ising_offset: float
    num_linear_terms: int
    num_quadratic_terms: int
    energy_convergence: list[dict[str, float]]
    measurement_distribution: list[dict[str, Any]]
    variable_labels: list[str]
    qubo_preview: list[dict[str, Any]]
    circuit_ascii: str
    circuit_layers_json: list[dict[str, Any]]
    simulator_note: str
    feasibility_rate_pct: float
    warm_started: bool = False
    penalty_scale: float = 6.5


class OptimizationResult(BaseModel):
    run_id: str
    scenario_id: str
    scenario_name: str
    tag: str
    timestamp: str
    weights: ObjectiveWeights
    executive_summary: str
    selected_solver: str
    assignments: list[AssignmentItem]
    zone_results: list[ZoneResult]
    quantum_metrics: SolverMetrics | None = None
    classical_metrics: SolverMetrics
    qaoa_details: QAOADetails | None = None
    unassigned_resources: list[str]
    blocked_edges: list[str]
    data_provenance_summary: dict[str, int]
    assumptions: list[str]


class ReplayEvent(BaseModel):
    id: str
    timestamp: str
    event_type: str
    title: str
    description: str
    severity: Literal["info", "warning", "critical", "success"]
    provenance: DataProvenance = "USER-REPORTED"
    affected_ids: list[str] = Field(default_factory=list)


class ReplayDiff(BaseModel):
    previous_run_id: str
    current_run_id: str
    unchanged_assignments: list[dict[str, Any]]
    changed_assignments: list[dict[str, Any]]
    added_assignments: list[dict[str, Any]]
    removed_assignments: list[dict[str, Any]]
    resources_lost: list[str]
    zones_gained_coverage: list[str]
    zones_lost_coverage: list[str]
    metric_deltas: dict[str, float]
    explanations: list[str]
