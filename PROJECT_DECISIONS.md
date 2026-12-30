# ASTRA-RESQ — Project Decisions & Engineering Log

**Official Name:** ASTRA-RESQ (Adaptive Satellite-based Tactical Response & Allocation)  
**Full Title:** An Uncertainty-Aware Satellite-to-Decision Framework for Adaptive Disaster Response Using Hybrid Quantum Optimization  
**Tagline:** From Satellite Intelligence to Life-Saving Decisions.

## 1. Architecture Decisions

- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4, Leaflet (`leaflet`) with OpenStreetMap tiles styled with a CSS dark-tactical filter (zero API key / no CARTO watermark), Recharts (`isAnimationActive={false}` on QAOA plots for instant full-curve rendering), Lucide React icons.
- **Backend:** Python 3.14 + FastAPI + Pydantic v2 + Uvicorn. Runs locally with zero external API keys required in **Hackathon Demo Mode**.
- **Geospatial & Network Engine:** NetworkX 3.6 multi-edge road graph per region, pure-Python/NumPy geometry utilities (ray-casting point-in-polygon, segment-polygon flood intersection, Haversine distance & terrain-adjusted travel time). Avoids fragile C-extension build issues (`rasterio`/`geopandas`/`shapely` wheels absent on Python 3.14) while preserving genuine geometric calculation over GeoJSON layers and NumPy SAR backscatter rasters.
- **Flood Mapping (SAR):** Controlled pre-event and post-event synthetic Sentinel-1 C-band VV backscatter grids (in dB) with speckle noise, Otsu/adaptive log-ratio change detection, connected component summary, and honest IoU / precision / recall computed against a separate reference inundation mask. Clearly labelled as **SIMULATED DEMONSTRATION RASTER**.
- **Hybrid Quantum Optimization:** Direct **Qiskit 2.5.1 + Qiskit Aer 0.17.2 (`AerSimulator`)** implementation without `qiskit-optimization` (which lags Qiskit 2.x).
  - Real QUBO matrix $Q$ constructed from active graph distances, demands, priorities, uncertainties, accessibility risks, and fairness penalties.
  - Exact QUBO-to-Ising transformation: $x_k = (1 - z_k)/2 \implies H_C = \sum_k h_k Z_k + \sum_{k<l} J_{kl} Z_k Z_l + c$.
  - Parameterized QAOA circuit (layers $p \in \{1, 2, 3\}$) with Hadamard superposition, `RZZ`/`RZ` cost unitary, `RX` mixer unitary, real `AerSimulator` shot sampling, COBYLA / Nelder-Mead parameter optimization (warm-started via coarse angle grid), bitstring decoding, and strict constraint feasibility checking.
  - Explicit variable-reduction / active-window pruning: only feasible `(resource, zone)` edges are assigned qubits, keeping circuits tractable ($n \le 12$–$14$ qubits) for real statevector/shot simulation while preserving every realistic constraint! Larger pools solve the exact top-priority conflict subproblem via QAOA and report full problem vs. active quantum subproblem size honestly.
- **Classical Baseline:** Exact resource-space enumeration when `total_combos <= 15000` (`optimizer.py:692`, which is the path executed for all three current 6-resource demo scenarios), with **SciPy 1.18 `scipy.optimize.milp` (HiGHS)** linear-objective fallback above that threshold. Both baselines use the exact same candidate set and constraints for fair comparison. **No claims of quantum advantage or speedup.**
- **Reporting:** Structured multi-page PDF generated server-side via **ReportLab 5.0.1** (never a screenshot). *Note:* `matplotlib>=3.8.0` is listed in `backend/requirements.txt` for planned embedded PDF charts but is not currently imported anywhere in `backend/`.

## 2. Core Differentiators & Innovations

