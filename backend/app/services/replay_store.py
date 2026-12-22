from __future__ import annotations

import copy
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.models.schemas import (
    DisruptionRequest,
    EmergencyZone,
    MapNode,
    ObjectiveWeights,
    OptimizationResult,
    ReplayDiff,
    ReplayEvent,
    ScenarioConfig,
)
from app.services.geospatial import compute_impact_assessment
from app.services.optimizer import run_optimization

SCENARIO_DIR = Path(__file__).resolve().parent.parent / "data" / "scenarios"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ScenarioSession:
    def __init__(self, base_config: ScenarioConfig) -> None:
        self.base_config = base_config
        self.current: ScenarioConfig = copy.deepcopy(base_config)
        self.initial_run: OptimizationResult | None = None
        self.previous_run: OptimizationResult | None = None
        self.latest_run: OptimizationResult | None = None
        self.run_history: list[OptimizationResult] = []
        self.events: list[ReplayEvent] = [
            ReplayEvent(
                id=f"ev-{uuid.uuid4().hex[:6]}",
                timestamp=_now_iso(),
                event_type="scenario_loaded",
                title=f"Loaded {base_config.short_name} Demo Scenario",
                description="Initialized baseline network graph, flood polygons, SAR demo metadata, and emergency resources.",
                severity="info",
                provenance="SIMULATED",
                affected_ids=[base_config.id],
            )
        ]
        self.latest_diff: ReplayDiff | None = None


