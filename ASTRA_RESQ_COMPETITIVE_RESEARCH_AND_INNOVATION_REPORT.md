# ASTRA-RESQ — Competitive Research, Gap Analysis, Technical Innovation & Judge Differentiation Report

**Official Project Name:** ASTRA-RESQ (*Adaptive Satellite-based Tactical Response & Allocation*)  
**Full Title:** An Uncertainty-Aware Satellite-to-Decision Framework for Adaptive Disaster Response Using Hybrid Quantum Optimization  
**Tagline:** *From Satellite Intelligence to Life-Saving Decisions.*  
**Research Date:** December 22, 2026  
**Scope:** Verified repository inspection (6 target projects), peer-reviewed literature synthesis, self-audit of ASTRA-RESQ v1.0, evidence-backed gap analysis, innovation recommendations, experimental evaluation design, and hackathon judge preparation.

> **Scientific Integrity Note:** Every claim about an external project below is verified directly against its accessible GitHub repository tree, source files, README, or published paper metadata. Where a URL returned `404` or a repository contained only notebooks/data without executable pipeline scripts, that limitation is stated explicitly. No benchmark results, accuracy numbers, or quantum speedup claims are fabricated.

---

## 1. Executive Summary

Across the six target repositories and recent literature (2017–2026), **existing systems cleanly split into two disconnected silos**:

1. **Strong Satellite / GIS Exposure & Routing Tools (No Fleet Allocation or Optimization):**
   - **FloodLens** (MapKaton 2026) excels at Sentinel-1 SAR Otsu/change detection + JRC/HAND masking + OSM facility exposure validated against Copernicus EMS `EMSR753`, but stops before routing or allocation.
   - **SAR-Flood-Inundation-Mapping-and-Road-Vulnerability** (Kullu, India) delivers rigorous Sentinel-1 VV/VH slope + permanent-water masking (97.3% false-positive reduction) and applies the **Pregnolato et al. (2017)** vehicle depth–disruption speed curve, but is a static dataset repository with no interactive system or dispatch optimizer.
   - **FloodReroute** (`brittivora/floodreroute`, Mumbai, India) implements real OSMnx risk-weighted A* routing blending Sentinel-1 flood history, DEM elevation, and live rainfall — but handles only single origin→destination trips, not multi-resource emergency dispatch.
   - **SIFRAF** (*Nature Scientific Reports*, 2024) links Sentinel-1 SAR + buildings + WorldPop to a municipal **0–8 Exposure Index** for financial Loss & Damage Fund prioritization — not operational routing, vehicle constraints, or dynamic rescue response.

2. **Quantum Disaster-Optimization Prototypes (No Geospatial Graph or Satellite Intelligence):**
   - **Q-Rescue Next** (VTU Qiskit Fall Fest 2026, MIT License) is the closest conceptual peer: it combines explainable risk scoring, Qiskit QAOA (`MinimumEigenOptimizer` + `StatevectorSampler`), classical exact comparison, **Resilience Replay**, and Jain's Fairness Index. Crucially, inspection of `optimizers.py` proves it solves a **single-vector binary area-selection problem** (`sum(x_i) == K`) with a boolean `Road Accessible` column — **no satellite imagery, no geographic map, no road graph, no routing/ETAs, no multi-type vehicle/terrain compatibility, and no fairness term inside the QUBO objective**. However, it introduces one strong operational idea ASTRA-RESQ v1.0 currently lacks: a **minimum-change churn stability penalty** ($-\lambda_{\text{churn}} \sum |x_i - x_i^{\text{prev}}|$).
   - **Quantum-Enhanced Flood Management System** (Pakistan Quantum Hackathon 2026) groups standalone Jupyter notebooks (QSVC/custom ZZ kernel + iterative QAOA grid shelter placement prototypes) without a unified application, road graph, live routing, or dynamic replay.

**ASTRA-RESQ's Core Originality (Defensible, Not Overclaimed):**  
We do *not* claim to be the "first" quantum disaster project or to achieve quantum speedup. Our verifiable contribution is the **integrated, closed-loop coupling** inside a single runnable India-wide platform:

> *SAR change-detection flood layer → uncertainty-buffered zone demand → multi-node NetworkX road/bridge graph → terrain- & type-compatible multi-resource QUBO (`αT + βU + γR + δF + P_feas`) → real Qiskit 2.5.1/AerSimulator QAOA benchmarked apples-to-apples against exact classical optimization → interactive graph-level Resilience Replay with plain-English causal explanations.*

**Biggest Immediate Risk Identified by This Audit:**  
Judges who compare ASTRA-RESQ against **Q-Rescue Next**, **FloodLens**, and **SAR-Flood-Road** will ask:
1. *"Why didn't you include plan stability (churn penalty) during Resilience Replay?"* (Q-Rescue Next has it!)
2. *"Why are your road travel speeds flat multipliers instead of a physics-based depth–disruption curve like Pregnolato (2017)?"* (SAR-Flood-Road has it!)
3. *"Where is the proof that fairness weight `δ`, uncertainty buffer `λ`, or warm-starting QAOA measurably changes decisions?"* (Needs automated Experiments A–F!)
4. *"Can you ingest a real Sentinel-1 GeoTIFF or validate against slope/permanent-water masks?"* (FloodLens & SAR-Flood-Road do!)

Addressing these exact gaps — **without** rebuilding our working stack — transforms ASTRA-RESQ from a strong integrated prototype into a research-defensible national-level submission.

---

## 2. Existing Project Investigation Summary

| # | Project | Repository Status | Last Push | License | Primary Stack |
|---|---|---|---|---|---|
| 1 | **Q-Rescue Next** | Accessible (`vtu-qiskit-fall-fest-2026/vtu-hc-bitnexus`, subdir `Q-Rescue-Next`, 26 files incl. `__pycache__`) | 2026-10-23 | MIT | Streamlit, Qiskit (`qiskit-algorithms`, `qiskit-optimization`, `StatevectorSampler`), Plotly, Pandas |
| 2 | **Quantum-Enhanced Flood Mgmt** | Accessible (`sarach-ai/Quantum-Enhanced-Flood-Management-System`, 6 files) | 2026-02-22 | None stated | Jupyter Notebooks, Qiskit, AerSimulator, PyTorch (imports in scratchpad), Matplotlib |
| 3 | **FloodLens** | Accessible (`chris-netizen/floodlens`, 10 files) | 2026-09-22 | None stated | Streamlit, Earth Engine, `rasterio`, `scikit-image`, `geopandas`, `osmnx`, Folium, Overpass/Postpass |
| 4 | **FloodReroute** | **Note:** Exact URL `brittivora/Flood-reroute` returned **`404 Not Found`**; verified actual lowercase repo **`brittivora/floodreroute`** (34 files) | 2026-10-05 | None stated | FastAPI, OSMnx, NetworkX/A*, GEE Sentinel-1, SRTM/DEM, Open-Meteo, Leaflet |
| 5 | **SAR Flood & Road Vulnerability** | Accessible (`manasavinashe/SAR-Flood-Inundation-Mapping-and-Road-Vulnerability`, 20 files — data & figures only) | 2026-08-18 | None stated | GeoTIFF, Shapefile, GeoJSON, CSV (GEE preprocessing documented in README; code not in repo) |
| 6 | **SIFRAF** | Accessible (`jeremyEudaric/SIFRAF`, 15 files) + *Nature Sci. Reports* paper | 2024-08-28 | None stated | Jupyter Notebooks, QGIS workflow, Sentinel-1/2, WorldPop GeoTIFF, Microsoft Building Footprints |

