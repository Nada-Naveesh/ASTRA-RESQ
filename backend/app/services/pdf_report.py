from __future__ import annotations

import io
from datetime import datetime, timezone
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.models.schemas import OptimizationResult, ReplayDiff, ReplayEvent, ScenarioConfig


def generate_pdf_report(
    scenario: ScenarioConfig,
    impact: dict[str, Any],
    latest_run: OptimizationResult,
    initial_run: OptimizationResult | None = None,
    diff: ReplayDiff | None = None,
    events: list[ReplayEvent] | None = None,
) -> bytes:
    """Build a structured, professional ASTRA-RESQ decision-support PDF report."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"ASTRA-RESQ Report — {scenario.short_name}",
    )

    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0B1628")
    cyan = colors.HexColor("#0284C7")
    slate = colors.HexColor("#334155")
    light_bg = colors.HexColor("#F1F5F9")
    border_col = colors.HexColor("#CBD5E1")

    title_style = ParagraphStyle(
        "AstraTitle", parent=styles["Heading1"], fontSize=20, textColor=navy, spaceAfter=2, leading=24
    )
    subtitle_style = ParagraphStyle(
        "AstraSub", parent=styles["Normal"], fontSize=9.5, textColor=cyan, spaceAfter=6
    )
    h2_style = ParagraphStyle(
        "AstraH2", parent=styles["Heading2"], fontSize=12.5, textColor=navy, spaceBefore=12, spaceAfter=5
    )
    body_style = ParagraphStyle(
        "AstraBody", parent=styles["Normal"], fontSize=8.7, textColor=slate, leading=12, spaceAfter=4
    )
    small_style = ParagraphStyle(
        "AstraSmall", parent=styles["Normal"], fontSize=7.5, textColor=colors.HexColor("#64748B"), leading=10
    )

    story: list[Any] = []
    gen_ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story.append(Paragraph("ASTRA-RESQ — Decision-Support Brief", title_style))
    story.append(Paragraph("Adaptive Satellite-based Tactical Response & Allocation | From Satellite Intelligence to Life-Saving Decisions", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=cyan, spaceAfter=6))

    meta_rows = [
        ["Scenario", scenario.name, "Generated", gen_ts],
        ["Region / State", f"{scenario.district}, {scenario.state}", "Flood Stage", f"Stage {scenario.flood_stage}"],
        ["Mode", "Hackathon Demo Mode (Simulated Layers)", "Selected Solver", latest_run.selected_solver],
        ["Run ID / Tag", f"{latest_run.run_id} ({latest_run.tag})", "Blocked Roads", str(len(latest_run.blocked_edges))],
    ]
    meta_tbl = Table(meta_rows, colWidths=[28 * mm, 64 * mm, 28 * mm, 58 * mm])
    meta_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), light_bg),
                ("BACKGROUND", (2, 0), (2, -1), light_bg),
                ("GRID", (0, 0), (-1, -1), 0.5, border_col),
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("TEXTCOLOR", (0, 0), (-1, -1), navy),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(meta_tbl)
    story.append(Spacer(1, 6))

    # Executive Summary
    story.append(Paragraph("1. Executive Summary", h2_style))
    story.append(Paragraph(latest_run.executive_summary, body_style))

    # Impact Summary
    story.append(Paragraph("2. Flood Impact & Exposure Snapshot (Estimated / Simulated)", h2_style))
    imp_rows = [
        ["Flood Area (km²)", "Exposed Pop. (est.)", "Total Base Demand", "Uncertainty-Adj. Demand", "Avg Uncertainty", "Isolated Zones"],
        [
            f"{impact['flood_area_km2']:.2f}",
            f"{impact['estimated_exposed_population']:,}",
            str(impact["total_base_demand"]),
            str(impact["total_effective_demand"]),
            f"{int(impact['avg_uncertainty'] * 100)}%",
            str(impact["isolated_zone_count"]),
        ],
    ]
    imp_tbl = Table(imp_rows, colWidths=[29 * mm, 32 * mm, 29 * mm, 38 * mm, 25 * mm, 25 * mm])
    imp_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                ("GRID", (0, 0), (-1, -1), 0.5, border_col),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(imp_tbl)

    # Current Resource Allocation
    story.append(Paragraph("3. Active Resource Allocation Plan", h2_style))
    a_rows = [["Unit ID", "Resource", "Type", "Assigned Zone", "ETA (min)", "Dist (km)", "Status"]]
    for a in latest_run.assignments:
        a_rows.append([
            a.resource_id,
            a.resource_name[:26],
            a.resource_type.replace("_", " ").title(),
            a.zone_name[:22],
            f"{a.travel_time_min:.1f}",
            f"{a.distance_km:.1f}",
            a.feasibility_status.title(),
        ])
    if len(a_rows) == 1:
        a_rows.append(["—", "No feasible assignments", "—", "—", "—", "—", "Alert"])
    a_tbl = Table(a_rows, colWidths=[15 * mm, 44 * mm, 26 * mm, 40 * mm, 17 * mm, 17 * mm, 19 * mm])
    a_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), cyan),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.6),
                ("GRID", (0, 0), (-1, -1), 0.4, border_col),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, light_bg]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ]
        )
    )
    story.append(a_tbl)

    # Zone-wise Coverage
    story.append(Paragraph("4. Zone-wise Coverage & Unmet Demand", h2_style))
    z_rows = [["Zone", "Prio", "Base", "Adj. Demand", "Allocated", "Unmet", "Coverage", "Status"]]
    for z in latest_run.zone_results:
        z_rows.append([
            z.zone_name[:28],
            f"P{z.priority}",
            str(z.base_demand),
            str(z.effective_demand),
            str(z.allocated_capacity),
            str(z.unmet_demand),
            f"{z.coverage_pct:.1f}%",
            z.status.replace("_", " ").title(),
        ])
    z_tbl = Table(z_rows, colWidths=[50 * mm, 14 * mm, 16 * mm, 22 * mm, 19 * mm, 16 * mm, 19 * mm, 22 * mm])
    z_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                ("GRID", (0, 0), (-1, -1), 0.4, border_col),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, light_bg]),
                ("ALIGN", (1, 1), (6, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ]
        )
    )
    story.append(z_tbl)

    # Quantum vs Classical Benchmark
    story.append(Paragraph("5. Hybrid Quantum-Classical Solver Comparison", h2_style))
    s_rows = [["Solver", "Objective J", "Coverage", "Unmet", "Avg ETA", "Fairness (Jain)", "Feasible", "Runtime (ms)"]]
    if latest_run.quantum_metrics:
        qm = latest_run.quantum_metrics
        s_rows.append([
            qm.solver_name[:26], f"{qm.objective_value:.3f}", f"{qm.coverage_pct:.1f}%",
            str(qm.unmet_demand), f"{qm.avg_response_time_min:.1f}m", f"{qm.jains_fairness_index:.3f}",
            "Yes" if qm.feasible else "No", f"{qm.runtime_ms:.1f}",
        ])
    cm = latest_run.classical_metrics
    s_rows.append([
        cm.solver_name[:26], f"{cm.objective_value:.3f}", f"{cm.coverage_pct:.1f}%",
        str(cm.unmet_demand), f"{cm.avg_response_time_min:.1f}m", f"{cm.jains_fairness_index:.3f}",
        "Yes" if cm.feasible else "No", f"{cm.runtime_ms:.1f}",
    ])
    s_tbl = Table(s_rows, colWidths=[45 * mm, 20 * mm, 19 * mm, 15 * mm, 17 * mm, 24 * mm, 17 * mm, 21 * mm])
    s_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), cyan),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.4),
                ("GRID", (0, 0), (-1, -1), 0.4, border_col),
                ("ALIGN", (1, 1), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ]
        )
    )
    story.append(s_tbl)
    if latest_run.qaoa_details:
        qd = latest_run.qaoa_details
        story.append(
            Paragraph(
                f"QAOA Config: {qd.num_qubits} active qubits (pruned from {qd.num_full_variables} vars), "
                f"p={qd.qaoa_layers} layers, depth={qd.circuit_depth}, shots={qd.shots}, "
                f"adaptive penalty={qd.penalty_scale:.2f}, warm-started={'Yes' if qd.warm_started else 'No'}, "
                f"best bitstring={qd.best_bitstring}, feasibility rate={qd.feasibility_rate_pct:.1f}%. "
                f"Weights: α={latest_run.weights.alpha_time}, β={latest_run.weights.beta_unmet}, "
                f"γ={latest_run.weights.gamma_risk}, δ={latest_run.weights.delta_fairness}, "
                f"λ_unc={latest_run.weights.uncertainty_lambda}, λ_churn={latest_run.weights.churn_penalty}, "
                f"Pregnolato physics={'On' if latest_run.weights.use_depth_physics else 'Off'}. "
                "Simulator only (AerSimulator) — no quantum advantage claimed.",
                small_style,
            )
        )

    # Resilience Replay Diff
    if diff is not None:
        story.append(Paragraph("6. Resilience Replay: Change Analysis", h2_style))
        delta_txt = (
            f"Coverage Δ: {diff.metric_deltas.get('coverage_pct', 0):+.1f}% | "
            f"Unmet Demand Δ: {diff.metric_deltas.get('unmet_demand', 0):+.0f} | "
            f"Avg ETA Δ: {diff.metric_deltas.get('avg_response_time_min', 0):+.1f} min | "
            f"Fairness Δ: {diff.metric_deltas.get('jains_fairness_index', 0):+.3f}"
        )
        story.append(Paragraph(delta_txt, body_style))
        for exp in diff.explanations[:8]:
            story.append(Paragraph(f"• {exp}", body_style))

    # Data Sources & Provenance
    story.append(Paragraph("7. Data Sources & Provenance", h2_style))
    d_rows = [["Category", "Dataset", "Provenance", "Reliability", "Status"]]
    for ds in scenario.datasets:
        d_rows.append([
            ds.category,
            ds.dataset_name[:36],
            ds.provenance,
            f"{int(ds.reliability_score * 100)}%",
            ds.processing_status[:34],
        ])
    d_tbl = Table(d_rows, colWidths=[28 * mm, 58 * mm, 24 * mm, 20 * mm, 48 * mm])
    d_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.2),
                ("GRID", (0, 0), (-1, -1), 0.4, border_col),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, light_bg]),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(d_tbl)

    # Assumptions & Limitations
    story.append(Paragraph("8. Assumptions, Limitations & Disclaimer", h2_style))
    for item in latest_run.assumptions:
        story.append(Paragraph(f"• {item}", small_style))
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            "IMPORTANT: ASTRA-RESQ is an academic/hackathon decision-support prototype. "
            "It does NOT connect to live emergency services, NDMA/SDMA systems, or active Sentinel-1 satellite passes. "
            "All decisions require verification by official disaster management authorities. "
            "Turning disaster intelligence into better-informed decisions that can help save lives.",
            small_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