1. **Uncertainty-Aware Optimization:** Each zone carries an uncertainty score ($u_i \in [0, 1]$) reflecting observation freshness, cloud/SAR ambiguity, and unverified field reports. Effective priority demand incorporates a configurable risk buffer ($\hat{d}_i = d_i (1 + \lambda u_i)$) so planners see both nominal and uncertainty-adjusted allocations.
2. **Fairness-Aware Rescue Planning:** Explicit fairness term $F$ (max-min coverage gap penalty + isolation boost) prevents the solver from abandoning hard-to-reach settlements in favour of easy urban zones (especially critical in Assam Brahmaputra riverine islands). Includes **Jain's Fairness Index** across zones.
3. **Resilience Replay Engine:** Mutates the actual NetworkX road graph, flood polygons, zone demands, and resource availability in real time, records a timestamped disruption event timeline, re-runs impact assessment, rebuilds the QUBO & Ising Hamiltonian, re-executes QAOA + Classical MILP, computes a precise assignment diff (unchanged, reassigned, rerouted, newly uncovered/covered), and produces plain-English causal explanations for every shift.
4. **Configuration-Driven India Extensibility:** Regions are loaded dynamically from JSON/GeoJSON configuration files under `backend/app/data/scenarios/`. Adding a 4th Indian state requires zero UI code changes.
5. **Explainable Decision Rationale:** Every assignment outputs a structured reason citing route status, travel time, priority, uncertainty buffer, and constraint feasibility.
6. **Multi-Scenario Stress Test (Bonus):** One-click stress comparison evaluating how the active plan degrades under road failure, flood expansion, and demand surge scenarios.

## 3. Data Provenance & Scientific Honesty

- **REAL REFERENCE CONTEXT:** Geographic coordinates, river/city layouts, facility names, and approximate district context for Vijayawada (AP), Chennai (TN), and Assam (Brahmaputra/Guwahati-Kaziranga corridor), plus India outline coordinates.
- **SIMULATED DATA:** Pre/post SAR backscatter grids, synthetic flood polygons, demonstration road congestion/disruption edges, demand counts, and resource fleets — explicitly badged `SIMULATED` across UI, API, and PDF reports.
- **USER-REPORTED DATA:** Manual disruptions, road blockages, field reports, and edited resource/demand parameters — badged `USER-REPORTED`.
- **ESTIMATED DATA:** Derived affected population, travel times, uncertainty buffers, unmet demand, and Jain fairness index — badged `ESTIMATED`.
- Live Copernicus/ISRO/Overpass API integration is documented as a pluggable adapter architecture, **never fabricated** as live data.

## 4. Objective Function & Weights

Minimize: $J = \alpha T + \beta U + \gamma R + \delta F + \lambda_{\text{churn}} C + P_{\text{feas}}$

Default weights in `ObjectiveWeights` schema (`backend/app/models/schemas.py`):
- $\alpha = 1.0$ (Travel time / response latency)
- $\beta = 4.5$ (Unmet uncertainty-adjusted critical demand)
- $\gamma = 1.6$ (Operational & accessibility risk along flood-adjacent routes)
- $\delta = 2.2$ (Fairness / coverage-disparity penalty favouring isolated high-priority zones)
- $\lambda_{\text{unc}} = 0.35$ (Demand uncertainty buffer multiplier: $\hat{d}_i = d_i (1 + \lambda_{\text{unc}} u_i)$)
- $\lambda_{\text{churn}} = 0.0$ in backend schema default (`0.6` initial default in frontend `App.tsx`; user-adjustable)
- $P_{\text{feas}}$ (Adaptive exclusivity penalty auto-calibrated in `optimizer.py:293` as `max(6.5, min(28.0, 2.1 * max_abs_lin))` for resource double-assignment, plus hard graph exclusion for blocked routes, incompatible terrains, and unavailable units)

## 5. Known Limitations

- Prototype runs QAOA on `AerSimulator` (noise-free local simulator), not IBM Quantum hardware; runtime reflects simulator overhead, not quantum execution time.
- Regional road networks are simplified tactical graphs rather than full OSM street graphs. Exact verified counts from `backend/app/data/scenarios/*.json` *(replacing the earlier rough v1.0 note of "~12–16 nodes, ~20–28 edges")*:
  - **Vijayawada (`vijayawada_ap.json`):** 15 nodes, **22 edges**
  - **Chennai (`chennai_tn.json`):** 15 nodes, **20 edges**
  - **Assam (`assam_brahmaputra.json`):** 15 nodes, **18 edges**
