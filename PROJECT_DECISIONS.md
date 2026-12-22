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
- **Classical Baseline:** Exact Mixed-Integer Linear Programming via **SciPy 1.18 `scipy.optimize.milp` (HiGHS)** plus exact brute-force enumeration when $n \le 14$, ensuring 100% identical objective & constraints for fair comparison. **No claims of quantum advantage or speedup.**
- **Reporting:** Structured multi-page PDF generated server-side via **ReportLab 5.0.1** (never a screenshot).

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

Minimize: $J = \alpha T + \beta U + \gamma R + \delta F + P_{\text{feas}}$

Default normalized weights (user-adjustable in UI):
- $\alpha = 1.0$ (Travel time / response latency)
- $\beta = 4.5$ (Unmet uncertainty-adjusted critical demand)
- $\gamma = 1.6$ (Operational & accessibility risk along flood-adjacent routes)
- $\delta = 2.2$ (Fairness / coverage-disparity penalty favouring isolated high-priority zones)
- $P_{\text{feas}}$ (Hard-constraint penalty for resource double-assignment, blocked-route usage, incompatible resource type, or unavailable unit)

## 5. Known Limitations

- Prototype runs QAOA on `AerSimulator` (noise-free local simulator), not IBM Quantum hardware; runtime reflects simulator overhead, not quantum execution time.
- Regional road networks are simplified tactical graphs (~12–16 nodes, ~20–28 edges per scenario) rather than full OSM street graphs.
- SAR flood segmentation operates on controlled synthetic rasters in Demo Mode; real Sentinel-1 GeoTIFF ingestion requires Copernicus Data Space credentials and terrain-corrected preprocessing (`SNAP`/`rasterio`).
- Decision-support prototype only — requires human verification by NDMA/SDMA/DDMA authorities.

## 6. Competitive Research Findings & Planned Upgrades (Dec 2026)

See full evidence-backed analysis in `ASTRA_RESQ_COMPETITIVE_RESEARCH_AND_INNOVATION_REPORT.md` and prioritized plan in `ASTRA_RESQ_INNOVATION_ROADMAP.md`.

- **All 6 target repos verified:** `Q-Rescue-Next` (MIT), `Quantum-Enhanced-Flood-Management-System`, `FloodLens`, `brittivora/floodreroute` (lowercase; original `Flood-reroute` URL was 404), `SAR-Flood-Inundation-Mapping-and-Road-Vulnerability` (data archive only), and `SIFRAF` (*Nature Sci. Reports* 2024).
- **Verified differentiation:** None of the 6 combines SAR flood assessment + physical road-graph routing + multi-type fleet QUBO/QAOA + in-objective fairness + uncertainty buffers + graph-level Resilience Replay in one platform.
- **Top adopted ideas for next phase (NOT yet implemented in v1.0):**
  1. Multi-resource plan-stability / **churn penalty** ($\lambda_{\text{churn}}$, inspired by `Q-Rescue-Next`).
  2. **QAOA angle warm-starting** across Resilience Replay steps.
  3. **Pregnolato et al. (2017) vehicle-specific depth–disruption speed curve** (inspired by `SAR-Flood-Road`).
  4. **Fairness Pareto sweep**, **adaptive QUBO penalties**, and **automated Experiments A–F benchmarking script**.
  5. Optional **real Sentinel-1 GeoTIFF upload + slope/permanent-water mask hooks** (inspired by `FloodLens` & `SAR-Flood-Road`).