class ScenarioManager:
    """Configuration-driven registry & Resilience Replay state manager."""

    def __init__(self) -> None:
        self._templates: dict[str, ScenarioConfig] = {}
        self._sessions: dict[str, ScenarioSession] = {}
        self.load_all_scenarios()

    def load_all_scenarios(self) -> None:
        self._templates.clear()
        for path in sorted(SCENARIO_DIR.glob("*.json")):
            with path.open("r", encoding="utf-8") as f:
                raw = json.load(f)
            cfg = ScenarioConfig.model_validate(raw)
            self._templates[cfg.id] = cfg

    def list_scenarios(self) -> list[dict[str, Any]]:
        out = []
        for cfg in self._templates.values():
            sess = self._sessions.get(cfg.id)
            active = sess.current if sess else cfg
            out.append(
                {
                    "id": cfg.id,
                    "name": cfg.name,
                    "short_name": cfg.short_name,
                    "state": cfg.state,
                    "district": cfg.district,
                    "region_type": cfg.region_type,
                    "center": cfg.center.model_dump(),
                    "zoom": cfg.zoom,
                    "summary": cfg.summary,
                    "flood_stage": active.flood_stage,
                    "zone_count": len(active.zones),
                    "resource_count": len(active.resources),
                    "blocked_roads": sum(1 for e in active.edges if e.status == "blocked"),
                    "has_run": bool(sess and sess.latest_run),
                    "is_demo": cfg.is_demo,
                }
            )
        return out

    def get_session(self, scenario_id: str) -> ScenarioSession:
        if scenario_id not in self._templates:
            raise KeyError(f"Unknown scenario_id: {scenario_id}")
        if scenario_id not in self._sessions:
            self._sessions[scenario_id] = ScenarioSession(self._templates[scenario_id])
        return self._sessions[scenario_id]

    def reset_session(self, scenario_id: str) -> ScenarioSession:
        if scenario_id not in self._templates:
            raise KeyError(f"Unknown scenario_id: {scenario_id}")
        self._sessions[scenario_id] = ScenarioSession(self._templates[scenario_id])
        return self._sessions[scenario_id]

    def run_plan(
        self,
        scenario_id: str,
        solver_mode: str = "both",
        qaoa_layers: int = 2,
        shots: int = 512,
        weights: ObjectiveWeights | None = None,
        tag: str = "Initial Plan",
    ) -> OptimizationResult:
        sess = self.get_session(scenario_id)
        if weights is not None:
            sess.current.uncertainty_lambda = weights.uncertainty_lambda
        prev_keys = (
            {(a.resource_id, a.zone_id) for a in sess.latest_run.assignments}
            if sess.latest_run is not None
            else None
        )
        prev_gamma = sess.latest_run.qaoa_details.best_gamma if (sess.latest_run and sess.latest_run.qaoa_details) else None
        prev_beta = sess.latest_run.qaoa_details.best_beta if (sess.latest_run and sess.latest_run.qaoa_details) else None
        result = run_optimization(
            sess.current,
            solver_mode=solver_mode,  # type: ignore[arg-type]
            qaoa_layers=qaoa_layers,
            shots=shots,
            weights=weights,
            tag=tag,
            prev_assignment_keys=prev_keys,
            prev_gamma=prev_gamma,
            prev_beta=prev_beta,
        )
        if sess.initial_run is None:
            sess.initial_run = result
        sess.previous_run = sess.latest_run
        sess.latest_run = result
        sess.run_history.append(result)
        if len(sess.run_history) > 20:
            sess.run_history = sess.run_history[-20:]
        if sess.previous_run is not None:
            sess.latest_diff = compute_replay_diff(sess.previous_run, result)
        sess.events.append(
            ReplayEvent(
                id=f"ev-{uuid.uuid4().hex[:6]}",
                timestamp=_now_iso(),
                event_type="optimization_run",
                title=f"Optimization Executed: {tag}",
                description=result.executive_summary,
                severity="success",
                provenance="ESTIMATED",
                affected_ids=[result.run_id],
            )
        )
        return result

    def apply_disruption(self, req: DisruptionRequest) -> dict[str, Any]:
        sess = self.get_session(req.scenario_id)
        sc = sess.current
        # Ensure we have a baseline run before diffing a disruption
        if sess.latest_run is None:
            self.run_plan(
                req.scenario_id,
                solver_mode=req.solver_mode,
                qaoa_layers=req.qaoa_layers,
                shots=req.shots,
                weights=req.weights,
                tag="Baseline Plan",
            )

        events_added: list[ReplayEvent] = []
        p = req.payload or {}

        def _apply_block_road(edge_id: str, note: str = "") -> None:
            for e in sc.edges:
                if e.id == edge_id:
                    e.status = "blocked"
                    e.status_note = note or "Marked blocked via Resilience Replay (USER-REPORTED)"
                    e.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="block_road",
                            title=f"Corridor Blocked: {e.name}",
                            description=e.status_note,
                            severity="critical",
                            provenance="USER-REPORTED",
                            affected_ids=[e.id, e.source, e.target],
                        )
                    )
                    return
            raise ValueError(f"Road edge not found: {edge_id}")

        def _apply_expand_flood(stage: int) -> None:
            target_stage = max(sc.flood_stage, min(2, stage))
            if target_stage == sc.flood_stage:
                # Even if already stage 2, modestly widen demand/exposure to demonstrate dynamic replay
                for z in sc.zones[:2]:
                    z.exposed_ratio = min(0.95, round(z.exposed_ratio + 0.08, 2))
                    z.base_demand += 25
                    z.uncertainty = min(0.85, round(z.uncertainty + 0.06, 2))
                note = "Further flood expansion intensified exposed population & demand in top-priority zones."
            else:
                sc.flood_stage = target_stage
                for z in sc.zones:
                    if z.priority >= 4:
                        z.exposed_ratio = min(0.95, round(z.exposed_ratio + 0.10, 2))
                        z.base_demand += 30
                        z.uncertainty = min(0.85, round(z.uncertainty + 0.08, 2))
                for e in sc.edges:
                    if e.status == "open" and e.elevation_m <= 16:
                        e.status = "flood_adjacent"
                        e.risk_factor = min(0.95, round(e.risk_factor + 0.18, 2))
                        e.status_note = "Adjacent to expanded Stage-2 flood footprint (SIMULATED)"
                note = f"Activated Stage-{target_stage} flood polygon; elevated demand, uncertainty & low-lying road caution."
            events_added.append(
                ReplayEvent(
                    id=f"ev-{uuid.uuid4().hex[:6]}",
                    timestamp=_now_iso(),
                    event_type="expand_flood",
                    title=f"Flood Extent Expanded (Stage {sc.flood_stage})",
                    description=note,
                    severity="warning",
                    provenance="SIMULATED",
                    affected_ids=[fp.id for fp in sc.flood_polygons if fp.stage <= sc.flood_stage],
                )
            )

        def _apply_demand_surge(zone_id: str, delta: int) -> None:
            for z in sc.zones:
                if z.id == zone_id:
                    z.base_demand = max(10, z.base_demand + int(delta))
                    z.uncertainty = min(0.9, round(z.uncertainty + (0.05 if delta > 0 else -0.02), 2))
                    z.priority = min(5, z.priority + (1 if delta >= 50 else 0))
                    z.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="demand_surge",
                            title=f"Demand Surge in {z.name} ({delta:+d})",
                            description=f"Estimated base demand updated to {z.base_demand} units; uncertainty now {int(z.uncertainty*100)}%.",
                            severity="warning" if delta > 0 else "info",
                            provenance="USER-REPORTED",
                            affected_ids=[z.id],
                        )
                    )
                    return
            raise ValueError(f"Zone not found: {zone_id}")

        def _apply_resource_availability(res_id: str, available: bool, reason: str = "") -> None:
            for r in sc.resources:
                if r.id == res_id:
                    r.available = bool(available)
                    r.operational_note = reason or ("Offline (disruption)" if not available else "Restored to active duty")
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="resource_availability",
                            title=f"{r.name} {'Online' if available else 'Offline'}",
                            description=r.operational_note,
                            severity="info" if available else "critical",
                            provenance="USER-REPORTED",
                            affected_ids=[r.id],
                        )
                    )
                    return
            raise ValueError(f"Resource not found: {res_id}")

        et = req.event_type
        if et == "block_road":
            _apply_block_road(str(p.get("edge_id", "E1")), str(p.get("note", "")))
        elif et == "restore_road":
            edge_id = str(p.get("edge_id", ""))
            found = False
            for e in sc.edges:
                if e.id == edge_id:
                    e.status = "open"
                    e.status_note = "Restored after field clearance verification (USER-REPORTED)"
                    e.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="restore_road",
                            title=f"Corridor Restored: {e.name}",
                            description=e.status_note,
                            severity="success",
                            provenance="USER-REPORTED",
                            affected_ids=[e.id],
                        )
                    )
                    found = True
                    break
            if not found:
                raise ValueError(f"Road edge not found: {edge_id}")
        elif et == "expand_flood":
            _apply_expand_flood(int(p.get("stage", sc.flood_stage + 1)))
        elif et == "demand_surge":
            _apply_demand_surge(str(p.get("zone_id", sc.zones[0].id)), int(p.get("delta", 50)))
        elif et == "resource_availability":
            _apply_resource_availability(str(p.get("resource_id", "R1")), bool(p.get("available", False)), str(p.get("note", "")))
        elif et == "field_report":
            zone_id = str(p.get("zone_id", sc.zones[0].id))
            report = str(p.get("report", "Rising water reported by local volunteers.")).strip()
            unc_delta = float(p.get("uncertainty_delta", 0.12))
            for z in sc.zones:
                if z.id == zone_id:
                    z.field_report = report
                    z.uncertainty = max(0.05, min(0.95, round(z.uncertainty + unc_delta, 2)))
                    z.base_demand += int(p.get("demand_delta", 20))
                    z.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="field_report",
                            title=f"Field Report: {z.name}",
                            description=f"{report} (demand updated to {z.base_demand}, uncertainty {int(z.uncertainty*100)}%)",
                            severity="warning",
                            provenance="USER-REPORTED",
                            affected_ids=[z.id],
                        )
                    )
                    break
        elif et == "add_settlement":
            new_id = f"Z{len(sc.zones) + 1}"
            lat = float(p.get("lat", sc.center.lat + 0.012))
            lng = float(p.get("lng", sc.center.lng + 0.014))
            name = str(p.get("name", f"New Affected Hamlet {new_id}")).strip()
            demand = int(p.get("base_demand", 110))
            pop = int(p.get("base_population", 3200))
            prio = int(p.get("priority", 4))
            terrain = str(p.get("terrain", "riverine"))
            sc.nodes.append(MapNode(id=new_id, name=name, node_type="zone", lat=lat, lng=lng, elevation_m=12))
            # Connect to nearest non-zone or existing junction node
            nearest = min(
                [n for n in sc.nodes if n.id != new_id],
                key=lambda n: (n.lat - lat) ** 2 + (n.lng - lng) ** 2,
            )
            new_edge_id = f"E{len(sc.edges) + 1}"
            from app.models.schemas import RoadEdge
            from app.services.geospatial import haversine_km

            dist = max(0.8, round(haversine_km(lat, lng, nearest.lat, nearest.lng), 2))
            sc.edges.append(
                RoadEdge(
                    id=new_edge_id,
                    name=f"{name} Access Link",
                    source=nearest.id,
                    target=new_id,
                    distance_km=dist,
                    base_speed_kmh=26,
                    elevation_m=13,
                    road_type="secondary",
                    status="flood_adjacent",
                    flood_overlap_ratio=0.3,
                    risk_factor=0.32,
                    provenance="USER-REPORTED",
                )
            )
            sc.zones.append(
                EmergencyZone(
                    id=new_id,
                    name=name,
                    node_id=new_id,
                    lat=lat,
                    lng=lng,
                    severity="high",
                    base_population=pop,
                    exposed_ratio=0.55,
                    base_demand=demand,
                    priority=max(1, min(5, prio)),
                    vulnerable_ratio=0.32,
                    uncertainty=0.38,
                    isolation_index=0.62,
                    terrain=terrain,
                    preferred_types=["boat", "rescue_team"],
                    description="User-reported affected settlement added during live replay.",
                    provenance="USER-REPORTED",
                )
            )
            events_added.append(
                ReplayEvent(
                    id=f"ev-{uuid.uuid4().hex[:6]}",
                    timestamp=_now_iso(),
                    event_type="add_settlement",
                    title=f"Added Settlement: {name}",
                    description=f"Connected via {nearest.name} ({dist} km). Demand {demand}, high initial uncertainty (38%).",
                    severity="warning",
                    provenance="USER-REPORTED",
                    affected_ids=[new_id, new_edge_id],
                )
            )
        elif et == "update_resource":
            rid = str(p.get("resource_id", ""))
            for r in sc.resources:
                if r.id == rid:
                    if "capacity" in p:
                        r.capacity = max(10, int(p["capacity"]))
                    if "available" in p:
                        r.available = bool(p["available"])
                    if "base_node_id" in p:
                        r.base_node_id = str(p["base_node_id"])
                    if "max_travel_min" in p:
                        r.max_travel_min = max(10.0, float(p["max_travel_min"]))
                    r.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="update_resource",
                            title=f"Updated Resource: {r.name}",
                            description=f"Capacity {r.capacity}, Available: {r.available}, Base: {r.base_node_id}.",
                            severity="info",
                            provenance="USER-REPORTED",
                            affected_ids=[r.id],
                        )
                    )
                    break
        elif et == "update_zone":
            zid = str(p.get("zone_id", ""))
            for z in sc.zones:
                if z.id == zid:
                    if "base_demand" in p:
                        z.base_demand = max(10, int(p["base_demand"]))
                    if "priority" in p:
                        z.priority = max(1, min(5, int(p["priority"])))
                    if "uncertainty" in p:
                        z.uncertainty = max(0.0, min(1.0, float(p["uncertainty"])))
                    if "severity" in p:
                        z.severity = p["severity"]
                    z.provenance = "USER-REPORTED"
                    events_added.append(
                        ReplayEvent(
                            id=f"ev-{uuid.uuid4().hex[:6]}",
                            timestamp=_now_iso(),
                            event_type="update_zone",
                            title=f"Updated Zone: {z.name}",
                            description=f"Demand {z.base_demand}, Priority P{z.priority}, Uncertainty {int(z.uncertainty*100)}%.",
                            severity="info",
                            provenance="USER-REPORTED",
                            affected_ids=[z.id],
                        )
                    )
                    break
        elif et == "preset":
            preset_id = str(p.get("preset_id", ""))
            preset = next((pr for pr in sc.disruption_presets if pr.id == preset_id), None)
            if preset is None:
                raise ValueError(f"Unknown preset: {preset_id}")
            if preset.action_type == "block_road":
                _apply_block_road(preset.payload["edge_id"], preset.payload.get("note", preset.description))
            elif preset.action_type == "expand_flood":
                _apply_expand_flood(int(preset.payload.get("stage", 2)))
            elif preset.action_type == "demand_surge":
                _apply_demand_surge(preset.payload["zone_id"], int(preset.payload["delta"]))
            elif preset.action_type == "resource_offline":
                _apply_resource_availability(preset.payload["resource_id"], False, preset.description)
            elif preset.action_type == "compound":
                for eid in preset.payload.get("block_edges", []):
                    _apply_block_road(eid, f"Compound preset: {preset.label}")
                if ds := preset.payload.get("demand_surge"):
                    _apply_demand_surge(ds["zone_id"], int(ds["delta"]))
                for rid in preset.payload.get("offline_resources", []):
                    _apply_resource_availability(rid, False, f"Offline under {preset.label}")

        sess.events.extend(events_added)
        new_result = None
        if req.reoptimize:
            tag_label = events_added[0].title if events_added else "Re-optimized Plan"
            new_result = self.run_plan(
                req.scenario_id,
                solver_mode=req.solver_mode,
                qaoa_layers=req.qaoa_layers,
                shots=req.shots,
                weights=req.weights,
                tag=f"Replay: {tag_label}",
            )

        return {
            "scenario": sess.current.model_dump(),
            "impact": compute_impact_assessment(sess.current),
            "initial_run": sess.initial_run.model_dump() if sess.initial_run else None,
            "previous_run": sess.previous_run.model_dump() if sess.previous_run else None,
            "latest_run": new_result.model_dump() if new_result else (sess.latest_run.model_dump() if sess.latest_run else None),
            "diff": sess.latest_diff.model_dump() if sess.latest_diff else None,
            "events": [e.model_dump() for e in sess.events],
        }

    def run_stress_test(self, scenario_id: str, weights: ObjectiveWeights | None = None) -> dict[str, Any]:
        """Multi-scenario resilience stress test without mutating the live session."""
        sess = self.get_session(scenario_id)
        base_res = run_optimization(sess.current, solver_mode="classical_exact", weights=weights, tag="Current Active")
        tests = []

        # Test 1: Critical bridge/first non-blocked edge fails
        sc1 = copy.deepcopy(sess.current)
        target_edge = next((e for e in sc1.edges if e.is_bridge and e.status != "blocked"), None) or next((e for e in sc1.edges if e.status != "blocked"), None)
        if target_edge:
            target_edge.status = "blocked"
            r1 = run_optimization(sc1, solver_mode="classical_exact", weights=weights, tag=f"{target_edge.name} Blocked")
            tests.append({
                "scenario": f"Failure of {target_edge.name}",
                "coverage_pct": r1.classical_metrics.coverage_pct,
                "unmet_demand": r1.classical_metrics.unmet_demand,
                "avg_eta_min": r1.classical_metrics.avg_response_time_min,
                "fairness": r1.classical_metrics.jains_fairness_index,
                "objective": r1.classical_metrics.objective_value,
                "delta_coverage": round(r1.classical_metrics.coverage_pct - base_res.classical_metrics.coverage_pct, 1),
            })

        # Test 2: Demand surge +30% in highest-priority zone
        sc2 = copy.deepcopy(sess.current)
        top_z = max(sc2.zones, key=lambda z: (z.priority, z.base_demand))
        top_z.base_demand = int(round(top_z.base_demand * 1.35))
        r2 = run_optimization(sc2, solver_mode="classical_exact", weights=weights, tag=f"{top_z.name} +35% Surge")
        tests.append({
            "scenario": f"+35% Demand Surge ({top_z.name})",
            "coverage_pct": r2.classical_metrics.coverage_pct,
            "unmet_demand": r2.classical_metrics.unmet_demand,
            "avg_eta_min": r2.classical_metrics.avg_response_time_min,
            "fairness": r2.classical_metrics.jains_fairness_index,
            "objective": r2.classical_metrics.objective_value,
            "delta_coverage": round(r2.classical_metrics.coverage_pct - base_res.classical_metrics.coverage_pct, 1),
        })

        # Test 3: Loss of highest-capacity boat/unit
        sc3 = copy.deepcopy(sess.current)
        top_r = max([r for r in sc3.resources if r.available], key=lambda r: r.capacity, default=None)
        if top_r:
            top_r.available = False
            r3 = run_optimization(sc3, solver_mode="classical_exact", weights=weights, tag=f"{top_r.name} Offline")
            tests.append({
                "scenario": f"Unit Loss: {top_r.name}",
                "coverage_pct": r3.classical_metrics.coverage_pct,
                "unmet_demand": r3.classical_metrics.unmet_demand,
                "avg_eta_min": r3.classical_metrics.avg_response_time_min,
                "fairness": r3.classical_metrics.jains_fairness_index,
                "objective": r3.classical_metrics.objective_value,
                "delta_coverage": round(r3.classical_metrics.coverage_pct - base_res.classical_metrics.coverage_pct, 1),
            })

        # Test 4: Low / Nominal / High Uncertainty Envelope (Robust Regret check)
        envelope = []
        for label, mult in [("Low Impact (0.85×)", 0.85), ("Nominal (1.00×)", 1.0), ("High Stress (1.25×)", 1.25)]:
            sce = copy.deepcopy(sess.current)
            for z in sce.zones:
                z.base_demand = max(10, int(round(z.base_demand * mult)))
            re = run_optimization(sce, solver_mode="classical_exact", weights=weights, tag=label)
            envelope.append({
                "scenario": label,
                "coverage_pct": re.classical_metrics.coverage_pct,
                "unmet_demand": re.classical_metrics.unmet_demand,
                "avg_eta_min": re.classical_metrics.avg_response_time_min,
                "fairness": re.classical_metrics.jains_fairness_index,
                "delta_coverage": round(re.classical_metrics.coverage_pct - base_res.classical_metrics.coverage_pct, 1),
            })

        return {
            "baseline": {
                "scenario": "Current Active State",
                "coverage_pct": base_res.classical_metrics.coverage_pct,
                "unmet_demand": base_res.classical_metrics.unmet_demand,
                "avg_eta_min": base_res.classical_metrics.avg_response_time_min,
                "fairness": base_res.classical_metrics.jains_fairness_index,
                "objective": base_res.classical_metrics.objective_value,
                "delta_coverage": 0.0,
            },
            "stress_tests": tests,
            "uncertainty_envelope": envelope,
        }


