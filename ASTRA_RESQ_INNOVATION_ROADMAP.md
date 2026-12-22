# ASTRA-RESQ — Technical Innovation Roadmap

**Project:** ASTRA-RESQ (*Adaptive Satellite-based Tactical Response & Allocation*)  
**Companion Report:** [ASTRA_RESQ_COMPETITIVE_RESEARCH_AND_INNOVATION_REPORT.md](file:///D:/astra-resq/ASTRA_RESQ_COMPETITIVE_RESEARCH_AND_INNOVATION_REPORT.md)  
**Principle:** Protect working ASTRA-RESQ v1.0 code; prioritize high-impact, scientifically defensible, low-risk upgrades that directly close verified competitive gaps.

---

## Status Snapshot (Before Starting Roadmap)

- **Already Working (v1.0):** 10-view React/TS/Tailwind dashboard, 3 config-driven India scenarios (`vijayawada_ap`, `chennai_tn`, `assam_brahmaputra`) + 5 slots, synthetic Sentinel-1 VV SAR Otsu change-detection viewer, uncertainty-buffered demand, NetworkX routing, direct Qiskit 2.5.1 + `AerSimulator` QAOA vs. exact classical baseline, interactive Resilience Replay + causal diffs + stress test, ReportLab PDF brief.
- **Zero Existing Code Broken:** All items below are additive enhancements to existing modules.

---

## Priority 1 — Essential High-Impact Upgrades (Hackathon Winning Edge)

| ID | Feature / Improvement | Gap Closed | Target Files | Complexity | New Deps | Demo Value |
|---|---|---|---|---|---|---|
| **P1-1** | **Multi-Resource Plan Stability / Churn Penalty ($\lambda_{\text{churn}}$)** — Extend Q-Rescue Next's linearized `\|x - x_prev\|` penalty to multi-resource route-aware `x(r,z)` inside QUBO + UI slider on Resilience Replay & Quantum views. | Gap D (whipsaw replanning) | `backend/app/models/schemas.py`, `optimizer.py`, `replay_store.py`, `ResilienceReplayView.tsx`, `QuantumOptimizationView.tsx` | **Low** | None | **Very High** — Visually prevents unnecessary fleet reshuffling during minor updates; directly neutralizes the #1 Q-Rescue Next comparison question. |
| **P1-2** | **QAOA Angle Warm-Starting Across Replay Steps** — Reuse previous step's optimal $(\gamma^*, \beta^*)$ as `x0` for COBYLA on Resilience Replay; log `warm_start` vs `cold_start` iteration count and wall-clock time. | Gap E (static re-solving) | `backend/app/services/optimizer.py`, `replay_store.py`, `QuantumOptimizationView.tsx` | **Low** | None | **High** — Concrete, benchmarked hybrid quantum-classical incremental optimization (never claimed without showing measured iter savings!). |
| **P1-3** | **Pregnolato (2017) Vehicle-Specific Depth–Disruption Speeds** — Replace flat road-status speed multipliers with $v(d) = 0.0009d^2 - 0.5529d + 86.9448$ (cm) and vehicle cutoffs (`ambulance: 0.35m`, `supply_unit: 0.45m`, `rescue_team: 0.50m`, `boat: navigable in flooded links`). | Gap B (binary/flat speed routing) | `backend/app/services/geospatial.py`, `optimizer.py`, `ImpactAssessmentView.tsx` | **Low–Med** | None | **Very High** — Boats and ambulances automatically route through *physically distinct* accessible graphs during the exact same flood stage! |
| **P1-4** | **Automated Experiments A–F Runner Script (`run_benchmarks.py`)** — Deterministic CLI benchmark executing multi-seed A–F sweeps and writing `benchmarks/results.json` + summary CSV/Markdown tables (zero fabricated metrics). | Proof / Evaluation | `backend/scripts/run_benchmarks.py` *(new)* | **Low–Med** | None | **Very High** — Gives judges reproducible quantitative evidence for every claim (QAOA gap, fairness trade-off, churn reduction, warm-start speedup). |

**P1 Testing Requirements:**
- Verify `churn_penalty = 0` reproduces v1.0 baseline allocations exactly.
- Verify increasing `churn_penalty` monotonically decreases or maintains unit reassignment count across $T_0 \to T_1$ replays.
- Verify ambulance routes exclude links with active flood depth `> 0.35 m` while boat units remain eligible.
- Run `run_benchmarks.py` across 5 seeds for all 3 scenarios and confirm `constraint_violations == 0` for every feasible baseline and replay run.

---

## Priority 2 — High-Value Research & Credibility Innovations

| ID | Feature / Improvement | Gap Closed | Target Files | Complexity | New Deps | Demo Value |
|---|---|---|---|---|---|---|
| **P2-1** | **Fairness vs. Efficiency Pareto Sweep Chart** — Button on Quantum/Allocation view sweeping $\delta \in [0, 6]$ and plotting **Jain Fairness & Isolated-Zone Min Coverage vs. Avg ETA**. | Gap F (static single weight) | `backend/app/services/optimizer.py`, `main.py`, `QuantumOptimizationView.tsx` | **Low** | None | **High** — Especially compelling on **Assam (Brahmaputra)** isolated char islands. |
| **P2-2** | **Low / Nominal / High Uncertainty Envelope (Robust Regret View)** — Extend `stress-test` to evaluate plans against realized demand scenarios (`0.85×`, `1.0×`, `1.25×` + extra bridge loss) and compare `λ=0` vs. `λ=0.35` max regret. | Gap C (single-point demand) | `backend/app/services/replay_store.py`, `ResilienceReplayView.tsx` | **Low–Med** | None | **High** — Visually proves why uncertainty-aware planning protects vulnerable zones better than naive deterministic plans. |
| **P2-3** | **Real Sentinel-1 GeoTIFF Upload + Slope/Permanent-Water Mask Hook** — Add optional upload endpoint accepting a single-band VV GeoTIFF (offline Demo Mode remains default), running Otsu + optional slope/JRC mask toggles. | Gap G (synthetic-only SAR) | `backend/app/services/geospatial.py`, `main.py`, `FloodIntelligenceView.tsx` | **Medium** | Optional `tifffile` or `rasterio` | **High** — Closes the credibility gap with *FloodLens* and *SAR-Flood-Road*. |
| **P2-4** | **Adaptive QUBO Penalty Auto-Calibration** — Compute $P_{\text{one-per-res}}$ dynamically from `max(|linear_i|) × safety_margin` instead of fixed `6.5` so extreme user weight sliders never induce infeasible bitstrings. | Gap E (penalty tuning) | `backend/app/services/optimizer.py` | **Low** | None | **Medium–High** — Keeps feasibility rate high even when judges crank `β` or `δ` sliders to max! |
| **P2-5** | **Embed Benchmark & Pareto Charts Inside ReportLab PDF Brief** — Add Matplotlib-rendered fairness & replay-delta chart images directly into the downloadable PDF. | Presentation polish | `backend/app/services/pdf_report.py` | **Low** | `matplotlib` (already installed) | **Medium** — Turns the PDF into a memorable judge takeaway artifact. |

**P2 Testing Requirements:**
- Test extreme slider values (`β = 15`, `δ = 10`) to confirm adaptive penalty preserves `feasible = True` on exact/sampled best solutions.
- Validate GeoTIFF upload cleanly handles malformed files, wrong CRS, or missing `rasterio` with an explicit fallback message (never crashes Demo Mode).
- Verify PDF still generates in `< 2 s` and opens cleanly in standard PDF viewers.

---

## Priority 3 — Optional Advanced Research Features (Post-Hackathon / Stretch)

| ID | Feature / Improvement | Research Basis | Complexity | Dependencies | Value |
|---|---|---|---|---|---|
| **P3-1** | **Constraint-Preserving XY-Mixer QAOA Track** — Replace resource one-hot penalties with Dicke-state initialization + partial `XY` mixer gates inside each resource's qubit group; benchmark feasibility % vs. standard `RX` mixer. | Lei et al. (2026), UMD | **High** | `qiskit` custom 2-qubit mixers | High research novelty for quantum judges / paper publication. |
| **P3-2** | **Geographic Clustering & Hierarchical National Coordinator** — Partition larger state OSM graphs (e.g., 50+ zones) into `≤ 12`-qubit clusters with a top-level classical fleet-sharing MILP. | MDPI CVRP-QAOA (2026) | **Medium–High** | `networkx`, `scipy` | Proves real national-scale scalability beyond 15-node demos. |
| **P3-3** | **Live Copernicus Data Space / Overpass Connector Adapters** — Optional env-keyed adapters fetching real Sentinel-1 GRD & Overpass OSM infrastructure with graceful offline cache fallback. | *FloodLens* Postpass pattern | **Medium** | `httpx`, Copernicus API creds | Bridges prototype to operational pilot testing. |
| **P3-4** | **IBM Quantum Runtime Optional Hardware Backend** — Add transpilation + circuit-depth/CX-count report targeting real noisy backends (optional user token; `AerSimulator` default). | Azfar et al. (2025/2026) | **Medium** | `qiskit-ibm-runtime` | Enables real NISQ noise-vs-simulator experiment for academic paper. |
| **P3-5** | **Validated Deep-Learning SAR Segmentation (U-Net / Prithvi-EO)** — Integrate only after sourcing labeled Sentinel-1 + NDWI ground truth (e.g., Sen1Floods11) with audited IoU/F1. | Remote-sensing AI literature | **High** | `torch`, labeled dataset | Replaces demo thresholding when labeled training data & GPU exist. |

---

## Recommended Execution Order (If Continuing Implementation)

1. Implement **P1-1 (`λ_churn`) + P1-2 (QAOA warm-start) + P2-4 (adaptive QUBO penalty)** in a single clean pass over `optimizer.py`.
2. Implement **P1-3 (Pregnolato vehicle-specific depth–disruption speeds)** in `geospatial.py`.
3. Add **P1-4 (`run_benchmarks.py`)** and execute Experiments **A–F** to populate verified experimental tables.
4. Wire **P2-1 (Fairness Pareto chart)** and **P2-2 (Robust regret envelope)** into the existing UI tabs without redesigning the layout.
5. Add **P2-3 (optional GeoTIFF upload)** only if time remains and disk space on `D:\` stays healthy.

---

> *Decision Rule:* Never ship a Priority-3 label without working, tested code and reproducible metrics. A tight, honest, benchmarked Priority-1+2 prototype beats a bloated demo every time.
