"""ASTRA-RESQ Reproducible Benchmark Suite — Experiments A through F.

Run:
    $env:PYTHONPATH="D:\\astra-resq\\backend"
    python D:\\astra-resq\\backend\\scripts\\run_benchmarks.py

Outputs:
    D:\\astra-resq\\benchmarks\\results.json
    D:\\astra-resq\\benchmarks\\BENCHMARK_REPORT.md

NOTE: All scenarios run on SIMULATED demo data and noise-free Qiskit AerSimulator.
No quantum advantage or live satellite accuracy is claimed.
"""

from __future__ import annotations

import copy
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.models.schemas import ObjectiveWeights
from app.services.geospatial import run_sar_change_detection
from app.services.optimizer import run_fairness_sweep, run_optimization
from app.services.replay_store import ScenarioManager

OUT_DIR = ROOT / "benchmarks"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def exp_a_initial_allocation(mgr: ScenarioManager) -> list[dict]:
    """Experiment A: Multi-seed QAOA (p=1,2) vs. Exact Classical under identical constraints."""
    rows = []
    for sid in ["vijayawada_ap", "chennai_tn", "assam_brahmaputra"]:
        sc = mgr.reset_session(sid).current
        for p in [1, 2]:
            q_objs, q_feas, q_rts, c_obj, c_rt = [], [], [], 0.0, 0.0
            qubits = 0
            depth = 0
            for seed in [11, 23, 42]:
                res = run_optimization(sc, solver_mode="both", qaoa_layers=p, shots=512, seed=seed, tag=f"ExpA p={p} s={seed}")
                qm = res.quantum_metrics
                cm = res.classical_metrics
                qd = res.qaoa_details
                assert qm and cm and qd
                q_objs.append(qm.objective_value)
                q_feas.append(1 if qm.feasible else 0)
                q_rts.append(qm.runtime_ms)
                c_obj = cm.objective_value
                c_rt = cm.runtime_ms
                qubits = qd.num_qubits
                depth = qd.circuit_depth
            mean_q = sum(q_objs) / len(q_objs)
            gap_pct = ((mean_q - c_obj) / max(1e-6, abs(c_obj))) * 100.0
            rows.append({
                "scenario": sid,
                "p_layers": p,
                "qubits": qubits,
                "circuit_depth": depth,
                "qaoa_obj_mean": round(mean_q, 3),
                "qaoa_obj_best": round(min(q_objs), 3),
                "classical_obj": round(c_obj, 3),
                "mean_gap_pct": round(gap_pct, 2),
                "feasible_seeds": f"{sum(q_feas)}/{len(q_feas)}",
                "qaoa_rt_ms_mean": round(sum(q_rts) / len(q_rts), 1),
                "classical_rt_ms": round(c_rt, 1),
            })
    return rows


def exp_b_road_disruption(mgr: ScenarioManager) -> list[dict]:
    """Experiment B: Primary corridor blockage across all 3 regions (with Pregnolato depth physics)."""
    rows = []
    for sid in ["vijayawada_ap", "chennai_tn", "assam_brahmaputra"]:
        mgr.reset_session(sid)
        base = mgr.run_plan(sid, solver_mode="both", qaoa_layers=2, shots=512, tag="ExpB Baseline")
        preset = mgr.get_session(sid).current.disruption_presets[0]
        from app.models.schemas import DisruptionRequest

        out = mgr.apply_disruption(
            DisruptionRequest(
                scenario_id=sid,
                event_type="preset",
                payload={"preset_id": preset.id},
                reoptimize=True,
                solver_mode="both",
                qaoa_layers=2,
                shots=512,
            )
        )
        diff = out["diff"]
        latest = out["latest_run"]
        rows.append({
            "scenario": sid,
            "disruption": preset.label,
            "changed_units": len(diff["changed_assignments"]),
            "added_units": len(diff["added_assignments"]),
            "removed_units": len(diff["removed_assignments"]),
            "delta_cov_pct": diff["metric_deltas"]["coverage_pct"],
            "delta_eta_min": diff["metric_deltas"]["avg_response_time_min"],
            "delta_fairness": diff["metric_deltas"]["jains_fairness_index"],
            "violations": latest["classical_metrics"]["constraint_violations"],
        })
    return rows