---

## 3. Repository-by-Repository Technical Analysis

### 3.1 Q-Rescue Next (`vtu-qiskit-fall-fest-2026/vtu-hc-bitnexus/tree/main/Q-Rescue-Next`)
*Source files inspected:* `README.md`, `requirements.txt`, `quantum_optimizer.py`, `classical_optimizer.py`, `optimizers.py`, `disruptions.py`, `risk_model.py`, `analytics.py`, `resilience_replay.py` (function signatures).

- **Verified Implemented Capabilities:**
  - **Risk scoring (`risk_model.py`):** Transparent weighted sum (30% severity, 30% medical urgency, 15% vulnerability, 15% population, 10% access difficulty) normalized to 0–100 with per-factor contribution columns.
  - **Classical exact baseline (`optimizers.py` → `solve_classical_allocation`):** Enumerates `itertools.combinations(accessible_indices, k_eff)` maximizing risk sum minus churn penalty.
  - **Quantum QAOA (`optimizers.py` → `solve_quantum_qaoa_allocation`):** Builds a Qiskit `QuadraticProgram` with binary variable `y_j` per accessible area, linear objective `risk_j - churn_penalty * (1 - 2 * prev_j)`, single equality constraint `sum(y_j) == k_eff`, solved via `MinimumEigenOptimizer(QAOA(sampler=StatevectorSampler(seed), optimizer=COBYLA(maxiter=40), reps=1))`.
  - **Adaptive Plan Stability / Churn Penalty:** Linearizes $|x_i - x_i^{\text{prev}}| = (1 - 2x_i^{\text{prev}})x_i + x_i^{\text{prev}}$ directly inside the QUBO objective — **a genuine operational strength**.
  - **Resilience Replay (`resilience_replay.py`, `disruptions.py`):** Discrete steps $T_0 \to T_1 \to T_2 \to T_3$ (road block boolean, medical surge, warehouse supply loss) with preset 3-area and 5-community scenarios (`Riverdale`, `Hillview`, etc.), feasibility audit, and executive briefing generator.
  - **Analytics (`analytics.py`):** Computes **Jain's Fairness Index** post-hoc, unserved population, and accessible vs. cut-off risk shortfall.
- **Verified Gaps & Limitations:**
  - **No satellite or geospatial layer:** Zero SAR imagery, zero GeoJSON/OSM maps, zero coordinates, zero physical road network.
  - **Binary package-selection only:** Decides *which* area gets 1 generic package (`x_i`), NOT *which specific resource unit* (boat vs. rescue team vs. medical vs. supply) goes to *which zone* over *which physical route* (`x_{r,z}`).
  - **Boolean road blockage:** `Road Accessible` is `True/False` per area; there are no alternative detours, bridge links, or travel times/ETAs.
  - **No fairness inside QUBO:** Fairness is measured *after* solving (`analytics.py`), not optimized *during* solving.
  - **No quadratic coupling in objective:** Aside from the single cardinality constraint penalty injected by `MinimumEigenOptimizer`, the user objective is strictly linear (trivial for classical sorting/greedy — no multi-resource capacity overlap or diminishing returns).
  - **No uncertainty representation:** Deterministic scalar scores only.
  - **Not India-specific:** Uses abstract synthetic names (`Area A/B/C`, `Riverdale`, `Eastbank`).
  - **Hygiene:** Commits `__pycache__/*.pyc` and `streamlit_server.log`; uses `qiskit-optimization` / `qiskit-algorithms` wrapper (which obfuscates the underlying Ising circuit/bitstring histogram).

### 3.2 Quantum-Enhanced Flood Management System (`sarach-ai/Quantum-Enhanced-Flood-Management-System`)
*Source files inspected:* `README.md`, `Flood_Top4Features_CustomZZ.ipynb` (cell index), `project_scratchpad.ipynb` (cell index), `Flood shelter placment.ipynb` (cell index).

- **Verified Implemented Capabilities:**
  - `Flood_Top4Features_CustomZZ.ipynb` (22 cells): Loads `flood_preprocessed.csv`, runs feature correlation (note mismatch: filename says Top4, markdown says Top 9 features), sets up a custom ZZ quantum kernel workflow for flood-risk classification.
  - `Flood shelter placment.ipynb` (25 cells): Multiple iterative prototype classes (`QAOAFlo...`, `FloodShelterQAOA`, `FloodShelterQAOACorrect`, `SimpleQAOAFloodShelter`, `WorkingQAOAFloodShelter`, `RealisticGreedyFloodShelter`, `PakistanQAOAFloodShel...`) exploring QAOA on small synthetic 4×4 grids for shelter placement plus visualization (`punjab_qaoa_shelter_optimization.png`).
  - Basic `AerSimulator` smoke test (`shots=1000`).
- **Verified Gaps & Limitations:**
  - **Not an integrated software system:** No backend API, no frontend app, no unified pipeline connecting the three notebooks.
  - **Missing claimed Hybrid CNN artifact:** The description references flood mapping using Hybrid CNNs, but no trained CNN script, weights, dataset, or validation log exists in the 6-file repository (only `import torch` inside `project_scratchpad.ipynb`).
  - **No road graph, routing, population dataset, uncertainty, fairness, explainability, or dynamic replay.**
  - **Data files absent:** `flood_preprocessed.csv` is referenced in code but not tracked in the repo, reducing reproducibility.

### 3.3 FloodLens (`chris-netizen/floodlens`)
*Source files inspected:* `README.md`, `DATA_STORY.md`, `requirements.txt`, function/structure audit of `maiduguri_flood_exposure.py` (327 lines) and `sar_flood_app.py` (802 lines).

- **Verified Implemented Capabilities:**
  - **Real Sentinel-1 VV SAR processing:** Reads real GeoTIFF uploads, converts to dB, aligns CRS/transforms, applies despeckling, computes Otsu thresholding (`skimage.filters.threshold_otsu`) with optional pre-flood change detection.
  - **False-positive masking:** Integrates **JRC Global Surface Water** and **HAND (Height Above Nearest Drainage)** masks (`hand_arr <= hand_max`) plus water ceiling cap to curb damp-soil false positives.
  - **Live OSM infrastructure extraction:** Uses Overpass / SQL Postpass API fallback (avoiding cloud IP rate limits — clever engineering!) to extract schools, clinics, buildings, and drivable roads.
  - **Authoritative validation:** Compares independent Sentinel-1 flood extent directly against Copernicus EMS **EMSR753** delineation for the September 2024 Maiduguri (Alau Dam) flood.
  - **Usability:** Dual delivery — no-code upload Streamlit tool (`sar_flood_app.py`) + validated case study dashboard (`streamlit_dashboard.py`) + included `sample_maiduguri_vv.tif`.
- **Verified Gaps & Limitations:**
  - **Stops at exposure mapping:** Identifies *what got hit* (schools/clinics/roads) and flags dual-use school-shelters, but performs **no routing, no demand estimation, no resource allocation, no optimization, no fairness/uncertainty modeling, and no dynamic disruption replay**.
  - **External auth friction:** Full Maiduguri pipeline requires Google Earth Engine authentication and a GCP project.