- SAR flood segmentation operates on controlled synthetic rasters in Demo Mode; real Sentinel-1 GeoTIFF ingestion requires Copernicus Data Space credentials and terrain-corrected preprocessing (`SNAP`/`rasterio`).
- Road flood-depth values used by the Pregnolato-inspired speed curve are heuristic polygon-derived approximations (`elev_factor` multipliers in `geospatial.py:106-114`), not LiDAR or hydraulic HEC-RAS depth rasters.
- No automated `pytest`/`unittest` suite exists in the repository; verification currently relies on `backend/scripts/run_benchmarks.py` and manual/API checks.
- Decision-support prototype only — requires human verification by NDMA/SDMA/DDMA authorities.

## 6. Competitive Research Findings & Feature Status Reconciliation (Dec 2026)

See full evidence-backed analysis in `ASTRA_RESQ_COMPETITIVE_RESEARCH_AND_INNOVATION_REPORT.md` and prioritized plan in `ASTRA_RESQ_INNOVATION_ROADMAP.md`.

- **All 6 target repos verified:** `Q-Rescue-Next` (MIT), `Quantum-Enhanced-Flood-Management-System`, `FloodLens`, `brittivora/floodreroute` (lowercase; original `Flood-reroute` URL was 404), `SAR-Flood-Inundation-Mapping-and-Road-Vulnerability` (data archive only), and `SIFRAF` (*Nature Sci. Reports* 2024).
- **Verified differentiation:** None of the 6 combines SAR flood assessment + physical road-graph routing + multi-type fleet QUBO/QAOA + in-objective fairness + uncertainty buffers + graph-level Resilience Replay in one platform.

### Historical Note (v1.0 Snapshot — Superseded Below)
> *In the initial v1.0 research log (22 Dec 2026), items 1–4 below were recorded as "NOT yet implemented in v1.0". They were subsequently added in commit `99fe255` (v1.1). Current verified status is reconciled below.*

### Current Implementation & Verification Matrix (Post-v1.1 Code Audit, 30 Dec 2026)

