# ASTRA-RESQ — Reproducible Benchmark Report (Experiments A–F)

**Generated:** 2026-12-22T18:25:01.566774+00:00  
**Environment:** Python + Qiskit 2.5.1 + `AerSimulator` (noise-free) + SciPy/Exact Classical Baseline  
**Disclaimer:** Controlled **simulated** regional datasets. No quantum advantage or live satellite accuracy is claimed.

## Experiment A: Initial Allocation (QAOA vs. Exact Classical, 3 seeds each)
| Scenario | p | Qubits | Depth | QAOA Mean J | QAOA Best J | Classical J | Mean Gap % | Feasible | QAOA ms | Class ms |
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
| vijayawada_ap | 1 | 12 | 15 | 9.879 | 9.344 | 9.344 | 5.73% | 3/3 | 105.8 | 12.1 |
| vijayawada_ap | 2 | 12 | 22 | 14.443 | 9.344 | 9.344 | 54.57% | 3/3 | 117.7 | 12.1 |
| chennai_tn | 1 | 12 | 16 | 17.3 | 15.758 | 15.758 | 9.79% | 3/3 | 97.0 | 9.0 |
| chennai_tn | 2 | 12 | 23 | 21.484 | 15.758 | 15.758 | 36.34% | 3/3 | 124.2 | 8.8 |
| assam_brahmaputra | 1 | 12 | 15 | 14.632 | 14.632 | 14.632 | 0.0% | 3/3 | 102.7 | 8.3 |
| assam_brahmaputra | 2 | 12 | 22 | 19.859 | 19.391 | 14.632 | 35.72% | 3/3 | 119.8 | 8.2 |

## Experiment B: Primary Corridor Blockage (Resilience Replay + Pregnolato Physics)
| Scenario | Disruption | Changed | Added | Removed | Δ Cov % | Δ ETA (m) | Δ Jain | Violations |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| vijayawada_ap | Block Budameru Canal Causeway | 1 | 0 | 0 | +0.0 | +0.5 | +0.000 | 0 |
| chennai_tn | Block Vijayanagar–Velachery Core | 1 | 0 | 0 | +0.0 | +3.2 | +0.000 | 0 |
| assam_brahmaputra | Block Saraighat Bridge Corridor | 0 | 0 | 0 | +0.8 | +0.0 | +0.001 | 0 |

## Experiment C: Flood Escalation (Stage 1 → Stage 2)
| Scenario | S1 Area km² | S2 Area km² | S1 SAR IoU | S1 Cov % | S2 Cov % | S1 Unmet | S2 Unmet |
|---|---:|---:|---:|---:|---:|---:|---:|
| vijayawada_ap | 19.16 | 23.44 | 0.714 | 96.1 | 88.7 | 31 | 103 |
| chennai_tn | 17.21 | 19.97 | 0.676 | 86.2 | 79.3 | 115 | 196 |
| assam_brahmaputra | 45.56 | 57.27 | 0.752 | 90.5 | 65.3 | 67 | 297 |

## Experiment D: Fairness vs. Efficiency Trade-Off (Assam Isolated Char Islands)
| δ Fairness | Jain Index | Min Isolated Cov % | Avg ETA (m) | Total Cov % | Unmet |
|---:|---:|---:|---:|---:|---:|
| 0.0 | 0.986 | 71.9 | 17.3 | 90.5 | 67 |
| 1.0 | 0.986 | 71.9 | 17.3 | 90.5 | 67 |
| 2.2 | 0.986 | 71.9 | 17.3 | 90.5 | 67 |
| 4.0 | 0.986 | 71.9 | 17.3 | 90.5 | 67 |
| 6.0 | 0.986 | 71.9 | 17.3 | 90.5 | 67 |

## Experiment E: Uncertainty Buffer Sensitivity (Vijayawada)
| λ_unc | Regime | Eff. Demand | Cov % | Unmet | Jain |
|---:|---|---:|---:|---:|---:|
| 0.0 | Low(0.85x) | 630 | 98.9 | 7 | 1.0 |
| 0.0 | Nominal(1.0x) | 740 | 97.3 | 20 | 0.997 |
| 0.0 | High(1.25x) | 926 | 89.0 | 102 | 0.984 |
| 0.35 | Low(0.85x) | 682 | 99.0 | 7 | 1.0 |
| 0.35 | Nominal(1.0x) | 799 | 96.1 | 31 | 0.994 |
| 0.35 | High(1.25x) | 1000 | 85.5 | 145 | 0.975 |
| 0.7 | Low(0.85x) | 731 | 98.1 | 14 | 0.998 |
| 0.7 | Nominal(1.0x) | 859 | 92.5 | 64 | 0.991 |
| 0.7 | High(1.25x) | 1076 | 81.9 | 195 | 0.966 |

## Experiment F: QAOA Warm-Start & Plan-Stability Churn Penalty (Vijayawada T0→T1)
| λ_churn | Warm-Start | COBYLA Iters | QAOA ms | QAOA J | Classical J | Churn Count | Feasible |
|---:|---|---:|---:|---:|---:|---:|---|
| 0.0 | False | 12 | 120.0 | 11.3485 | 8.6159 | 4 | True |
| 0.0 | True | 8 | 88.2 | 14.509 | 8.6159 | 6 | True |
| 1.0 | False | 12 | 127.7 | 21.5047 | 8.6159 | 1 | True |
| 1.0 | True | 8 | 96.1 | 16.9924 | 8.6159 | 5 | True |
| 2.5 | False | 12 | 133.4 | 14.1261 | 8.6159 | 4 | True |
| 2.5 | True | 8 | 95.7 | 14.1261 | 8.6159 | 4 | True |
