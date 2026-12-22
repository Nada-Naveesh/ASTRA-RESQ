from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.data.india_overview import INDIA_OUTLINE_COORDS, INDIA_REGIONS_OVERVIEW
from app.models.schemas import DisruptionRequest, ObjectiveWeights, OptimizeRequest
from app.services.geospatial import compute_impact_assessment, run_sar_change_detection
from app.services.optimizer import run_fairness_sweep
from app.services.pdf_report import generate_pdf_report
from app.services.replay_store import ScenarioManager

app = FastAPI(
    title="ASTRA-RESQ API",
    description="Adaptive Satellite-based Tactical Response & Allocation — Hybrid Quantum Optimization Prototype",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = ScenarioManager()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "project": "ASTRA-RESQ", "mode": "hackathon_demo"}


@app.get("/api/india-overview")
def india_overview() -> dict:
    return {
        "regions": INDIA_REGIONS_OVERVIEW,
        "india_outline": INDIA_OUTLINE_COORDS,
        "loaded_scenarios": manager.list_scenarios(),
    }


@app.get("/api/scenarios")
def list_scenarios() -> list[dict]:
    return manager.list_scenarios()


@app.get("/api/scenarios/{scenario_id}")
def get_scenario_bundle(scenario_id: str) -> dict:
    try:
        sess = manager.get_session(scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {
        "scenario": sess.current.model_dump(),
        "impact": compute_impact_assessment(sess.current),
        "initial_run": sess.initial_run.model_dump() if sess.initial_run else None,
        "previous_run": sess.previous_run.model_dump() if sess.previous_run else None,
        "latest_run": sess.latest_run.model_dump() if sess.latest_run else None,
        "diff": sess.latest_diff.model_dump() if sess.latest_diff else None,
        "events": [e.model_dump() for e in sess.events],
    }


@app.post("/api/scenarios/{scenario_id}/reset")
def reset_scenario(scenario_id: str) -> dict:
    try:
        sess = manager.reset_session(scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {
        "scenario": sess.current.model_dump(),
        "impact": compute_impact_assessment(sess.current),
        "initial_run": None,
        "previous_run": None,
        "latest_run": None,
        "diff": None,
        "events": [e.model_dump() for e in sess.events],
    }


@app.get("/api/scenarios/{scenario_id}/sar")
def get_sar_analysis(scenario_id: str) -> dict:
    try:
        sess = manager.get_session(scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return run_sar_change_detection(sess.current)


@app.get("/api/scenarios/{scenario_id}/impact")
def get_impact(scenario_id: str) -> dict:
    try:
        sess = manager.get_session(scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return compute_impact_assessment(sess.current)


@app.post("/api/optimize")
def optimize(req: OptimizeRequest) -> dict:
    try:
        result = manager.run_plan(
            req.scenario_id,
            solver_mode=req.solver_mode,
            qaoa_layers=req.qaoa_layers,
            shots=req.shots,
            weights=req.weights,
            tag=req.tag,
        )
        sess = manager.get_session(req.scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {
        "result": result.model_dump(),
        "initial_run": sess.initial_run.model_dump() if sess.initial_run else None,
        "previous_run": sess.previous_run.model_dump() if sess.previous_run else None,
        "diff": sess.latest_diff.model_dump() if sess.latest_diff else None,
        "events": [e.model_dump() for e in sess.events],
        "impact": compute_impact_assessment(sess.current),
    }


@app.post("/api/replay/disrupt")
def replay_disrupt(req: DisruptionRequest) -> dict:
    try:
        return manager.apply_disruption(req)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/scenarios/{scenario_id}/stress-test")
def stress_test(scenario_id: str, weights: ObjectiveWeights | None = None) -> dict:
    try:
        return manager.run_stress_test(scenario_id, weights=weights)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/scenarios/{scenario_id}/fairness-sweep")
def fairness_sweep(scenario_id: str, weights: ObjectiveWeights | None = None) -> dict:
    try:
        sess = manager.get_session(scenario_id)
        return run_fairness_sweep(sess.current, base_weights=weights)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/scenarios/{scenario_id}/report.pdf")
def download_pdf_report(scenario_id: str) -> Response:
    try:
        sess = manager.get_session(scenario_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if sess.latest_run is None:
        manager.run_plan(scenario_id, solver_mode="both", tag="Initial Report Run")
    impact = compute_impact_assessment(sess.current)
    pdf_bytes = generate_pdf_report(
        scenario=sess.current,
        impact=impact,
        latest_run=sess.latest_run,  # type: ignore[arg-type]
        initial_run=sess.initial_run,
        diff=sess.latest_diff,
        events=sess.events,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="ASTRA-RESQ_{scenario_id}_report.pdf"'},
    )