| Feature | Status | Verified Code Location | Implementation vs. Demonstrated Effectiveness |
|---|---|---|---|
| **$\lambda_{\text{churn}}$ plan-stability objective** *(inspired by `Q-Rescue-Next`)* | **IMPLEMENTED, EXPERIMENTAL** | `schemas.py` (`churn_penalty`), `optimizer.py:117, 275-278`, `replay_store.py:120,134` | Linearized `\|x - x_prev\|` penalty is active in both QUBO and exact classical evaluator. **Effectiveness nuance:** Exp. F (`BENCHMARK_REPORT.md`) ran a single seed (`42`) on Vijayawada `T0→T1`; raising `λ_churn` from `0.0 → 1.0 → 2.5` produced churn counts of `4 → 1 → 4` (cold-start) and `6 → 5 → 4` (warm-start). Monotonic churn reduction across general multi-seed scenarios is **not yet proven**. |
| **QAOA angle warm-starting** | **IMPLEMENTED, EXPERIMENTAL** | `optimizer.py:438, 468-485, 639`, `replay_store.py:125-136` | Reuses prior replay step's `(best_gamma, best_beta)` as COBYLA `x0` when layer counts match and `use_warm_start=True`. **Effectiveness nuance:** In Exp. F, warm-starting consistently reduced COBYLA iterations (`12 → 8`) and simulator runtime (`120.0–133.4 ms → 88.2–96.1 ms`), but objective quality was mixed on a single seed (`14.509` vs `11.3485` at `λ_churn=0.0`; `16.9924` vs `21.5047` at `λ_churn=1.0`; tied `14.1261` at `λ_churn=2.5`). |
| **Pregnolato-inspired road disruption modelling** *(inspired by `SAR-Flood-Road`)* | **IMPLEMENTED, EXPERIMENTAL** | `geospatial.py:73-157` (`VEHICLE_DEPTH_CUTOFF_M`, `pregnolato_speed_kmh`, `_edge_flood_depth_m`) | Applies $v(d)=0.0009d^2-0.5529d+86.9448$ ($d$ in cm) with vehicle cutoffs (`medical_unit` ≤ 0.35 m, `supply_unit` ≤ 0.45 m, `rescue_team` ≤ 0.55 m, `boat` flood-navigable). **Effectiveness nuance:** Runs end-to-end with `0` constraint violations in Exp. B, but relies on heuristic polygon-derived `elev_factor` depths rather than surveyed/DEM/HEC-RAS water depths; field accuracy is unvalidated. |
| **Fairness objective ($\delta F$) & parameter sweep** | **IMPLEMENTED, EXPERIMENTAL** | `optimizer.py:100, 267-272, 982` (`run_fairness_sweep`), `main.py:144` (`/fairness-sweep`) | Isolation-weighted fairness term sits inside QUBO/evaluator, and `POST /api/scenarios/{id}/fairness-sweep` sweeps `δ ∈ {0.0, 1.0, 2.2, 4.0, 6.0}`. **Effectiveness nuance:** In Exp. D on Stage-1 Assam, all 5 sweep points returned **identical outputs** (`Jain 0.986`, `Min Isolated Cov 71.9%`, `Avg ETA 17.3m`, `Cov 90.5%`). Improved fairness under `δ > 0` has **not yet been demonstrated** on a scarce-resource scenario. |
| **Adaptive QUBO penalty auto-calibration** | **IMPLEMENTED AND VERIFIED** | `optimizer.py:293-315` (`penalty_one_per_res`) | Dynamically scales exclusivity penalty `max(6.5, min(28.0, 2.1 * max_abs_lin))`. Verified feasible in `3/3` seeds across all 6 rows of Exp. A and all rows of Exp. F (`benchmarks/BENCHMARK_REPORT.md`). *(Extreme-weight stress outside default sliders not formally unit-tested.)* |
| **Experiments A–F benchmark suite** | **IMPLEMENTED, EXPERIMENTAL** *(executed; single/3-seed preliminary)* | `backend/scripts/run_benchmarks.py`, `benchmarks/BENCHMARK_REPORT.md`, `benchmarks/results.json` | Script executes and outputs reproducible JSON + Markdown reports for Exp. A (3 seeds, `p=1,2`), Exp. B (blockage replay), Exp. C (Stage 1→2 escalation), Exp. D (fairness sweep), Exp. E (`λ_unc` Low/Nom/High), and Exp. F (warm-start & `λ_churn`). Preliminary scope only: `AerSimulator` noise-free, simulated scenarios, single-seed Exp. F, flat Exp. D. |
| **Low/Nominal/High uncertainty envelope** | **IMPLEMENTED AND VERIFIED** | `replay_store.py:555-577` (`uncertainty_envelope`), `main.py:136` (`/stress-test`) | Evaluates `0.85×`, `1.00×`, and `1.25×` demand multipliers inside the stress-test endpoint and UI panel. |
| **Real Sentinel-1 GeoTIFF upload + slope/JRC permanent-water masks** | **PLANNED / NOT IMPLEMENTED** | Referenced in roadmap (`ASTRA_RESQ_INNOVATION_ROADMAP.md` P2-3) | Not implemented in backend or frontend; no `rasterio`/`tifffile` dependency installed. |
| **Embedded Matplotlib charts in PDF report** | **PLANNED / NOT IMPLEMENTED** | `backend/requirements.txt` (`matplotlib>=3.8.0` unused) | Listed as a dependency only; `pdf_report.py` uses ReportLab tables/text only. |
| **Automated unit-test suite (`pytest`/`unittest`) & public cloud deployment** | **PLANNED / NOT IMPLEMENTED** | Absent from repository | Only `scripts/run_benchmarks.py` exists; no CI workflow or hosting config (`vercel.json`/`render.yaml`/`Dockerfile`). |