def compute_replay_diff(prev: OptimizationResult, curr: OptimizationResult) -> ReplayDiff:
    prev_map = {a.resource_id: a for a in prev.assignments}
    curr_map = {a.resource_id: a for a in curr.assignments}

    unchanged, changed, added, removed = [], [], [], []
    resources_lost = []
    explanations: list[str] = []

    all_rids = sorted(set(prev_map.keys()) | set(curr_map.keys()))
    for rid in all_rids:
        pa, ca = prev_map.get(rid), curr_map.get(rid)
        if pa and ca:
            same_zone = pa.zone_id == ca.zone_id
            same_route = pa.route_edge_ids == ca.route_edge_ids
            if same_zone and same_route:
                unchanged.append({
                    "resource_id": rid,
                    "resource_name": ca.resource_name,
                    "zone_name": ca.zone_name,
                    "travel_time_min": ca.travel_time_min,
                })
            else:
                reason = (
                    "Reassigned zone to protect priority/fairness balance under updated constraints."
                    if not same_zone
                    else f"Rerouted around disrupted corridor ({' → '.join(ca.route_edge_names[:3])}); ETA {pa.travel_time_min} → {ca.travel_time_min} min."
                )
                changed.append({
                    "resource_id": rid,
                    "resource_name": ca.resource_name,
                    "from_zone": pa.zone_name,
                    "to_zone": ca.zone_name,
                    "from_eta": pa.travel_time_min,
                    "to_eta": ca.travel_time_min,
                    "route_changed": not same_route,
                    "reason": reason,
                })
                explanations.append(f"{ca.resource_name} ({rid}): {pa.zone_name} → {ca.zone_name} — {reason}")
        elif pa and not ca:
            removed.append({
                "resource_id": rid,
                "resource_name": pa.resource_name,
                "zone_name": pa.zone_name,
                "travel_time_min": pa.travel_time_min,
            })
            resources_lost.append(f"{pa.resource_name} ({rid})")
            explanations.append(f"{pa.resource_name} ({rid}) removed from {pa.zone_name} (unavailable or no feasible route).")
        elif ca and not pa:
            added.append({
                "resource_id": rid,
                "resource_name": ca.resource_name,
                "zone_name": ca.zone_name,
                "travel_time_min": ca.travel_time_min,
            })
            explanations.append(f"{ca.resource_name} ({rid}) newly dispatched to {ca.zone_name} (ETA {ca.travel_time_min} min).")

    prev_z = {z.zone_id: z for z in prev.zone_results}
    curr_z = {z.zone_id: z for z in curr.zone_results}
    gained, lost = [], []
    for zid, cz in curr_z.items():
        pz = prev_z.get(zid)
        if not pz:
            gained.append(f"{cz.zone_name} (new zone, {cz.coverage_pct:.0f}%)")
            continue
        if cz.coverage_pct - pz.coverage_pct >= 5:
            gained.append(f"{cz.zone_name} ({pz.coverage_pct:.0f}% → {cz.coverage_pct:.0f}%)")
        elif pz.coverage_pct - cz.coverage_pct >= 5:
            lost.append(f"{cz.zone_name} ({pz.coverage_pct:.0f}% → {cz.coverage_pct:.0f}%)")

    pm = prev.quantum_metrics if (prev.selected_solver.startswith("Hybrid") and prev.quantum_metrics) else prev.classical_metrics
    cm = curr.quantum_metrics if (curr.selected_solver.startswith("Hybrid") and curr.quantum_metrics) else curr.classical_metrics

    deltas = {
        "coverage_pct": round(cm.coverage_pct - pm.coverage_pct, 1),
        "unmet_demand": round(cm.unmet_demand - pm.unmet_demand, 1),
        "avg_response_time_min": round(cm.avg_response_time_min - pm.avg_response_time_min, 1),
        "jains_fairness_index": round(cm.jains_fairness_index - pm.jains_fairness_index, 3),
        "objective_value": round(cm.objective_value - pm.objective_value, 3),
    }

    if not explanations:
        explanations.append(
            "No assignments shifted because the disruption did not invalidate active shortest routes or optimal priority rankings."
        )

    return ReplayDiff(
        previous_run_id=prev.run_id,
        current_run_id=curr.run_id,
        unchanged_assignments=unchanged,
        changed_assignments=changed,
        added_assignments=added,
        removed_assignments=removed,
        resources_lost=resources_lost,
        zones_gained_coverage=gained,
        zones_lost_coverage=lost,
        metric_deltas=deltas,
        explanations=explanations,
    )