def exp_c_flood_escalation(mgr: ScenarioManager) -> list[dict]:
    """Experiment C: Stage 1 -> Stage 2 flood expansion + SAR detection metrics."""
    rows = []
    for sid in ["vijayawada_ap", "chennai_tn", "assam_brahmaputra"]:
        sc1 = copy.deepcopy(mgr.reset_session(sid).current)
        sar1 = run_sar_change_detection(sc1)
        r1 = run_optimization(sc1, solver_mode="classical_exact", tag="Stage 1")
        sc2 = copy.deepcopy(sc1)
        sc2.flood_stage = 2
        for z in sc2.zones:
            if z.priority >= 4:
                z.base_demand += 30
                z.uncertainty = min(0.85, round(z.uncertainty + 0.08, 2))
        sar2 = run_sar_change_detection(sc2)
        r2 = run_optimization(sc2, solver_mode="classical_exact", tag="Stage 2")
        rows.append({
            "scenario": sid,
            "stage1_area_km2": sar1["polygon_area_km2"],
            "stage2_area_km2": sar2["polygon_area_km2"],
            "stage1_iou": sar1["metrics_vs_reference_mask"]["iou"],
            "stage1_unmet": r1.classical_metrics.unmet_demand,
            "stage2_unmet": r2.classical_metrics.unmet_demand,
            "stage1_cov_pct": r1.classical_metrics.coverage_pct,
            "stage2_cov_pct": r2.classical_metrics.coverage_pct,
        })
    return rows


def exp_d_fairness_sweep(mgr: ScenarioManager) -> dict:
    """Experiment D: Fairness weight δ sweep on Assam isolated char islands."""
    sc = mgr.reset_session("assam_brahmaputra").current
    return run_fairness_sweep(sc)


def exp_e_uncertainty(mgr: ScenarioManager) -> list[dict]:
    """Experiment E: Uncertainty buffer λ=0 vs 0.35 vs 0.70 across Low/Nominal/High demand."""
    rows = []
    sc_base = mgr.reset_session("vijayawada_ap").current
    for lam in [0.0, 0.35, 0.70]:
        w = ObjectiveWeights(uncertainty_lambda=lam)
        for lbl, mult in [("Low(0.85x)", 0.85), ("Nominal(1.0x)", 1.0), ("High(1.25x)", 1.25)]:
            sc = copy.deepcopy(sc_base)
            for z in sc.zones:
                z.base_demand = max(10, int(round(z.base_demand * mult)))
            r = run_optimization(sc, solver_mode="classical_exact", weights=w, tag=lbl)
            m = r.classical_metrics
            rows.append({
                "lambda_unc": lam,
                "demand_regime": lbl,
                "effective_demand": m.total_effective_demand,
                "coverage_pct": m.coverage_pct,
                "unmet_demand": m.unmet_demand,
                "jains_fairness": m.jains_fairness_index,
            })
    return rows


def exp_f_warm_start_and_churn(mgr: ScenarioManager) -> list[dict]:
    """Experiment F: Cold-start vs. Warm-start QAOA & churn penalty λ_churn on Vijayawada replay."""
    rows = []
    for churn_val in [0.0, 1.0, 2.5]:
        sc0 = copy.deepcopy(mgr.reset_session("vijayawada_ap").current)
        w0 = ObjectiveWeights(churn_penalty=churn_val, use_warm_start=True)
        r0 = run_optimization(sc0, solver_mode="both", qaoa_layers=2, shots=512, weights=w0, seed=42, tag="T0")
        prev_keys = {(a.resource_id, a.zone_id) for a in r0.assignments}
        pg, pb = r0.qaoa_details.best_gamma, r0.qaoa_details.best_beta  # type: ignore[union-attr]

        sc1 = copy.deepcopy(sc0)
        for e in sc1.edges:
            if e.id == "E1":
                e.status = "blocked"

        for ws_mode in [False, True]:
            w1 = ObjectiveWeights(churn_penalty=churn_val, use_warm_start=ws_mode)
            r1 = run_optimization(
                sc1,
                solver_mode="both",
                qaoa_layers=2,
                shots=512,
                weights=w1,
                seed=42,
                prev_assignment_keys=prev_keys,
                prev_gamma=pg if ws_mode else None,
                prev_beta=pb if ws_mode else None,
                tag=f"T1 ws={ws_mode}",
            )
            qd = r1.qaoa_details
            qm = r1.quantum_metrics
            assert qd and qm
            rows.append({
                "churn_penalty": churn_val,
                "warm_start": ws_mode,
                "cobyla_iters": qd.optimizer_iterations,
                "qaoa_rt_ms": qm.runtime_ms,
                "qaoa_obj": qm.objective_value,
                "classical_obj": r1.classical_metrics.objective_value,
                "churn_count": qm.churn_count,
                "feasible": qm.feasible,
            })
    return rows