### 3.4 FloodReroute (`brittivora/floodreroute` — URL Correction Noted)
*Source files inspected:* `README.md`, repository tree (34 files), module list. *(Note: the requested path `brittivora/Flood-reroute` returned HTTP 404; inspecting the user's GitHub profile revealed the active lowercase repo `brittivora/floodreroute`.)*

- **Verified Implemented Capabilities:**
  - **Full real Mumbai OSM road network:** 101,907 nodes locally (`mumbai_graph_cache.graphml`), plus a bounded 4.5 km, ~6,600-node `render_graph.graphml` (Juhu–Bandra–BKC–Kurla) for free Render deployment.
  - **Multi-source risk scoring (`risk.py`):** Blends cached **Sentinel-1 SAR flood history** (60%, 3,880 nodes from 5 flood events via GEE) + **SRTM/Cartosat 30m DEM elevation** (40%) scaled by live **Open-Meteo rainfall** (plus drainage & waterlogging JSON layers).
  - **Risk-weighted A* routing (`router.py`):** Interactive FastAPI + Leaflet UI comparing *safest*, *fastest*, and *high-risk* routes with geocoding.
- **Verified Gaps & Limitations:**
  - **Single-trip point-to-point routing only:** Cannot coordinate multiple rescue teams, boats, medical units, or supply convoys across competing affected zones.
  - **No active SAR pass ingestion in runtime:** Uses *historical* flood frequency JSON (precomputed offline via GEE), not real-time event inundation polygons.
  - **No emergency demand, population exposure, fairness, uncertainty quantification, quantum optimization, or multi-step resilience replay diff.**

### 3.5 SAR Flood Inundation Mapping & Road Vulnerability (`manasavinashe/SAR-Flood-Inundation-Mapping-and-Road-Vulnerability`)
*Source files inspected:* Full `README.md` and 20-file repository tree.

- **Verified Implemented Capabilities:**
  - **Real Indian case study (July 2023 Kullu–Manali, Himachal Pradesh, Beas sub-basin, 10,575 km² frame, 10 m, EPSG:32643).**
  - **Auditable SAR preprocessing:** 7 descending Sentinel-1 GRD IW VV/VH scenes logged with exact product IDs and a 3-stage checkpoint CSV (`RAW → TERRAIN_CORRECTED → TC_LEE_FILTERED`).
  - **Dramatic false-positive suppression:** Ratio criterion $R = \sigma^0_{\text{post}} / \sigma^0_{\text{pre}} > 1.25$ yielded **2,072 km²**; applying **slope < 5° (HydroSHEDS)** + **JRC GSW seasonality ≥ 5** dropped it to **56.4 km²** (**97.3% false-positive reduction!**).
  - **Hydraulic cross-validation:** Compared against HEC-RAS 2D (23.07 km² at 2.4 m) and HAND model.
  - **Physics-based road vulnerability:** Samples flood depth every 50 m along **1,534 OSM road segments (1,325.8 km)** using the **Pregnolato et al. (2017)** depth–disruption function:
    $$v(d) = 0.0009 d^2 - 0.5529 d + 86.9448 \quad [\text{km/h}, \; d\text{ in cm}]$$
    with vehicle-specific passability cutoffs (car: `0.25 m`, ambulance: `0.35 m`, fire truck: `0.45 m`), identifying **304 segments (19.8%) impassable to ambulances** under HAND (322 under HEC-RAS).
- **Verified Gaps & Limitations:**
  - **No executable code committed:** Repository stores processed GeoTIFFs, shapefiles (34,112 flood polygons), CSVs, and figures — zero Python/GEE scripts, no web interface, no routing engine, no resource optimizer, no quantum module, no dynamic replanning.
  - **Note on Himalayan vs. plain-basin transferability:** `slope < 5°` is essential in mountains (radar shadow), whereas in flat riverine basins (Assam/Vijayawada) JRC permanent-water + HAND masking dominate.

### 3.6 SIFRAF (`jeremyEudaric/SIFRAF` + *Nature Scientific Reports* 2024)
*Source files inspected:* `README.md`, `Flood hazard/README.md`, `Exposure/README.md`, `Data visualization/Resource allocation.ipynb` (20 cells), and *Scientific Reports* paper (`10.1038/s41598-024-69977-1`).

- **Verified Implemented Capabilities:**
  - Peer-reviewed study (Eudaric et al., Aug 2024, *Sci. Rep.* **14**, 19290) demonstrating rapid post-flood **Loss & Damage Fund** allocation on the September 2023 **Thessaly, Greece** floods.
  - Compares 4 Sentinel-1 SAR thresholding methods (Otsu, Standard Deviation, Triangle, Threshold Minimum) against Sentinel-2 NDWI ground truth using IoU and Recall.
  - Integrates Microsoft Building Footprints & WorldPop constrained population raster (`grc_ppp_2020_UNadj_constrained.tif`) in QGIS to compute a discrete **0–8 municipal Exposure Index (EI)** (e.g., Palamas = 5/8).
- **Verified Gaps & Limitations:**
  - **Policy fund ranking, NOT tactical rescue dispatch:** `Resource allocation.ipynb` maps exposure percentages into discrete interval bins and renders a heatmap — there is **no combinatorial optimization solver, no resource fleet, no capacity constraints, no road graph/routing, no quantum solver, no dynamic replanning, and no uncertainty interval propagation**.
  - **Reproducibility friction:** Hardcoded HPC file paths (`/hkfs/home/haicore/hgf_dlr/hgf_uyx7543/...`) and manual QGIS georeferencing/polygonize steps prevent plug-and-play deployment.

---

## 4. Peer-Reviewed Research Literature Review

| Area | Key Reference | Verified Technical Takeaway for ASTRA-RESQ |
|---|---|---|
| **Satellite-to-Fund Allocation** | Eudaric et al. (2024), *Nature Scientific Reports* 14:19290 (`10.1038/s41598-024-69977-1`) | Proves multi-threshold Sentinel-1 validation vs. Sentinel-2 NDWI works rapidly post-flood; leaves operational routing & combinatorial dispatch completely open. |
| **Flood Depth–Speed Physics** | Pregnolato et al. (2017), *Trans. Research Part D*, 55:67–81 | Empirical quadratic curve $v(d)$ linking water depth (cm) to safe vehicle speed and vehicle-class cutoff (car vs. ambulance vs. boat). Directly upgrades our road-speed model. |
| **Gate-Based QAOA for VRP** | Azfar et al. (2025, rev. Jan 2026), arXiv (link-based QAOA VRP on IBM Quantum) | Encodes flow conservation & subtour elimination into QAOA cost Hamiltonians on gate hardware; highlights qubit overhead of full link-based VRP vs. compact assignment formulations. |
| **Constraint-Aware QAOA** | Lei et al. (2026), Univ. of Maryland (*XY-X hybrid mixer for VRP*) | Standard penalty-only QAOA loses feasibility rapidly as constraints grow; lightweight feasible initialization + **XY-X mixers** raise feasibility up to **99.7%** on routing benchmarks — strong Priority-2/3 upgrade! |
| **Heterogeneous Fleet QAOA** | *Applying QAOA to the Heterogeneous VRP* (Oct 2024, PMC/NIH) | Maps mixed-capacity vehicle fleets (like boats + trucks + medical units) to Ising Hamiltonians, simulated up to ~21 qubits — validates ASTRA-RESQ's multi-type fleet focus & qubit ceiling. |
| **Divide-and-Conquer CVRP QAOA** | MDPI (March 2026), *Quantum Heuristic Approach to VRP* | Clusters large regions into sector-wise QAOA subproblems — validates ASTRA-RESQ's India-regional decomposition instead of one intractable all-India circuit. |
| **Quantum-Inspired Shelter Alloc.** | *Frontiers in Public Health* (Jan 2023), Improved QGA for shelter allocation | Uses quantum-inspired evolutionary metaheuristics (not gate circuits) for evacuation capacity/dispersion; confirms classical/inspired heuristics handle larger grids today. |
| **3D / Coupled Flood-Road Routing** | Improved 3D Dijkstra (tailings/urban floods, 2023–2025) & *MDPI* (April 2025, coupled UAV flood-road model) | Shows slope, road width, depth, and dynamic water propagation cut evacuation time ~7.6%–18% versus flat 2D static Dijkstra. |
| **Fairness + Robust Relief Optimization** | Erbeyoglu & Bilge (2020, *EJOR*); Chen (2024, *ITOR*); Mohammadi et al. (2020, *C&IE*); Li & Chung (2019, *IISE Trans.*) | Establishes **horizontal** (equal coverage ratio across similarly affected areas) vs. **vertical** (priority/vulnerability-weighted) fairness and **robust / distributionally robust** uncertainty sets protecting against worst-case demand & road failure. |

---

## 5. Technical Comparison Matrix (16 Dimensions)

Legend: **● Implemented** · **◐ Partial / Prototype** · **○ Planned / Described Only** · **— Absent**

| Technical Dimension | Q-Rescue Next | Quantum-Flood | FloodLens | FloodReroute (`floodreroute`) | SAR-Flood-Road | SIFRAF | **ASTRA-RESQ v1.0 (Current Audit)** |
|---|---|---|---|---|---|---|---|
| **Satellite data** | — | ○ (mentioned) | ● S1 GeoTIFF (real) | ● S1 history cache (GEE) | ● 7 S1 GRD scenes (real) | ● S1 + S2 NDWI | ◐ Synthetic S1 VV demo raster *(real adapter planned)* |
| **Flood detection** | — | ○ (no CNN weights) | ● Otsu + change det. + HAND/JRC | ◐ Historical flood freq. | ● Ratio >1.25 + slope/GSW | ● 4 thresholds + NDWI val. | ● Otsu log-ratio change det. on demo grid |
| **Geospatial analysis** | — | ◐ Synthetic 4×4 grid | ● OSM schools/clinics/roads | ● OSMnx 100k/6.6k nodes + DEM | ● 1,534 OSM roads + shapefile | ● QGIS bldgs + WorldPop | ● GeoJSON polys, facilities, NetworkX graph (15 nodes/region) |
| **Impact assessment** | ◐ Tabular pop./risk | — | ● Facility & road hits | ◐ Edge risk score | ● Road depth & passability | ● Municipal EI (0–8) | ● Exposure, adj. demand, hosp/shelter ETA, road overlap |
| **Road accessibility** | ◐ Boolean flag only | — | ◐ Hit-road list only | ● Risk-weighted A* | ● Pregnolato depth curve | — | ● Weighted NetworkX graph, blocked/detour routing |
| **Emergency demand** | ◐ Scalar 0–100 risk | — | — | — | — | ◐ Binned exposure | ● Zone demand + priority + uncertainty buffer |
| **Resource allocation** | ◐ Generic package select | ◐ Shelter grid select | — | — | — | ◐ Fund rank heatmap | ● Multi-type fleet (boats/rescue/med/supply) × zone |
| **Quantum computing** | ● Qiskit QAOA (p=1, linear obj.) | ◐ QSVC + QAOA notebooks | — | — | — | — | ● Direct Qiskit 2.5.1 QUBO→Ising→QAOA (p=1–3, `AerSimulator`) |
| **Classical optimization** | ● Exact `combinations` | ◐ Greedy class | — | ● A* (routing only) | — | — | ● Exact resource-space / SciPy HiGHS MILP (same inputs) |
| **Dynamic replanning** | ● Sequential replay + churn | — | — | ◐ Rainfall slider only | — | — | ● Interactive graph-level Resilience Replay + diff + timeline |
| **Uncertainty** | — | — | ◐ Water ceiling tuning | ◐ Rainfall level | ◐ HEC-RAS cross-check | ◐ Threshold comparison | ● Zone uncertainty $u_i$ + buffered demand + stress test |
| **Fairness** | ◐ Post-hoc Jain only | — | — | — | — | ◐ Binned severity | ● In-objective isolation/fairness penalty + Jain metric |
| **Explainability** | ● Factor contribs + brief | — | ◐ Data story narrative | ◐ Route risk breakdown | ◐ Processing checkpoint CSV | ◐ Index components | ● Per-assignment route/priority rationale + causal replay diff |
| **Scalability** | ◐ Small N (3–5 areas) | ◐ 4×4 grid | ● Any GeoTIFF upload | ● Regional graphml cache | ◐ Single basin (Kullu) | ◐ Regional (Thessaly) | ● Config-driven India regions + pruned 12-qubit subproblems |
| **Evaluation** | ● `test_all.py` + classical cmp | ◐ Ad-hoc plots | ● vs. EMSR753 official | ◐ Code review PDF | ● vs. HEC-RAS 2D & HAND | ● IoU/Recall vs. S2 NDWI | ● QAOA vs. exact classical + SAR IoU/P/R/F1 + PDF report |
| **Deployment** | ● Streamlit app | — (notebooks) | ● Streamlit + devcontainer | ● FastAPI + Render + Leaflet | — (data archive) | — (HPC paths + QGIS) | ● React/TS + FastAPI + Leaflet + ReportLab PDF |

---

## 6. Evidence-Backed Technical Gaps

1. **A. Satellite-to-Decision Integration Gap:** *FloodLens*, *SAR-Flood-Road*, and *SIFRAF* deliver strong remote-sensing/exposure products, yet stop before dispatching vehicles or optimizing finite capacities. *Q-Rescue Next* optimizes dispatch, yet lacks satellites, GIS, and real routing. **No inspected repository connects SAR flood mapping → road-network routing → multi-type resource allocation → interactive replanning.**
2. **B. Physical Road Vulnerability vs. Binary Blockage Gap:** *Q-Rescue Next* treats accessibility as a boolean (`True/False`). *FloodReroute* and *SAR-Flood-Road* model continuous road risk/depth speeds (e.g., Pregnolato 2017) but never pass those speeds into a fleet allocator. Conversely, ASTRA-RESQ v1.0 currently uses static status multipliers (`0.62×`, `0.50×`) instead of vehicle-specific depth–disruption curves.
3. **C. Dynamic Disaster Uncertainty Gap:** None of the 6 projects propagate **observation uncertainty** (SAR ambiguity, stale passes, unverified field reports) through demand estimation *into* an optimization objective. Only ASTRA-RESQ v1.0 buffers demand with $d_{\text{eff}} = d_{\text{base}}(1 + \lambda u_i)$, and even that lacks a full **multi-scenario robust optimization** (low/medium/high inundation + simultaneous road failure sets).
4. **D. Adaptive Plan Stability (Churn) Gap — Honest Self-Critique:** *Q-Rescue Next* explicitly penalizes logistical churn during replanning so rescue teams are not whipsawed on minor updates. **ASTRA-RESQ v1.0 currently re-solves from scratch without a churn penalty**, meaning tiny demand shifts can unnecessarily reshuffle units already in transit.
5. **E. Quantum Optimization Depth & Feasibility Gap:** *Q-Rescue Next* uses a linear objective inside QAOA (`MinimumEigenOptimizer`) with a single cardinality constraint. Literature (Lei et al., 2026) proves penalty-only QAOA struggles with feasibility at scale. ASTRA-RESQ v1.0 already encodes genuine quadratic exclusivity + diminishing-return overlap terms and inspects `AerSimulator` histograms, **but has not yet added parameter warm-starting across replay steps, adaptive penalty calibration, or XY-mixer feasibility experiments**.
6. **F. In-Objective Fairness Gap:** *Q-Rescue Next* computes Jain's Fairness Index *after* allocation. Humanitarian OR literature (Erbeyoglu & Bilge 2020; Chen 2024) shows both **horizontal** (coverage disparity) and **vertical** (vulnerability/isolation-weighted) fairness must sit *inside* the optimization trade-off — and be quantified via an efficiency-vs-fairness sweep.
7. **G. Real SAR Validation & Masking Gap (ASTRA-RESQ Self-Audit):** Compared to *FloodLens* (real GeoTIFF upload, HAND/JRC) and *SAR-Flood-Road* (97.3% false-positive drop from slope + permanent water), ASTRA-RESQ v1.0's synthetic demo raster must clearly upgrade to support optional **real GeoTIFF ingestion + JRC/slope masking** to close the credibility gap with remote-sensing judges.

---

## 7. Proposed Technical Innovations for ASTRA-RESQ

| # | Innovation | Solves Gap | Originality vs. Peers | Feasibility / Complexity | Measurable Proof |
|---|---|---|---|---|---|
| **1** | **Stability-Aware Resilience Replay (Multi-Resource Churn Penalty + QAOA Angle Warm-Start)** | Gap D & E | Extends Q-Rescue Next's single-vector churn penalty to **multi-resource route-aware `x(r,z)`** AND warm-starts QAOA $(\gamma, \beta)$ from the prior replay step | **Low–Med** (already 80% compatible with `optimizer.py`) | Compare *churn count*, *COBYLA iterations*, *runtime*, and *objective gap* with vs. without warm-start & $\lambda_{\text{churn}}$ |
| **2** | **Vehicle-Specific Depth–Disruption Road Physics (Pregnolato 2017 Adapter)** | Gap B | Combines *SAR-Flood-Road*'s depth curve with *ASTRA-RESQ*'s multi-type fleet (boats unaffected up to depth limits; ambulances capped at `0.35 m`; trucks at `0.45 m`) | **Low** (15 lines in `geospatial.py` + flood polygon depth lookup) | Travel-time delta & route shift comparing ambulance vs. boat vs. supply convoy through identical flood polygons |
| **3** | **Low/Medium/High Scenario Uncertainty Envelope (Robust Evaluation Mode)** | Gap C | Goes beyond single scalar $u_i$ by evaluating allocations across low (0.85×), nominal (1.0×), and high-stress (1.25× + extra bridge risk) envelopes | **Low–Med** (extends existing `stress_test`) | Min-max worst-case coverage & regret table proving uncertainty-buffered plans drop fewer vulnerable zones |
| **4** | **Horizontal + Vertical Fairness Pareto Sweep** | Gap F | Operationalizes Chen (2024) directly inside QUBO with a live $\delta$ sweep curve (0.0 → 6.0) showing **Efficiency vs. Jain Fairness / Isolated Zone Coverage** | **Low** (loop over existing solver + Recharts curve) | Quantitative trade-off plot on Assam char islands showing isolated coverage jump vs. ETA cost |
| **5** | **Real Sentinel-1 GeoTIFF + Permanent-Water Mask Adapter (Optional Upload Mode)** | Gap G | Mirrors *FloodLens*'s strengths without breaking offline Demo Mode (accepts optional real VV GeoTIFF upload, runs Otsu + slope/permanent-water mask hook) | **Medium** (add `rasterio` optional branch or NumPy/TIFF reader) | Real IoU/Precision/Recall on bundled sample GeoTIFF (e.g., open-license benchmark scene) |
| **6** | **Quantum-Classical Benchmarking Lab (Experiment Runner + CSV Export)** | Gap E | Adds reproducible multi-seed runs comparing QAOA (`p=1,2,3`), QAOA-warm-start, and Exact Classical MILP under identical QUBO constraints | **Low–Med** | Mean ± std objective gap, feasibility rate %, circuit depth, and runtime table exported to JSON/CSV |
| **7** | **XY-Mixer / Constraint-Preserving QAOA Prototype (Research Track)** | Gap E | Directly builds on Lei et al. (2026) to replace one-hot resource penalties with constraint-preserving mixers on small instances | **High** (Priority 3 research stretch) | Feasibility rate % jump (e.g., standard `RX` mixer vs. `XY` mixer at identical shots & `p`) |

---

## 8. Strongest Differentiation Strategy (Top 5)

| Existing Limitation | ASTRA-RESQ Improvement | Technical Implementation | Measurable Evidence |
|---|---|---|---|
| **Siloed tools** (*FloodLens*, *SIFRAF*, *FloodReroute* lack fleet allocation; *Q-Rescue Next* lacks GIS/SAR/routing) | **Unified Closed-Loop Satellite-to-Decision Framework** | GeoJSON + SAR Otsu → NetworkX graph → QUBO/QAOA & Exact MILP → Leaflet tactical routes → PDF report | Single end-to-end workflow executes across 3 distinct Indian flood geographies (Vijayawada, Chennai, Assam) |
| **Binary `True/False` road closures & whipsaw replanning** (*Q-Rescue Next*) | **Graph-Level Resilience Replay + Plan Stability ($\lambda_{\text{churn}}$)** *(churn planned P1)* | Real edge removal/detouring on NetworkX + linearized `\|x - x_prev\|` stability term + plain-English diff | Exact reroute logs (e.g., Budameru block shifts 3 units; Chennai Velachery block reroutes R3 ETA `9.6m → 25.7m`) |
| **No vehicle-aware flood physics in dispatch** (*FloodReroute*, *Q-Rescue Next*) | **Pregnolato (2017) Depth–Disruption Edge Speeds** *(planned P1)* | Vehicle-specific depth cutoff + quadratic speed penalty inside `build_road_graph()` | Distinct feasible graphs for boats vs. ambulances vs. supply trucks during the same flood stage |
| **Post-hoc fairness & deterministic demand** (*Q-Rescue Next*, *SIFRAF*) | **In-Objective Fairness + Uncertainty-Buffered Demand** | `d_eff = d_base(1 + λ u_i)` + quadratic isolation/coverage-gap penalty `δF` + Pareto sweep *(sweep planned P2)* | Assam isolated-char coverage & Jain fairness shift across `δ = 0 → 6` and `λ = 0 → 0.8` |
| **Opaque or simplified linear QAOA wrappers** (*Q-Rescue Next*, notebooks) | **Direct Qiskit 2.5 QUBO→Ising Lab + Honest Classical Parity** | Explicit `RZ`/`RZZ`/`RX` circuit, warm-started COBYLA, `AerSimulator` histogram, exact classical baseline on identical inputs | Exact side-by-side objective, feasibility %, circuit depth, runtime ms — zero quantum-advantage hype |

### Clear Separation of Claimed Status
- **Established (Prior Art):** SAR Otsu thresholding, JRC/HAND masking, Pregnolato (2017) depth–speed curve, Jain's fairness index, churn penalty (Q-Rescue Next), QAOA (`Farhi et al.`), HiGHS MILP.
- **Already Implemented in ASTRA-RESQ v1.0:** India-wide config-driven dashboard (3 full regions + 5 slots), synthetic SAR Otsu viewer, uncertainty-buffered demand, NetworkX graph routing, direct Qiskit 2.5.1 QUBO→Ising→QAOA + exact classical comparison, interactive Resilience Replay with causal diffs, multi-scenario stress test, ReportLab PDF export.
- **Planned Innovations (NOT yet implemented — see Roadmap):** Multi-resource churn stability penalty ($\lambda_{\text{churn}}$), QAOA angle warm-start, Pregnolato vehicle-specific depth–speed function, Fairness Pareto sweep UI, automated Experiments A–F runner/CSV exporter, optional real GeoTIFF upload + masking, XY-mixer feasibility study.

---

## 9. Recommended Algorithms & Technologies

| Component | Recommended Choice | Why Useful | Difficulty | Dependencies | Hackathon Fit |
|---|---|---|---|---|---|
| **SAR False-Positive Masking** | Slope + Permanent-water mask hooks (plus optional `rasterio` GeoTIFF reader) | Eliminates radar-shadow/river-body errors (proven 97.3% drop in Kullu study) | Medium | `numpy` (demo), optional `rasterio`/`tifffile` | **Yes** (P2) |
| **Road Speed Physics** | Pregnolato et al. (2017) $v(d)$ + vehicle cutoff dict | Turns flood polygons into physically meaningful boat vs. ambulance routing | Low | Pure Python (already zero new deps) | **Yes** (P1) |
| **Stability / Churn Term** | Linearized $\lambda_{\text{churn}} \|x_{r,z} - x_{r,z}^{\text{prev}}\|$ in QUBO | Prevents unnecessary unit reshuffling during live cascading disruptions | Low | Pure Python in `optimizer.py` | **Yes** (P1) |
| **Warm-Start QAOA** | Pass previous replay step's $(\gamma^*, \beta^*)$ as COBYLA `x0` | Tests genuine incremental hybrid quantum-classical re-optimization | Low | Existing `qiskit` + `scipy` | **Yes** (P1) |
| **Classical Exact Baseline** | Exact resource-space enumeration (small N) + SciPy HiGHS MILP (larger N) | Zero extra install friction on Python 3.14; mathematically identical objective check | Done | `scipy` (installed) | **Done** |
| **XY-Mixer QAOA** | One-hot Dicke-state init + `XY` partial mixer per resource group | Boosts feasibility % on constrained resource problems (Lei et al., 2026) | High | `qiskit` custom gates | **Stretch** (P3) |
| **Geo-Clustering** | K-means / connected-component district partitioning before QUBO | Keeps QAOA qubit count tractable (`≤ 12–14` qubits) as regions scale | Medium | `numpy` / `networkx` | **Stretch** (P3) |

---

## 10. Improved Target Architecture

```mermaid
flowchart TD
    subgraph DATA["1. Data & Ingestion Layer"]
        S1["Sentinel-1 SAR (Demo Raster / Optional GeoTIFF)"]
        OSM["OSM Road & Facility Graph (GeoJSON / Cached GraphML)"]
        DEM["DEM / HAND / Permanent Water Masks"]
        FLD["User Fleet, Disruptions & Field Reports"]
    end

    subgraph GEO["2. Geospatial, Physics & Uncertainty Layer"]
        SAR["SAR Change Detection + Otsu + Masking"]
        IMP["Impact Overlay: Population, Hospitals & Shelters"]
        PHY["Pregnolato Depth-Disruption Speeds (Boat vs. Ambulance)"]
        UNC["Uncertainty Envelope: u_i + Low/Nom/High Scenarios"]
    end

    subgraph OPT["3. Hybrid Quantum-Classical Optimization Core"]
        QUBO["Multi-Resource QUBO Builder (αT + βU + γR + δF + λ_churn)"]
        QAOA["Qiskit 2.5 QAOA (AerSimulator + Warm-Start / XY-Mixer)"]
        MILP["Exact Classical Baseline (Enum / SciPy HiGHS MILP)"]
        CMP["Benchmarking Lab & Feasibility Verifier"]
    end

    subgraph DEC["4. Decision, Replay & Explanation Layer"]
        PLAN["Explainable Allocation Plan & Tactical Routes"]
        REP["Resilience Replay Engine (Graph Mutation + Causal Diff)"]
        PDF["Structured ReportLab PDF & Reproducible JSON/CSV"]
    end

    S1 --> SAR --> IMP
    DEM --> SAR
    DEM --> PHY
    OSM --> PHY
    OSM --> IMP
    FLD --> UNC
    IMP --> UNC --> QUBO
    PHY --> QUBO
    QUBO --> QAOA --> CMP
    QUBO --> MILP --> CMP
    CMP --> PLAN --> PDF
    PLAN --> REP
    REP -->|"Updated graph, x_prev & (γ*, β*)"| QUBO
    REP -->|"New flood stage / reports"| IMP
```

---

## 11. Reproducible Experimental Evaluation Plan (Experiments A–F)

*(All experiments use deterministic seeds and reproducible JSON scenario snapshots. Simulated inputs are explicitly labeled; no results are fabricated ahead of running the experiment script.)*

| Exp. | Question | Controlled Setup | Recorded Metrics |
|---|---|---|---|
| **A. Initial Allocation** | How close is QAOA (`p=1,2,3`, 5 seeds) to Exact Classical under identical constraints? | Vijayawada, Chennai, Assam baselines (12 qubits, 512 & 1024 shots) | Objective $J$ (mean±std), optimality gap %, feasibility rate %, runtime ms, circuit depth |
| **B. Road Disruption** | Does blocking a critical bridge/corridor trigger valid, feasible rerouting? | Block `E1` (Vijayawada), `E14` (Chennai), `E1` (Assam) | Changed/added/removed units, ETA Δ, unmet demand Δ, Jain fairness Δ, constraint violations (must = `0`) |
| **C. Flood Severity Escalation** | Does Stage-1 → Stage-2 flood expansion shift capacity toward higher-risk zones? | Compare Stage 1 vs. Stage 2 demand & polygon risk across all 3 regions | Flood area km², exposed pop., unmet demand Δ, priority-5 zone coverage % |
| **D. Fairness Trade-Off** | What does adding in-objective fairness $\delta F$ actually buy — and at what ETA cost? | Sweep $\delta \in \{0, 1, 2.2, 4, 6\}$ on **Assam** (isolated char islands) | Jain Fairness Index, **min coverage across isolated zones**, avg ETA, total coverage % |
| **E. Uncertainty Sensitivity** | Do uncertainty-buffered plans protect vulnerable zones under surge/degradation? | Compare $\lambda=0.0$ vs. $\lambda=0.35$ vs. $\lambda=0.70$ under Low/Nom/High realized demand | Worst-case unmet demand, max regret, critical-zone coverage shortfall |
| **F. Replay Warm-Start & Churn** | Does warm-starting QAOA $(\gamma^*, \beta^*)$ + $\lambda_{\text{churn}}$ cut churn & COBYLA iterations? | Sequential $T_0 \to T_1 \to T_2$ disruption replay (cold-start vs. warm-start, $\lambda_{\text{churn}} \in \{0, 1.0, 2.5\}$) | Unit churn count, COBYLA iterations to converge, wall-clock ms, objective value $J$ |

*(Note: Baseline single-run snapshots from ASTRA-RESQ v1.0 already verified Experiments A & B functionality on all 3 regions; multi-seed automated sweeps for A–F are scheduled as Priority 1/2 in the Roadmap.)*

---

## 12. Judge Differentiation Strategy

### A. Originality Statement (Scientifically Defensible)
> *"ASTRA-RESQ does not invent a brand-new quantum algorithm or replace official NDMA systems. Its contribution is integrating five components that currently live in separate academic and hackathon silos — SAR flood change detection, uncertainty-buffered geospatial impact, real road-network routing, fairness-aware multi-resource QUBO/QAOA optimization benchmarked honestly against exact classical solvers, and graph-level Resilience Replay with causal explanations — inside one extensible, India-wide decision-support platform."*

### B. 30-Second Pitch
> *"Floods change faster than spreadsheets. Today, satellite tools like FloodLens show what flooded, while quantum prototypes like Q-Rescue Next pick zones without a map or road network. **ASTRA-RESQ** bridges both in one live India-wide loop: it maps flood impact, estimates uncertainty-buffered demand over real road graphs, deploys boats, rescue teams, medical units, and supplies using fairness-aware QUBO optimization on Qiskit AerSimulator, and — when a bridge washes out — our **Resilience Replay Engine** updates the graph, reruns QAOA vs. an exact classical baseline, and explains every changed decision in plain English."*

### C. 1-Minute Technical Pitch
> *"Disaster coordinators face a moving-target optimization problem: limited multi-type rescue assets, vulnerable isolated communities, uncertain satellite observations, and failing roads. **ASTRA-RESQ** couples a four-stage pipeline: (1) Sentinel-1 VV SAR change detection via Otsu adaptive thresholding (clearly labeled simulated raster in Demo Mode with an extensible real-GeoTIFF adapter), (2) geospatial impact overlay estimating exposure, hospital/shelter ETAs, and uncertainty-buffered demand $d_{\text{eff}} = d_{\text{base}}(1 + \lambda u_i)$ over a NetworkX road graph across three distinct Indian flood regimes — Vijayawada, Chennai, and Assam, (3) a multi-resource QUBO ($J = \alpha T + \beta U + \gamma R + \delta F + P_{\text{feas}}$) converted explicitly to an Ising Hamiltonian and solved by both Qiskit 2.5.1 QAOA on AerSimulator and an exact classical HiGHS/enumeration baseline under identical constraints, and (4) the **Resilience Replay Engine**, which mutates the live graph on road closures or flood expansion, re-optimizes, plots route diffs, calculates Jain's fairness, and exports a structured PDF brief."*

### D. 3–5 Minute Demonstration Script
1. **0:00–0:40 — India Overview:** Show all 3 loaded Indian flood regions (Vijayawada, Chennai, Assam) + 5 extensible slots. Highlight `DEMO MODE` and honest provenance badges.
2. **0:40–1:15 — Flood Intelligence & Impact:** Show Pre/Post SAR VV backscatter, Otsu mask (`IoU 0.714` on controlled demo grid), exposed population, uncertainty buffers, and the caution that flood overlap ≠ confirmed road closure.
3. **1:15–1:55 — Initial Allocation:** Review multi-type fleet deployment (`R1`–`R6`), route ETAs, terrain compatibility, and Jain Fairness Index (`0.98` in Vijayawada).
4. **1:55–3:05 — Resilience Replay (Hero Moment):** Click **Block Budameru Canal Causeway** (or click directly on the map). Show dashed previous routes vs. solid rerouted assignments (`R2`, `R3`, `R4` shifted!), metric deltas, and plain-English causal explanations. Run **Stress Test**.
5. **3:05–3:55 — Quantum Optimization Lab:** Show QUBO→Ising formulation, circuit schematic (`H⊗n → U_C → U_M → M⊗n`), `AerSimulator` shot distribution (feasible green vs. penalized rose), COBYLA energy curve, and honest QAOA vs. Classical comparison.
6. **3:55–4:45 — National Scalability & Report:** Switch to **Assam (Brahmaputra)** to showcase isolated riverine char fairness (`12` qubits, exact classical vs. QAOA gap shown honestly). Download the structured **PDF Report** and reset cleanly.

---

## 13. Sixteen Difficult Judge Questions & Defensible Answers

1. **What is genuinely new in your project?**
   Not any single isolated algorithm — it is the *working, reproducible closed-loop integration* of SAR-informed flood impact, uncertainty-buffered demand, physical road-graph routing, fairness-aware multi-resource QUBO/QAOA with exact classical parity, and interactive graph-level Resilience Replay across multiple Indian geographies.
2. **Why use quantum computing at all?**
   Multi-resource, multi-zone allocation with capacity overlap, fairness, and stability couplings is a combinatorial QUBO/Ising problem. We use QAOA as an experimental solver pathway to study feasibility, penalty tuning, and warm-starting — *not* to claim current quantum supremacy.
3. **Why not just use OR-Tools / HiGHS MILP?**
   Today, for small regional instances (~12 qubits), our exact classical baseline *is* faster and guaranteed optimal (`~8 ms` vs `~140–180 ms` simulator). We deliberately keep HiGHS/exact optimization side-by-side so judges see transparent parity and so authorities have a reliable classical solver immediately.
4. **Is QAOA actually better?**
   **No — not on today's simulator or small graphs.** On Vijayawada it matched exact classical (`15.98` vs `15.98`); on Assam it showed an honest gap (`14.46` vs `11.75`). Our goal is scientifically honest benchmarking, not exaggerated speedup claims.
5. **How many qubits are required, and how does it scale?**
   ASTRA-RESQ prunes infeasible and dominated `(resource, zone)` pairs classically before quantization, keeping active circuits at **≤ 12 qubits** for tractable local `AerSimulator` runs. Larger national events decompose into independent regional/district subproblems (supported by MDPI 2026 divide-and-conquer CVRP-QAOA research).
6. **How is ASTRA-RESQ different from Q-Rescue Next?**
   *Q-Rescue Next* optimizes a single binary area-selection vector (`sum(x_i) == K`) with a linear objective, boolean road flags, post-hoc fairness, and synthetic non-geographic areas. *ASTRA-RESQ* adds SAR flood detection, GeoJSON/OSM-style physical road graphs with detours & ETAs, multi-type terrain-compatible resource assignment (`x_{r,z}`), quadratic overlap/fairness terms inside the QUBO, uncertainty buffers, direct Qiskit 2.5 circuit inspection, and 3 Indian regional scenarios. *(We also transparently credit Q-Rescue Next's churn penalty as an idea we are adopting on our Roadmap!)*
7. **How is ASTRA-RESQ different from FloodLens, FloodReroute, SAR-Flood-Road, and SIFRAF?**
   *FloodLens* and *SIFRAF* stop at exposure/fund indexing; *FloodReroute* solves single-trip routing; *SAR-Flood-Road* is a static remote-sensing dataset archive. None of them allocate multi-type rescue fleets, optimize fairness/uncertainty, run QAOA, or execute dynamic replay diffs.
8. **Where does your satellite data come from?**
   In **Hackathon Demo Mode**, it uses *controlled synthetic Sentinel-1 VV backscatter grids* labeled `SIMULATED` — zero live Copernicus pass is claimed. Our architecture documents Copernicus Data Space, ISRO NRSC/Bhuvan, and OpenStreetMap as pluggable connectors.
9. **How accurate is your flood detection?**
   On the synthetic Vijayawada demo grid, Otsu log-ratio thresholding achieved `IoU 0.714`, `Precision 74.1%`, `Recall 95.2%` (`F1 0.833`) against the scenario polygon reference mask. We explicitly report these are *demo-raster recovery metrics*, not operational satellite validation (unlike *FloodLens* vs. EMSR753 or *SAR-Flood-Road* vs. HEC-RAS).
10. **How do you verify a road is actually blocked?**
    We *never* assume satellite flood overlap equals a confirmed road closure. Flood-adjacent edges trigger a **caution & speed reduction** pending field verification; only explicitly reported closures (`USER-REPORTED` / field report) mark an edge impassable.
11. **How do you estimate affected population?**
    Each zone multiplies simulated zone population by the active exposed ratio and flags it `ESTIMATED`. Operational deployment would ingest WorldPop/GHSL rasters via zonal statistics (as in *SIFRAF*).
12. **How do you handle uncertain or conflicting data?**
    Every zone carries an uncertainty score $u_i \in [0,1]$ (reflecting SAR ambiguity and sparse field reporting). Demand is inflated via $d_{\text{eff}} = d_{\text{base}}(1 + \lambda u_i)$, tunable live via $\lambda$, and stress-tested under demand surges, unit losses, and bridge failures.
13. **How do you ensure fairness so remote communities aren't ignored?**
    An explicit quadratic fairness penalty $\delta F$ weighted by each zone's `isolation_index` and `priority` sits *inside* the QUBO objective — not just calculated after solving — and we report **Jain's Fairness Index** alongside unmet demand for both solvers.
14. **What happens when satellite data is outdated?**
    Flood polygons carry acquisition/demo labels and confidence scores. Field reports can be logged live in Resilience Replay, raising zone uncertainty $u_i$, adjusting demand, blocking newly submerged corridors, and re-optimizing without waiting for the next satellite pass.
15. **Would emergency responders trust a black-box quantum output?**
    No — which is why ASTRA-RESQ is explicitly **human-in-the-loop decision support**: every assignment lists its route, ETA, risk score, capability match, and plain-English rationale, every replay explains *why* units moved, and authorities always verify before dispatch.
16. **What is your #1 technical limitation and next engineering step?**
    Demo Mode relies on synthetic SAR rasters and simplified ~15-node tactical graphs, plus a local noise-free simulator. Our immediate Priority-1 upgrades are multi-resource **churn stability ($\lambda_{\text{churn}}$)**, **QAOA angle warm-starting**, **Pregnolato (2017) vehicle-specific depth speeds**, and running the automated **Experiments A–F benchmark suite**.

---

## 14. References & Verified Source Links

1. **Q-Rescue Next (VTU Qiskit Fall Fest 2026, MIT):** https://github.com/vtu-qiskit-fall-fest-2026/vtu-hc-bitnexus/tree/main/Q-Rescue-Next
2. **Quantum-Enhanced Flood Management System:** https://github.com/sarach-ai/Quantum-Enhanced-Flood-Management-System
3. **FloodLens (MapKaton 2026):** https://github.com/chris-netizen/floodlens
4. **FloodReroute (verified actual URL, lowercase):** https://github.com/brittivora/floodreroute *(Note: `https://github.com/brittivora/Flood-reroute` returned HTTP 404)*
5. **SAR Flood Inundation Mapping and Road Vulnerability (Kullu 2023):** https://github.com/manasavinashe/SAR-Flood-Inundation-Mapping-and-Road-Vulnerability
6. **SIFRAF GitHub & Paper:** https://github.com/jeremyEudaric/SIFRAF | Eudaric, J. et al. (2024), *Nature Scientific Reports* 14:19290, https://www.nature.com/articles/s41598-024-69977-1
7. **Pregnolato, M., Ford, A., Wilkinson, S. M., & Dawson, R. J. (2017):** *The impact of flooding on road transport: a depth-disruption function*, *Transportation Research Part D*, 55, 67–81.
8. **Azfar et al. (2025, rev. 2026):** *Quantum-Assisted Vehicle Routing: Realizing QAOA-based Approach on Gate-Based Quantum Computer*, arXiv (link-based VRP on IBM Quantum).
9. **Lei et al. (2026):** *Constraint-Aware QAOA Dramatically Expands Feasible Solution Space for Vehicle Routing Problems* (University of Maryland, XY-X hybrid mixer).
10. **Heterogeneous VRP with QAOA (2024):** *Applying quantum approximate optimization to the heterogeneous vehicle routing problem*, PubMed Central / NIH (Oct 2024).
11. **Divide-and-Conquer CVRP QAOA (2026):** *Quantum Heuristic Approach to Vehicle Routing Problem*, MDPI (March 2026).
12. **Emergency Shelter Allocation with IQGA (2023):** *Emergency shelter allocation planning technology for large-scale evacuation based on quantum genetic algorithm*, *Frontiers in Public Health* (Jan 2023).
13. **Coupled Flood–Road Network Evacuation (2025):** *Integrated Optimization of Emergency Evacuation Routing for Dam Failure-Induced Flooding*, MDPI (April 2025); Improved 3D Dijkstra evacuation studies (2023–2025).
14. **Fairness & Robust Humanitarian Optimization:** Erbeyoglu & Bilge (2020), *European Journal of Operational Research*; Chen (2024), *International Transactions in Operational Research*; Mohammadi et al. (2020), *Computers & Industrial Engineering*; Li & Chung (2019), *IISE Transactions*.
15. **Open Data References:** Copernicus Data Space (https://dataspace.copernicus.eu/), ISRO NRSC/Bhuvan (https://bhuvan.nrsc.gov.in/), OpenStreetMap (https://www.openstreetmap.org/), WorldPop (https://www.worldpop.org/).

---

## 15. Known Uncertainties & Limitations of This Report

- External GitHub repos were inspected as of **December 22, 2026**; large binary/notebook outputs (e.g., `Flood shelter placment.ipynb` embedded figures, `.tif`/`.shp` rasters) were structurally indexed rather than numerically decoded.
- For `SAR-Flood-Road`, the processing code is hosted outside the inspected GitHub repo; reported figures (2,072 km² → 56.4 km², 304 segments) reflect the repository's README and verified tracked file manifest.
- Literature search relied on web-indexed abstracts/summaries where full PDFs were paywalled; exact DOI/page details should be double-checked before formal academic citation.
