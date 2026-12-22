# ASTRA-RESQ
**Adaptive Satellite-based Tactical Response & Allocation**

> *An Uncertainty-Aware Satellite-to-Decision Framework for Adaptive Disaster Response Using Hybrid Quantum Optimization.*  
> **Tagline:** From Satellite Intelligence to Life-Saving Decisions.

> **Disclaimer:** ASTRA-RESQ is a decision-support **Hackathon Demo Mode** prototype. It does **not** connect to live Sentinel-1 passes, ISRO Bhuvan feeds, official NDMA/SDMA systems, or physical quantum hardware. All simulated layers are explicitly labeled.

## Key Capabilities
- **India-Wide Extensible Overview:** Preconfigured demonstration scenarios for **Vijayawada (AP)**, **Chennai (TN)**, and **Assam (Brahmaputra)** plus 5 configuration slots.
- **Flood Intelligence (SAR):** Controlled synthetic Sentinel-1 C-band VV backscatter pairs with real NumPy **Otsu adaptive log-ratio change detection** (IoU, precision, recall, F1).
- **Geospatial Impact & Uncertainty:** Exposed population estimates, uncertainty-buffered demand ($d_{\text{eff}} = d_{\text{base}}(1 + \lambda u_i)$), hospital/shelter accessibility, and flood-road overlap cautions.
- **Hybrid Quantum-Classical Optimization:** Real **Qiskit 2.5.1 + AerSimulator** QAOA workflow (QUBO → Ising conversion, `RZ`/`RZZ`/`RX` parameterized circuit, COBYLA optimization, shot histogram, feasibility checking) benchmarked directly against an exact classical solver under identical constraints.
- **Resilience Replay Engine:** Click any road on the map (or use disruption presets) to mutate the NetworkX graph, expand flood stage, surge demand, submit field reports, or add settlements — regenerating the QUBO, rerunning QAOA, showing before/after diffs, and explaining every shifted decision.
- **Multi-Scenario Stress Test, Fairness Pareto Sweep & Structured PDF Brief:** Low/Nominal/High uncertainty envelope, δ fairness trade-off sweep (`0 → 6`), ReportLab PDF export, and reproducible Experiments A–F benchmark suite ([benchmarks/BENCHMARK_REPORT.md](benchmarks/BENCHMARK_REPORT.md)).
- **Priority 1+2 Upgrades Implemented:** Multi-resource **plan-stability churn penalty (`λ_churn`)**, **QAOA angle warm-starting** across Resilience Replay steps, **adaptive QUBO penalty auto-calibration**, and **Pregnolato et al. (2017) vehicle-specific depth–disruption speeds** (`medical_unit` ≤ 0.35 m, `supply_unit` ≤ 0.45 m, `rescue_team` ≤ 0.55 m, `boat` flood-navigable).

## Requirements
- Python 3.10+ (tested on Python 3.14 with `fastapi`, `uvicorn`, `pydantic`, `numpy`, `scipy`, `networkx`, `qiskit`, `qiskit-aer`, `reportlab`)
- Node.js 20+ and npm

## How to Run Locally

### 1. Start the FastAPI Backend
```powershell
cd D:\astra-resq\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Health check: `http://127.0.0.1:8000/api/health`

### 2. Start the React + Vite Frontend
```powershell
cd D:\astra-resq\frontend
npx vite --port 5173
```
Open: `http://localhost:5173`

## 3–5 Minute Live Demo Script
1. Open **Overview** — show the India map, Problem / Solution / Differentiator, and pre-executed Vijayawada baseline.
2. Switch to **Flood Intelligence** — show synthetic Pre/Post SAR backscatter & Otsu flood mask metrics.
3. Open **Impact Assessment** — highlight uncertainty-adjusted demand and flood-adjacent road caution (not falsely claimed blocked).
4. Open **Resource Allocation** — review team/boat assignments and Jain fairness index.
5. Open **Resilience Replay** — click **Block Budameru Canal Causeway** (or click the road directly on the map). Show the dashed previous plan vs. solid revised routes, changed assignments, and causal explanations. Run **Stress Test**.
6. Open **Quantum Optimization** — explain the QUBO/Ising equation, circuit schematic, AerSimulator bitstring histogram, COBYLA convergence, and honest QAOA vs. Classical table.
7. Switch scenario dropdown to **Assam (Brahmaputra)** to prove national scalability and isolated char island fairness.
8. Click **PDF Report** in the header to download the structured decision brief.
9. Click **Reset** to return cleanly to baseline.
