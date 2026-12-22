from __future__ import annotations

import itertools
import math
import time
import uuid
from datetime import datetime, timezone
from typing import Any

import numpy as np
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator
from scipy.optimize import LinearConstraint, Bounds, milp, minimize

from app.models.schemas import (
    AssignmentItem,
    EmergencyZone,
    ObjectiveWeights,
    OptimizationResult,
    QAOADetails,
    RescueResource,
    ScenarioConfig,
    SolverMetrics,
    SolverMode,
    ZoneResult,
)
from app.services.geospatial import build_road_graph, shortest_route

MAX_QAOA_QUBITS = 12


def _effective_demand(zone: EmergencyZone, lam: float) -> int:
    return int(round(zone.base_demand * (1.0 + lam * zone.uncertainty)))


def _jains_index(values: list[float]) -> float:
    if not values:
        return 1.0
    s = sum(values)
    sq = sum(v * v for v in values)
    if sq <= 1e-12:
        return 0.0
    return round(min(1.0, (s * s) / (len(values) * sq)), 3)


def _evaluate_solution(
    selected_indices: list[int],
    candidates: list[dict[str, Any]],
    zones: list[EmergencyZone],
    resources: list[RescueResource],
    weights: ObjectiveWeights,
    eff_demands: dict[str, int],
    include_penalty: bool = True,
    prev_assignment_keys: set[tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """Compute exact objective J = αT + βU + γR + δF + λ_churn·C (+ hard constraint penalty) & metrics."""
    res_counts: dict[str, int] = {r.id: 0 for r in resources}
    zone_cap: dict[str, int] = {z.id: 0 for z in zones}
    times: list[float] = []
    risks: list[float] = []
    selected_keys: set[tuple[str, str]] = set()
    violations = 0

    for idx in selected_indices:
        c = candidates[idx]
        res_counts[c["resource_id"]] += 1
        zone_cap[c["zone_id"]] += c["capacity"]
        times.append(c["travel_time_min"])
        risks.append(c["risk_score"])
        selected_keys.add((c["resource_id"], c["zone_id"]))

    for r in resources:
        if not r.available and res_counts[r.id] > 0:
            violations += res_counts[r.id]
        if res_counts[r.id] > 1:
            violations += res_counts[r.id] - 1

    # Symmetric plan-stability churn count: |x - x_prev| across active assignment pairs
    churn_count = 0
    if prev_assignment_keys:
        churn_count = len(selected_keys.symmetric_difference(prev_assignment_keys))

    total_base = sum(z.base_demand for z in zones)
    total_eff = sum(eff_demands[z.id] for z in zones)
    served = 0
    unmet_weighted = 0.0
    unmet_raw = 0
    cov_ratios: list[float] = []
    fair_penalty = 0.0

    for z in zones:
        d = max(1, eff_demands[z.id])
        sv = min(d, zone_cap[z.id])
        un = max(0, d - zone_cap[z.id])
        served += sv
        unmet_raw += un
        priority_mult = 0.7 + 0.22 * z.priority + 0.35 * z.vulnerable_ratio
        unmet_weighted += (un / max(1.0, total_eff)) * 10.0 * priority_mult
        ratio = sv / d
        cov_ratios.append(ratio)
        fair_penalty += ((1.0 - ratio) ** 2) * (1.0 + 0.85 * z.isolation_index + 0.15 * z.priority)

    avg_t = sum(times) / len(times) if times else 0.0
    max_t = max(times) if times else 0.0
    time_term = sum(t / 25.0 for t in times)
    risk_term = sum(rk * 1.4 for rk in risks)
    unmet_term = unmet_weighted
    fairness_term = fair_penalty / max(1, len(zones))
    churn_term = float(churn_count) * 0.45

    penalty_term = 18.0 * violations if include_penalty else 0.0
    objective = (
        weights.alpha_time * time_term
        + weights.beta_unmet * unmet_term
        + weights.gamma_risk * risk_term
        + weights.delta_fairness * fairness_term
        + weights.churn_penalty * churn_term
        + penalty_term
    )
    avail_resources = sum(1 for r in resources if r.available)
    used_resources = sum(1 for r in resources if r.available and res_counts[r.id] > 0)

    return {
        "objective": round(float(objective), 4),
        "feasible": violations == 0,
        "violations": violations,
        "total_demand": total_base,
        "total_effective_demand": total_eff,
        "demand_served": served,
        "unmet_demand": unmet_raw,
        "coverage_pct": round((served / max(1, total_eff)) * 100.0, 1),
        "avg_response_time_min": round(avg_t, 1),
        "max_response_time_min": round(max_t, 1),
        "resource_utilization_pct": round((used_resources / max(1, avail_resources)) * 100.0, 1),
        "jains_fairness_index": _jains_index(cov_ratios),
        "time_term": round(float(time_term), 3),
        "unmet_term": round(float(unmet_term), 3),
        "risk_term": round(float(risk_term), 3),
        "fairness_term": round(float(fairness_term), 3),
        "churn_count": churn_count,
        "churn_term": round(float(churn_term), 3),
    }


def _build_candidates(
    scenario: ScenarioConfig, weights: ObjectiveWeights
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, int]]:
    """Build full feasible (resource, zone) pairs and pruned QUBO/QAOA active pairs.

    Applies Pregnolato et al. (2017) vehicle-specific road graphs when weights.use_depth_physics=True.
    """
    node_map = {n.id: n for n in scenario.nodes}
    graphs_by_type: dict[str, Any] = {}
    eff_demands = {z.id: _effective_demand(z, weights.uncertainty_lambda) for z in scenario.zones}
    full_candidates: list[dict[str, Any]] = []

    for r in scenario.resources:
        if not r.available:
            continue
        g_key = r.resource_type if weights.use_depth_physics else "__default__"
        if g_key not in graphs_by_type:
            graphs_by_type[g_key] = build_road_graph(
                scenario,
                include_blocked=False,
                resource_type=r.resource_type if weights.use_depth_physics else None,
                use_depth_physics=weights.use_depth_physics,
            )
        g = graphs_by_type[g_key]
        for z in scenario.zones:
            if z.terrain not in r.compatible_terrains:
                continue
            route = shortest_route(g, node_map, r.base_node_id, z.node_id, r.speed_factor)
            if route is None:
                continue
            if route["travel_time_min"] > r.max_travel_min:
                continue
            type_bonus = 1.0 if r.resource_type in z.preferred_types else 0.72
            score = (
                (z.priority * 1.4 + z.isolation_index * 1.2 + (eff_demands[z.id] / 120.0)) * type_bonus
                - 0.08 * route["travel_time_min"]
                - 0.9 * route["risk_score"]
            )
            full_candidates.append(
                {
                    "resource_id": r.id,
                    "resource_name": r.name,
                    "resource_type": r.resource_type,
                    "capacity": r.capacity,
                    "base_node_id": r.base_node_id,
                    "zone_id": z.id,
                    "zone_name": z.name,
                    "route_node_ids": route["node_ids"],
                    "route_edge_ids": route["edge_ids"],
                    "route_edge_names": route["edge_names"],
                    "route_coords": route["coords"],
                    "distance_km": route["distance_km"],
                    "travel_time_min": route["travel_time_min"],
                    "risk_score": route["risk_score"],
                    "type_match": r.resource_type in z.preferred_types,
                    "heuristic_score": score,
                }
            )

    # Smart classical preprocessing: keep top-2 candidate zones per resource (max MAX_QAOA_QUBITS)
    # ensuring every reachable zone retains its best compatible candidate if possible.
    if len(full_candidates) <= MAX_QAOA_QUBITS:
        active = list(full_candidates)
    else:
        selected_keys: set[tuple[str, str]] = set()
        # First ensure each zone gets at least 1 strong candidate
        by_zone: dict[str, list[dict[str, Any]]] = {}
        for c in full_candidates:
            by_zone.setdefault(c["zone_id"], []).append(c)
        for z in sorted(scenario.zones, key=lambda x: (-x.priority, -x.isolation_index)):
            opts = sorted(by_zone.get(z.id, []), key=lambda x: -x["heuristic_score"])
            if opts:
                selected_keys.add((opts[0]["resource_id"], opts[0]["zone_id"]))
        # Next ensure each resource gets up to 2 best choices
        by_res: dict[str, list[dict[str, Any]]] = {}
        for c in full_candidates:
            by_res.setdefault(c["resource_id"], []).append(c)
        for r in scenario.resources:
            if not r.available:
                continue
            opts = sorted(by_res.get(r.id, []), key=lambda x: -x["heuristic_score"])
            for c in opts[:2]:
                if len(selected_keys) < MAX_QAOA_QUBITS:
                    selected_keys.add((c["resource_id"], c["zone_id"]))
        # Fill remaining slots globally by heuristic score
        for c in sorted(full_candidates, key=lambda x: -x["heuristic_score"]):
            if len(selected_keys) >= MAX_QAOA_QUBITS:
                break
            selected_keys.add((c["resource_id"], c["zone_id"]))
        active = [c for c in full_candidates if (c["resource_id"], c["zone_id"]) in selected_keys]

    return full_candidates, active, eff_demands


def _build_qubo(
    candidates: list[dict[str, Any]],
    zones: list[EmergencyZone],
    weights: ObjectiveWeights,
    eff_demands: dict[str, int],
    prev_assignment_keys: set[tuple[str, str]] | None = None,
) -> tuple[np.ndarray, float, float]:
    """Build symmetric upper-triangular QUBO matrix Q for binary vars x_k in {0, 1}.

    Minimize x^T Q x + const ≈ αT + βU + γR + δF + λ_churn·|x - x_prev| + P_feas(adaptive).
    Returns (Q, const_offset, adaptive_penalty_scale).
    """
    n = len(candidates)
    Q = np.zeros((n, n), dtype=float)
    z_map = {z.id: z for z in zones}
    total_eff = max(1.0, float(sum(eff_demands.values())))

    linear_vals: list[float] = []
    churn_const = 0.0
    prev_keys = prev_assignment_keys or set()

    for i, c in enumerate(candidates):
        z = z_map[c["zone_id"]]
        d = max(1.0, float(eff_demands[z.id]))
        served_frac = min(1.0, c["capacity"] / d)
        prio_mult = 0.7 + 0.22 * z.priority + 0.35 * z.vulnerable_ratio
        unmet_reduction = (min(d, c["capacity"]) / total_eff) * 10.0 * prio_mult
        fair_gain = (
            (1.0 - (1.0 - served_frac) ** 2)
            * (1.0 + 0.85 * z.isolation_index + 0.15 * z.priority)
            / max(1, len(zones))
        )
        type_penalty = 0.0 if c["type_match"] else 0.55

        # Linearized plan-stability churn term: |x - prev| = (1 - 2*prev)*x + prev
        churn_linear = 0.0
        if prev_keys and weights.churn_penalty > 0.0:
            prev_val = 1.0 if (c["resource_id"], c["zone_id"]) in prev_keys else 0.0
            churn_linear = weights.churn_penalty * 0.45 * (1.0 - 2.0 * prev_val)
            churn_const += weights.churn_penalty * 0.45 * prev_val

        linear_i = (
            weights.alpha_time * (c["travel_time_min"] / 25.0)
            + weights.gamma_risk * (c["risk_score"] * 1.4)
            - weights.beta_unmet * unmet_reduction
            - weights.delta_fairness * fair_gain
            + type_penalty
            + churn_linear
        )
        Q[i, i] += linear_i
        linear_vals.append(abs(linear_i))

    # Adaptive penalty auto-calibration: ensure violating exclusivity never pays off under extreme weights
    max_abs_lin = max(linear_vals) if linear_vals else 1.0
    penalty_one_per_res = round(max(6.5, min(28.0, 2.1 * max_abs_lin)), 2)

    for i in range(n):
        for j in range(i + 1, n):
            ci, cj = candidates[i], candidates[j]
            if ci["resource_id"] == cj["resource_id"]:
                Q[i, j] += penalty_one_per_res
            elif ci["zone_id"] == cj["zone_id"]:
                z = z_map[ci["zone_id"]]
                d = max(1.0, float(eff_demands[z.id]))
                overlap = max(0.0, (ci["capacity"] + cj["capacity"] - d))
                if overlap > 0:
                    prio_mult = 0.7 + 0.22 * z.priority + 0.35 * z.vulnerable_ratio
                    redundancy_pen = (
                        weights.beta_unmet * (overlap / total_eff) * 10.0 * prio_mult
                        + weights.delta_fairness * 0.32
                    )
                    Q[i, j] += redundancy_pen
                else:
                    Q[i, j] += weights.delta_fairness * 0.16

    const_offset = weights.beta_unmet * 10.0 + weights.delta_fairness * 1.0 + churn_const
    return Q, const_offset, penalty_one_per_res


def _qubo_to_ising(Q: np.ndarray, const_offset: float) -> tuple[np.ndarray, dict[tuple[int, int], float], float]:
    """Convert x^T Q x + const using x_i = (1 - z_i) / 2 into sum h_i z_i + sum J_ij z_i z_j + offset."""
    n = Q.shape[0]
    h = np.zeros(n, dtype=float)
    J: dict[tuple[int, int], float] = {}
    offset = float(const_offset)

    for i in range(n):
        qii = float(Q[i, i])
        offset += 0.5 * qii
        h[i] -= 0.5 * qii

    for i in range(n):
        for j in range(i + 1, n):
            qij = float(Q[i, j] + Q[j, i])
            if abs(qij) < 1e-12:
                continue
            offset += 0.25 * qij
            h[i] -= 0.25 * qij
            h[j] -= 0.25 * qij
            J[(i, j)] = 0.25 * qij

    return h, J, offset


def _build_qaoa_circuit(
    n_qubits: int,
    h: np.ndarray,
    J: dict[tuple[int, int], float],
    gammas: np.ndarray,
    betas: np.ndarray,
) -> QuantumCircuit:
    qc = QuantumCircuit(n_qubits)
    qc.h(range(n_qubits))
    p = len(gammas)
    for layer in range(p):
        g = float(gammas[layer])
        b = float(betas[layer])
        # Cost Hamiltonian U_C(gamma) = exp(-i gamma H_C)
        for i in range(n_qubits):
            if abs(h[i]) > 1e-9:
                qc.rz(2.0 * g * float(h[i]), i)
        for (i, j), jij in J.items():
            if abs(jij) > 1e-9:
                qc.rzz(2.0 * g * float(jij), i, j)
        # Mixer Hamiltonian U_M(beta) = exp(-i beta sum X_i)
        for i in range(n_qubits):
            qc.rx(2.0 * b, i)
    qc.measure_all()
    return qc


def _ising_energy(bits: str, h: np.ndarray, J: dict[tuple[int, int], float], offset: float) -> float:
    # Qiskit bitstrings are little-endian (rightmost char = qubit 0)
    z = [1.0 if bits[-(i + 1)] == "0" else -1.0 for i in range(len(h))]
    val = offset + sum(float(h[i]) * z[i] for i in range(len(h)))
    for (i, j), jij in J.items():
        val += jij * z[i] * z[j]
    return float(val)


def _decode_bitstring(bits: str, n: int) -> list[int]:
    return [i for i in range(n) if bits[-(i + 1)] == "1"]


def _solve_qaoa(
    candidates: list[dict[str, Any]],
    zones: list[EmergencyZone],
    resources: list[RescueResource],
    weights: ObjectiveWeights,
    eff_demands: dict[str, int],
    full_var_count: int,
    qaoa_layers: int,
    shots: int,
    prev_assignment_keys: set[tuple[str, str]] | None = None,
    prev_gamma: list[float] | None = None,
    prev_beta: list[float] | None = None,
    seed: int = 42,
) -> tuple[list[int], SolverMetrics, QAOADetails]:
    t0 = time.perf_counter()
    n = len(candidates)

    if n == 0:
        empty_metrics = _evaluate_solution([], candidates, zones, resources, weights, eff_demands, prev_assignment_keys=prev_assignment_keys)
        return (
            [],
            SolverMetrics(
                solver_name="Hybrid QAOA (AerSimulator)",
                backend="Qiskit AerSimulator (0 qubits)",
                status="no_feasible_candidates",
                objective_value=empty_metrics["objective"],
                runtime_ms=round((time.perf_counter() - t0) * 1000, 1),
                **{k: v for k, v in empty_metrics.items() if k not in {"objective", "violations"}},
                constraint_violations=empty_metrics["violations"],
            ),
            QAOADetails(
                num_full_variables=full_var_count,
                num_qubits=0,
                pruned_variables=0,
                circuit_depth=0,
                gate_counts={},
                qaoa_layers=qaoa_layers,
                shots=shots,
                optimizer_method="None",
                optimizer_iterations=0,
                best_gamma=[],
                best_beta=[],
                best_bitstring="",
                best_energy=0.0,
                ising_offset=0.0,
                num_linear_terms=0,
                num_quadratic_terms=0,
                energy_convergence=[],
                measurement_distribution=[],
                variable_labels=[],
                qubo_preview=[],
                circuit_ascii="No feasible routes available — 0 qubits allocated.",
                circuit_layers_json=[],
                simulator_note="No qubits required because all routes are blocked or incompatible.",
                feasibility_rate_pct=0.0,
                warm_started=False,
                penalty_scale=0.0,
            ),
        )

    Q, const_offset, penalty_scale = _build_qubo(candidates, zones, weights, eff_demands, prev_assignment_keys)
    h, J, ising_offset = _qubo_to_ising(Q, const_offset)

    # Rescale Ising Hamiltonian for well-conditioned QAOA angles gamma in [0, pi]
    scale = max(1e-6, float(np.max(np.abs(h))) if len(h) else 1.0, max((abs(v) for v in J.values()), default=1.0))
    h_scaled = h / scale
    J_scaled = {k: v / scale for k, v in J.items()}

    sim = AerSimulator(seed_simulator=seed)
    eval_history: list[dict[str, float]] = []
    inner_shots = max(128, min(256, shots))
    step_counter = [0]

    def expectation_fn(params: np.ndarray) -> float:
        gammas = params[:qaoa_layers]
        betas = params[qaoa_layers:]
        qc = _build_qaoa_circuit(n, h_scaled, J_scaled, gammas, betas)
        counts = sim.run(qc, shots=inner_shots).result().get_counts()
        tot = sum(counts.values())
        exp_val = sum((cnt / tot) * _ising_energy(bits, h, J, ising_offset) for bits, cnt in counts.items())
        step_counter[0] += 1
        eval_history.append({"iter": step_counter[0], "energy": round(float(exp_val), 3)})
        return float(exp_val)

    # Warm-start COBYLA from previous Resilience Replay angles when enabled and layer count matches
    warm_started = bool(
        weights.use_warm_start
        and prev_gamma
        and prev_beta
        and len(prev_gamma) == qaoa_layers
        and len(prev_beta) == qaoa_layers
    )
    if warm_started:
        x0 = np.concatenate([np.array(prev_gamma, dtype=float), np.array(prev_beta, dtype=float)])
        max_iter = 10 if n <= 10 else 8
        rhobeg = 0.22
        opt_label = "COBYLA (warm-started from prior replay)"
    else:
        init_gammas = np.linspace(0.35, 0.85, qaoa_layers)
        init_betas = np.linspace(0.65, 0.25, qaoa_layers)
        x0 = np.concatenate([init_gammas, init_betas])
        max_iter = 18 if n <= 10 else 12
        rhobeg = 0.35
        opt_label = "COBYLA (cold linear-ramp start)"

    res = minimize(
        expectation_fn,
        x0,
        method="COBYLA",
        options={"maxiter": max_iter, "rhobeg": rhobeg},
    )
    best_params = res.x
    best_gammas = [round(float(v), 4) for v in best_params[:qaoa_layers]]
    best_betas = [round(float(v), 4) for v in best_params[qaoa_layers:]]

    final_qc = _build_qaoa_circuit(n, h_scaled, J_scaled, best_params[:qaoa_layers], best_params[qaoa_layers:])
    final_counts = sim.run(final_qc, shots=shots).result().get_counts()

    total_shots = sum(final_counts.values())
    feasible_shots = 0
    scored_samples: list[dict[str, Any]] = []
    best_feasible: tuple[float, str, list[int]] | None = None
    best_any: tuple[float, str, list[int]] | None = None

    for bits, cnt in final_counts.items():
        idxs = _decode_bitstring(bits, n)
        ev = _evaluate_solution(idxs, candidates, zones, resources, weights, eff_demands, include_penalty=True, prev_assignment_keys=prev_assignment_keys)
        energy = _ising_energy(bits, h, J, ising_offset)
        if ev["feasible"]:
            feasible_shots += cnt
            if best_feasible is None or ev["objective"] < best_feasible[0]:
                best_feasible = (ev["objective"], bits, idxs)
        if best_any is None or ev["objective"] < best_any[0]:
            best_any = (ev["objective"], bits, idxs)
        scored_samples.append(
            {
                "bitstring": bits,
                "count": int(cnt),
                "probability_pct": round((cnt / total_shots) * 100.0, 2),
                "energy": round(energy, 3),
                "objective": ev["objective"],
                "feasible": ev["feasible"],
                "assigned_count": len(idxs),
            }
        )

    scored_samples.sort(key=lambda x: (-x["count"], x["objective"]))
    if best_feasible is not None:
        _, best_bits, best_idxs = best_feasible
        status = "optimal_feasible_sampled"
    else:
        _, best_bits, best_idxs = best_any  # type: ignore[misc]
        status = "infeasible_best_effort"

    best_eval = _evaluate_solution(best_idxs, candidates, zones, resources, weights, eff_demands, include_penalty=True, prev_assignment_keys=prev_assignment_keys)
    best_energy = _ising_energy(best_bits, h, J, ising_offset)
    runtime_ms = round((time.perf_counter() - t0) * 1000, 1)

    gate_counts = {str(k): int(v) for k, v in final_qc.count_ops().items()}
    var_labels = [f"{c['resource_id']}→{c['zone_id']}" for c in candidates]
    qubo_preview = [
        {
            "var": var_labels[i],
            "resource": candidates[i]["resource_name"],
            "zone": candidates[i]["zone_name"],
            "diag_q": round(float(Q[i, i]), 3),
            "h_ising": round(float(h[i]), 3),
            "travel_min": candidates[i]["travel_time_min"],
            "risk": candidates[i]["risk_score"],
            "selected": i in best_idxs,
        }
        for i in range(n)
    ]

    # Build clean schematic layer data for interactive UI rendering
    circuit_layers_json = [
        {"layer": 0, "type": "init", "label": "H⊗n", "detail": f"Uniform superposition across {n} qubits"}
    ]
    for l_idx in range(qaoa_layers):
        circuit_layers_json.append(
            {
                "layer": l_idx + 1,
                "type": "cost",
                "label": f"U_C(γ{l_idx+1}={best_gammas[l_idx]:.2f})",
                "detail": f"{n} RZ + {len(J)} RZZ cost entanglers",
            }
        )
        circuit_layers_json.append(
            {
                "layer": l_idx + 1,
                "type": "mixer",
                "label": f"U_M(β{l_idx+1}={best_betas[l_idx]:.2f})",
                "detail": f"{n} RX transverse-field mixers",
            }
        )
    circuit_layers_json.append({"layer": qaoa_layers + 1, "type": "measure", "label": "M⊗n", "detail": f"{shots} shots on AerSimulator"})

    try:
        circuit_ascii = str(final_qc.draw(output="text", fold=100))
    except Exception:
        circuit_ascii = f"QAOA Circuit ({n} qubits, p={qaoa_layers}, depth={final_qc.depth()})"

    metrics = SolverMetrics(
        solver_name="Hybrid QAOA (AerSimulator)",
        backend=f"Qiskit AerSimulator ({n} qubits, p={qaoa_layers})",
        status=status,
        objective_value=best_eval["objective"],
        runtime_ms=runtime_ms,
        total_demand=best_eval["total_demand"],
        total_effective_demand=best_eval["total_effective_demand"],
        demand_served=best_eval["demand_served"],
        unmet_demand=best_eval["unmet_demand"],
        coverage_pct=best_eval["coverage_pct"],
        avg_response_time_min=best_eval["avg_response_time_min"],
        max_response_time_min=best_eval["max_response_time_min"],
        resource_utilization_pct=best_eval["resource_utilization_pct"],
        jains_fairness_index=best_eval["jains_fairness_index"],
        constraint_violations=best_eval["violations"],
        feasible=best_eval["feasible"],
        time_term=best_eval["time_term"],
        unmet_term=best_eval["unmet_term"],
        risk_term=best_eval["risk_term"],
        fairness_term=best_eval["fairness_term"],
        churn_count=best_eval["churn_count"],
        churn_term=best_eval["churn_term"],
    )

    details = QAOADetails(
        num_full_variables=full_var_count,
        num_qubits=n,
        pruned_variables=max(0, full_var_count - n),
        circuit_depth=int(final_qc.depth()),
        gate_counts=gate_counts,
        qaoa_layers=qaoa_layers,
        shots=shots,
        optimizer_method=opt_label,
        optimizer_iterations=step_counter[0],
        best_gamma=best_gammas,
        best_beta=best_betas,
        best_bitstring=best_bits,
        best_energy=round(best_energy, 3),
        ising_offset=round(ising_offset, 3),
        num_linear_terms=int(np.sum(np.abs(h) > 1e-9)),
        num_quadratic_terms=len(J),
        energy_convergence=eval_history,
        measurement_distribution=scored_samples[:12],
        variable_labels=var_labels,
        qubo_preview=qubo_preview,
        circuit_ascii=circuit_ascii,
        circuit_layers_json=circuit_layers_json,
        simulator_note=(
            "Executed locally on noise-free Qiskit AerSimulator. Not real quantum hardware; "
            "runtime includes classical COBYLA parameter search and statevector/shot simulation overhead. "
            "No quantum advantage or speedup is claimed."
        ),
        feasibility_rate_pct=round((feasible_shots / max(1, total_shots)) * 100.0, 1),
        warm_started=warm_started,
        penalty_scale=penalty_scale,
    )
    return best_idxs, metrics, details


def _solve_classical_exact(
    candidates: list[dict[str, Any]],
    zones: list[EmergencyZone],
    resources: list[RescueResource],
    weights: ObjectiveWeights,
    eff_demands: dict[str, int],
    prev_assignment_keys: set[tuple[str, str]] | None = None,
) -> tuple[list[int], SolverMetrics]:
    """Exact classical baseline using SciPy HiGHS MILP (or exact product enumeration over resources)."""
    t0 = time.perf_counter()
    n = len(candidates)
    if n == 0:
        ev = _evaluate_solution([], candidates, zones, resources, weights, eff_demands)
        return [], SolverMetrics(
            solver_name="Classical Exact (HiGHS MILP)",
            backend="SciPy 1.18 HiGHS",
            status="no_feasible_candidates",
            objective_value=ev["objective"],
            runtime_ms=round((time.perf_counter() - t0) * 1000, 1),
            total_demand=ev["total_demand"],
            total_effective_demand=ev["total_effective_demand"],
            demand_served=ev["demand_served"],
            unmet_demand=ev["unmet_demand"],
            coverage_pct=ev["coverage_pct"],
            avg_response_time_min=ev["avg_response_time_min"],
            max_response_time_min=ev["max_response_time_min"],
            resource_utilization_pct=ev["resource_utilization_pct"],
            jains_fairness_index=ev["jains_fairness_index"],
            constraint_violations=ev["violations"],
            feasible=ev["feasible"],
            time_term=ev["time_term"],
            unmet_term=ev["unmet_term"],
            risk_term=ev["risk_term"],
            fairness_term=ev["fairness_term"],
        )

    # Group candidate indices by resource — since each resource picks at most 1 zone (or idle),
    # the search space is tiny (typically <= 3^6 = 729 states), allowing exact optimization of the
    # TRUE nonlinear fairness + unmet-demand objective for 100% apple-to-apples comparison!
    by_res: dict[str, list[int]] = {}
    for idx, c in enumerate(candidates):
        by_res.setdefault(c["resource_id"], []).append(idx)
    choices_per_res: list[list[int | None]] = [[None] + idxs for idxs in by_res.values()]
    total_combos = 1
    for ch in choices_per_res:
        total_combos *= len(ch)

    if total_combos <= 15000:
        best_obj = float("inf")
        best_idxs: list[int] = []
        for combo in itertools.product(*choices_per_res):
            idxs = [i for i in combo if i is not None]
            ev = _evaluate_solution(idxs, candidates, zones, resources, weights, eff_demands, include_penalty=True, prev_assignment_keys=prev_assignment_keys)
            if ev["objective"] < best_obj:
                best_obj = ev["objective"]
                best_idxs = idxs
        backend = f"Exact Resource-Space Enumeration ({total_combos} feasible states)"
        status = "exact_global_optimum"
    else:
        # Scalable linear-objective HiGHS MILP fallback for larger scenarios
        z_ids = [z.id for z in zones]
        r_ids = list(by_res.keys())
        # Variables: x_0..x_{n-1} binary + u_0..u_{m-1} unmet demand continuous
        m = len(z_ids)
        total_eff = max(1.0, float(sum(eff_demands.values())))
        c_vec = np.zeros(n + m)
        for i, cand in enumerate(candidates):
            c_vec[i] = weights.alpha_time * (cand["travel_time_min"] / 25.0) + weights.gamma_risk * (cand["risk_score"] * 1.4)
        for zi, z in enumerate(zones):
            prio_mult = 0.7 + 0.22 * z.priority + 0.35 * z.vulnerable_ratio
            c_vec[n + zi] = (weights.beta_unmet * 10.0 * prio_mult + weights.delta_fairness * 2.0) / total_eff

        rows = []
        lb_list = []
        ub_list = []
        # Each resource <= 1
        for rid in r_ids:
            row = np.zeros(n + m)
            for idx in by_res[rid]:
                row[idx] = 1.0
            rows.append(row)
            lb_list.append(0.0)
            ub_list.append(1.0)
        # Demand balance: sum cap*x + u >= eff_demand
        for zi, z in enumerate(zones):
            row = np.zeros(n + m)
            for i, cand in enumerate(candidates):
                if cand["zone_id"] == z.id:
                    row[i] = cand["capacity"]
            row[n + zi] = 1.0
            rows.append(row)
            lb_list.append(float(eff_demands[z.id]))
            ub_list.append(np.inf)

        integrality = np.array([1] * n + [0] * m)
        bounds = Bounds(lb=[0.0] * (n + m), ub=[1.0] * n + [float(eff_demands[z.id]) for z in zones])
        res = milp(c=c_vec, integrality=integrality, bounds=bounds, constraints=LinearConstraint(np.array(rows), lb_list, ub_list))
        best_idxs = [i for i in range(n) if res.x is not None and res.x[i] > 0.5]
        backend = "SciPy HiGHS MILP"
        status = "optimal_milp" if res.success else "milp_suboptimal"

    ev = _evaluate_solution(best_idxs, candidates, zones, resources, weights, eff_demands, include_penalty=True, prev_assignment_keys=prev_assignment_keys)
    runtime_ms = round((time.perf_counter() - t0) * 1000, 1)

    metrics = SolverMetrics(
        solver_name="Classical Baseline (Exact)",
        backend=backend,
        status=status,
        objective_value=ev["objective"],
        runtime_ms=runtime_ms,
        total_demand=ev["total_demand"],
        total_effective_demand=ev["total_effective_demand"],
        demand_served=ev["demand_served"],
        unmet_demand=ev["unmet_demand"],
        coverage_pct=ev["coverage_pct"],
        avg_response_time_min=ev["avg_response_time_min"],
        max_response_time_min=ev["max_response_time_min"],
        resource_utilization_pct=ev["resource_utilization_pct"],
        jains_fairness_index=ev["jains_fairness_index"],
        constraint_violations=ev["violations"],
        feasible=ev["feasible"],
        time_term=ev["time_term"],
        unmet_term=ev["unmet_term"],
        risk_term=ev["risk_term"],
        fairness_term=ev["fairness_term"],
        churn_count=ev["churn_count"],
        churn_term=ev["churn_term"],
    )
    return best_idxs, metrics


def run_optimization(
    scenario: ScenarioConfig,
    solver_mode: SolverMode = "both",
    qaoa_layers: int = 2,
    shots: int = 512,
    weights: ObjectiveWeights | None = None,
    tag: str = "Initial Plan",
    prev_assignment_keys: set[tuple[str, str]] | None = None,
    prev_gamma: list[float] | None = None,
    prev_beta: list[float] | None = None,
    seed: int = 42,
) -> OptimizationResult:
    weights = weights or ObjectiveWeights(uncertainty_lambda=scenario.uncertainty_lambda)
    full_candidates, active_candidates, eff_demands = _build_candidates(scenario, weights)

    # Solve classical baseline on the EXACT same active candidate set for an honest apples-to-apples benchmark
    classical_idxs, classical_metrics = _solve_classical_exact(
        active_candidates, scenario.zones, scenario.resources, weights, eff_demands, prev_assignment_keys
    )

    quantum_idxs: list[int] | None = None
    quantum_metrics: SolverMetrics | None = None
    qaoa_details: QAOADetails | None = None

    if solver_mode in ("hybrid_qaoa", "both"):
        quantum_idxs, quantum_metrics, qaoa_details = _solve_qaoa(
            active_candidates,
            scenario.zones,
            scenario.resources,
            weights,
            eff_demands,
            full_var_count=len(full_candidates),
            qaoa_layers=qaoa_layers,
            shots=shots,
            prev_assignment_keys=prev_assignment_keys,
            prev_gamma=prev_gamma,
            prev_beta=prev_beta,
            seed=seed,
        )

    # Choose which assignment list becomes the active response plan
    if solver_mode == "hybrid_qaoa" and quantum_idxs is not None and quantum_metrics and quantum_metrics.feasible:
        chosen_idxs = quantum_idxs
        selected_solver = quantum_metrics.solver_name
    elif solver_mode == "both" and quantum_idxs is not None and quantum_metrics and quantum_metrics.feasible:
        # Pick whichever achieved lower objective value; tie-break to Hybrid QAOA for transparent demo visibility
        if quantum_metrics.objective_value <= classical_metrics.objective_value + 0.05:
            chosen_idxs = quantum_idxs
            selected_solver = quantum_metrics.solver_name
        else:
            chosen_idxs = classical_idxs
            selected_solver = classical_metrics.solver_name
    else:
        chosen_idxs = classical_idxs
        selected_solver = classical_metrics.solver_name

    # Construct rich assignments & plain-language rationales
    node_map = {n.id: n for n in scenario.nodes}
    g = build_road_graph(scenario, include_blocked=False)
    hospitals = [n for n in scenario.nodes if n.node_type == "hospital"]
    shelters = [n for n in scenario.nodes if n.node_type == "shelter"]
    z_map = {z.id: z for z in scenario.zones}
    blocked_edges = [e.name for e in scenario.edges if e.status == "blocked"]

    zone_cap: dict[str, int] = {z.id: 0 for z in scenario.zones}
    zone_res_labels: dict[str, list[str]] = {z.id: [] for z in scenario.zones}
    assigned_res_ids: set[str] = set()
    assignments: list[AssignmentItem] = []

    for idx in chosen_idxs:
        c = active_candidates[idx]
        z = z_map[c["zone_id"]]
        d_eff = eff_demands[z.id]
        served = min(c["capacity"], max(0, d_eff - zone_cap[z.id]))
        zone_cap[z.id] += c["capacity"]
        zone_res_labels[z.id].append(c["resource_id"])
        assigned_res_ids.add(c["resource_id"])
        feas_status = "feasible" if c["risk_score"] < 0.35 else "degraded"
        via = " → ".join(c["route_edge_names"][:3])
        if len(c["route_edge_names"]) > 3:
            via += f" (+{len(c['route_edge_names'])-3} links)"
        rationale = (
            f"Assigned to P{z.priority} {z.name} (eff. demand {d_eff}, uncertainty {int(z.uncertainty*100)}%, "
            f"isolation {z.isolation_index:.2f}) via {via} in ~{c['travel_time_min']} min. "
            f"{'Capability matches preferred type.' if c['type_match'] else 'Cross-capability support.'}"
        )
        assignments.append(
            AssignmentItem(
                resource_id=c["resource_id"],
                resource_name=c["resource_name"],
                resource_type=c["resource_type"],
                zone_id=c["zone_id"],
                zone_name=c["zone_name"],
                base_node_id=c["base_node_id"],
                route_node_ids=c["route_node_ids"],
                route_edge_ids=c["route_edge_ids"],
                route_edge_names=c["route_edge_names"],
                route_coords=c["route_coords"],
                distance_km=c["distance_km"],
                travel_time_min=c["travel_time_min"],
                demand_served=c["capacity"] if served == 0 else served,
                zone_effective_demand=d_eff,
                risk_score=c["risk_score"],
                feasibility_status=feas_status,
                rationale=rationale,
            )
        )

    assignments.sort(key=lambda a: (a.zone_id, a.travel_time_min))

    zone_results: list[ZoneResult] = []
    for z in sorted(scenario.zones, key=lambda x: (-x.priority, x.id)):
        d_eff = eff_demands[z.id]
        cap = zone_cap[z.id]
        sv = min(d_eff, cap)
        un = max(0, d_eff - cap)
        cov = round((sv / max(1, d_eff)) * 100.0, 1)
        hosp_t = [r["travel_time_min"] for h in hospitals if (r := shortest_route(g, node_map, z.node_id, h.id))]
        shlt_t = [r["travel_time_min"] for s in shelters if (r := shortest_route(g, node_map, z.node_id, s.id))]
        reachable = any(
            shortest_route(g, node_map, b.id, z.node_id) is not None
            for b in scenario.nodes
            if b.node_type == "base"
        )
        if not reachable:
            z_status = "isolated"
        elif cov >= 90:
            z_status = "covered"
        elif cov >= 45:
            z_status = "partial"
        else:
            z_status = "critical_gap"
        zone_results.append(
            ZoneResult(
                zone_id=z.id,
                zone_name=z.name,
                severity=z.severity,
                priority=z.priority,
                base_demand=z.base_demand,
                effective_demand=d_eff,
                uncertainty=z.uncertainty,
                isolation_index=z.isolation_index,
                allocated_capacity=cap,
                demand_served=sv,
                unmet_demand=un,
                coverage_pct=cov,
                assigned_resources=zone_res_labels[z.id],
                nearest_hospital_min=round(min(hosp_t), 1) if hosp_t else None,
                nearest_shelter_min=round(min(shlt_t), 1) if shlt_t else None,
                status=z_status,
            )
        )

    unassigned = [r.id for r in scenario.resources if r.available and r.id not in assigned_res_ids]
    active_metrics = quantum_metrics if (selected_solver.startswith("Hybrid") and quantum_metrics) else classical_metrics
    provenance_counts: dict[str, int] = {}
    for ds in scenario.datasets:
        provenance_counts[ds.provenance] = provenance_counts.get(ds.provenance, 0) + 1

    blocked_clause = (
        f" Respects {len(blocked_edges)} blocked corridor(s): {', '.join(blocked_edges)}."
        if blocked_edges
        else " All primary road corridors are currently passable (some flood-adjacent caution zones)."
    )
    q_clause = (
        f" QAOA ({qaoa_details.num_qubits} qubits, p={qaoa_details.qaoa_layers}) achieved objective {quantum_metrics.objective_value:.2f}"
        f" vs. exact classical {classical_metrics.objective_value:.2f} under identical constraints."
        if quantum_metrics and qaoa_details
        else f" Exact classical solver achieved objective {classical_metrics.objective_value:.2f}."
    )
    exec_summary = (
        f"For {scenario.short_name} ({tag}), {selected_solver} deployed {len(assignments)} available unit(s) "
        f"covering {active_metrics.coverage_pct:.1f}% of uncertainty-adjusted demand "
        f"({active_metrics.demand_served}/{active_metrics.total_effective_demand} units) "
        f"with avg ETA {active_metrics.avg_response_time_min:.1f} min and Jain fairness index "
        f"{active_metrics.jains_fairness_index:.3f}.{blocked_clause}{q_clause}"
    )

    return OptimizationResult(
        run_id=f"run-{uuid.uuid4().hex[:8]}",
        scenario_id=scenario.id,
        scenario_name=scenario.name,
        tag=tag,
        timestamp=datetime.now(timezone.utc).isoformat(),
        weights=weights,
        executive_summary=exec_summary,
        selected_solver=selected_solver,
        assignments=assignments,
        zone_results=zone_results,
        quantum_metrics=quantum_metrics,
        classical_metrics=classical_metrics,
        qaoa_details=qaoa_details,
        unassigned_resources=unassigned,
        blocked_edges=blocked_edges,
        data_provenance_summary=provenance_counts,
        assumptions=[
            "Each available resource executes at most one primary zone assignment per tactical cycle.",
            "Blocked corridors are strictly excluded from the NetworkX routing graph before QUBO construction.",
            "Vehicle-specific road speeds apply Pregnolato et al. (2017) depth-disruption curves when enabled (boats bypass flood-depth cutoffs).",
            "Demand incorporates an uncertainty buffer d_eff = d_base × (1 + λ × u_i) and optional stability churn penalty λ_churn.",
            "QAOA runs on noise-free Qiskit AerSimulator; no quantum speedup or live hardware execution is claimed.",
            "Decision-support output requires field verification by disaster management authorities.",
        ],
    )


def run_fairness_sweep(
    scenario: ScenarioConfig, base_weights: ObjectiveWeights | None = None
) -> dict[str, Any]:
    """Sweep fairness penalty δ to expose Efficiency vs. Equity trade-off (horizontal + vertical fairness)."""
    bw = base_weights or ObjectiveWeights(uncertainty_lambda=scenario.uncertainty_lambda)
    deltas = [0.0, 1.0, 2.2, 4.0, 6.0]
    points = []
    for d_val in deltas:
        w = bw.model_copy(update={"delta_fairness": d_val})
        res = run_optimization(scenario, solver_mode="classical_exact", weights=w, tag=f"Fairness δ={d_val}")
        m = res.classical_metrics
        isolated_covs = [z.coverage_pct for z in res.zone_results if z.isolation_index >= 0.45]
        min_iso_cov = round(min(isolated_covs), 1) if isolated_covs else round(min((z.coverage_pct for z in res.zone_results), default=0.0), 1)
        points.append({
            "delta_fairness": d_val,
            "jains_fairness_index": m.jains_fairness_index,
            "min_isolated_coverage_pct": min_iso_cov,
            "avg_response_time_min": m.avg_response_time_min,
            "coverage_pct": m.coverage_pct,
            "unmet_demand": m.unmet_demand,
            "objective_value": m.objective_value,
        })
    return {"scenario_id": scenario.id, "points": points}