def main() -> None:
    mgr = ScenarioManager()
    ts = datetime.now(timezone.utc).isoformat()
    results = {
        "generated_at": ts,
        "disclaimer": "Controlled simulated demo scenarios + noise-free Qiskit AerSimulator. No quantum advantage claimed.",
        "exp_a_initial_allocation": exp_a_initial_allocation(mgr),
        "exp_b_road_disruption": exp_b_road_disruption(mgr),
        "exp_c_flood_escalation": exp_c_flood_escalation(mgr),
        "exp_d_fairness_sweep_assam": exp_d_fairness_sweep(mgr),
        "exp_e_uncertainty_envelope": exp_e_uncertainty(mgr),
        "exp_f_warm_start_and_churn": exp_f_warm_start_and_churn(mgr),
    }

    (OUT_DIR / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")

    md = [
        "# ASTRA-RESQ — Reproducible Benchmark Report (Experiments A–F)",
        "",
        f"**Generated:** {ts}  ",
        "**Environment:** Python + Qiskit 2.5.1 + `AerSimulator` (noise-free) + SciPy/Exact Classical Baseline  ",
        "**Disclaimer:** Controlled **simulated** regional datasets. No quantum advantage or live satellite accuracy is claimed.",
        "",
        "## Experiment A: Initial Allocation (QAOA vs. Exact Classical, 3 seeds each)",
        "| Scenario | p | Qubits | Depth | QAOA Mean J | QAOA Best J | Classical J | Mean Gap % | Feasible | QAOA ms | Class ms |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|",
    ]
    for r in results["exp_a_initial_allocation"]:
        md.append(
            f"| {r['scenario']} | {r['p_layers']} | {r['qubits']} | {r['circuit_depth']} | {r['qaoa_obj_mean']} | {r['qaoa_obj_best']} | {r['classical_obj']} | {r['mean_gap_pct']}% | {r['feasible_seeds']} | {r['qaoa_rt_ms_mean']} | {r['classical_rt_ms']} |"
        )

    md += [
        "",
        "## Experiment B: Primary Corridor Blockage (Resilience Replay + Pregnolato Physics)",
        "| Scenario | Disruption | Changed | Added | Removed | Δ Cov % | Δ ETA (m) | Δ Jain | Violations |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in results["exp_b_road_disruption"]:
        md.append(
            f"| {r['scenario']} | {r['disruption']} | {r['changed_units']} | {r['added_units']} | {r['removed_units']} | {r['delta_cov_pct']:+.1f} | {r['delta_eta_min']:+.1f} | {r['delta_fairness']:+.3f} | {r['violations']} |"
        )

    md += [
        "",
        "## Experiment C: Flood Escalation (Stage 1 → Stage 2)",
        "| Scenario | S1 Area km² | S2 Area km² | S1 SAR IoU | S1 Cov % | S2 Cov % | S1 Unmet | S2 Unmet |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in results["exp_c_flood_escalation"]:
        md.append(
            f"| {r['scenario']} | {r['stage1_area_km2']} | {r['stage2_area_km2']} | {r['stage1_iou']} | {r['stage1_cov_pct']} | {r['stage2_cov_pct']} | {r['stage1_unmet']} | {r['stage2_unmet']} |"
        )

    md += [
        "",
        "## Experiment D: Fairness vs. Efficiency Trade-Off (Assam Isolated Char Islands)",
        "| δ Fairness | Jain Index | Min Isolated Cov % | Avg ETA (m) | Total Cov % | Unmet |",
        "|---:|---:|---:|---:|---:|---:|",
    ]
    for pt in results["exp_d_fairness_sweep_assam"]["points"]:
        md.append(
            f"| {pt['delta_fairness']} | {pt['jains_fairness_index']} | {pt['min_isolated_coverage_pct']} | {pt['avg_response_time_min']} | {pt['coverage_pct']} | {pt['unmet_demand']} |"
        )

    md += [
        "",
        "## Experiment E: Uncertainty Buffer Sensitivity (Vijayawada)",
        "| λ_unc | Regime | Eff. Demand | Cov % | Unmet | Jain |",
        "|---:|---|---:|---:|---:|---:|",
    ]
    for r in results["exp_e_uncertainty_envelope"]:
        md.append(
            f"| {r['lambda_unc']} | {r['demand_regime']} | {r['effective_demand']} | {r['coverage_pct']} | {r['unmet_demand']} | {r['jains_fairness']} |"
        )

    md += [
        "",
        "## Experiment F: QAOA Warm-Start & Plan-Stability Churn Penalty (Vijayawada T0→T1)",
        "| λ_churn | Warm-Start | COBYLA Iters | QAOA ms | QAOA J | Classical J | Churn Count | Feasible |",
        "|---:|---|---:|---:|---:|---:|---:|---|",
    ]
    for r in results["exp_f_warm_start_and_churn"]:
        md.append(
            f"| {r['churn_penalty']} | {r['warm_start']} | {r['cobyla_iters']} | {r['qaoa_rt_ms']} | {r['qaoa_obj']} | {r['classical_obj']} | {r['churn_count']} | {r['feasible']} |"
        )

    (OUT_DIR / "BENCHMARK_REPORT.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("Benchmarks complete ->", OUT_DIR / "BENCHMARK_REPORT.md")


if __name__ == "__main__":
    main()
