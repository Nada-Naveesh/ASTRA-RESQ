from __future__ import annotations

import math
from typing import Any

import networkx as nx
import numpy as np

from app.models.schemas import EmergencyZone, FloodPolygon, MapNode, RoadEdge, ScenarioConfig


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, a)))


def polygon_area_km2(coords_lng_lat: list[list[float]]) -> float:
    """Compute approximate planar area (km^2) via equirectangular projection."""
    if len(coords_lng_lat) < 3:
        return 0.0
    mean_lat = sum(c[1] for c in coords_lng_lat) / len(coords_lng_lat)
    cos_lat = math.cos(math.radians(mean_lat))
    pts = [(c[0] * 111.32 * cos_lat, c[1] * 110.574) for c in coords_lng_lat]
    area = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        area += x1 * y2 - x2 * y1
    return abs(area) * 0.5


def point_in_polygon(lng: float, lat: float, poly: list[list[float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i][0], poly[i][1]
        xj, yj = poly[j][0], poly[j][1]
        intersects = ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) + 1e-12) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


def sample_segment_flood_overlap(
    n1: MapNode, n2: MapNode, active_polygons: list[FloodPolygon], samples: int = 11
) -> float:
    if not active_polygons:
        return 0.0
    hits = 0
    for k in range(samples):
        t = k / max(1, samples - 1)
        lng = n1.lng + (n2.lng - n1.lng) * t
        lat = n1.lat + (n2.lat - n1.lat) * t
        if any(point_in_polygon(lng, lat, fp.coordinates) for fp in active_polygons):
            hits += 1
    return round(hits / samples, 3)


def active_flood_polygons(scenario: ScenarioConfig) -> list[FloodPolygon]:
    return [fp for fp in scenario.flood_polygons if fp.stage <= scenario.flood_stage]


# Pregnolato et al. (2017) vehicle-specific depth passability thresholds (meters)
VEHICLE_DEPTH_CUTOFF_M: dict[str, float] = {
    "medical_unit": 0.35,   # ambulance-safe threshold
    "supply_unit": 0.45,    # heavy relief truck threshold
    "rescue_team": 0.55,    # high-clearance rescue vehicle
    "boat": 10.0,           # watercraft unaffected by standing depth
}


def pregnolato_speed_kmh(depth_m: float, base_speed_kmh: float) -> float:
    """Pregnolato et al. (2017) depth–disruption function:
    v(d) = 0.0009*d^2 - 0.5529*d + 86.9448 [km/h, d in cm], scaled to road base speed.
    """
    if depth_m <= 0.01:
        return base_speed_kmh
    d_cm = min(30.0, depth_m * 100.0)
    v_curve = 0.0009 * (d_cm ** 2) - 0.5529 * d_cm + 86.9448
    ratio = max(0.18, min(1.0, v_curve / 86.9448))
    return max(5.0, base_speed_kmh * ratio)


def _edge_flood_depth_m(
    n1: MapNode, n2: MapNode, active_polygons: list[FloodPolygon], edge: RoadEdge
) -> float:
    """Estimate maximum water depth along a road link from intersecting flood polygons."""
    if not active_polygons:
        return 0.0
    max_depth = 0.0
    for k in range(7):
        t = k / 6.0
        lng = n1.lng + (n2.lng - n1.lng) * t
        lat = n1.lat + (n2.lat - n1.lat) * t
        for fp in active_polygons:
            if point_in_polygon(lng, lat, fp.coordinates):
                # Calibrate estimated road-crown depth relative to basin trough
                if edge.road_type in ("flyover", "highway"):
                    elev_factor = 0.16
                elif edge.is_bridge or edge.road_type == "arterial":
                    elev_factor = 0.24
                elif edge.road_type in ("secondary", "ring_road"):
                    elev_factor = 0.34
                else:
                    elev_factor = 0.60
                max_depth = max(max_depth, fp.depth_m_est * elev_factor)
    # Mild surface depth cue when road is explicitly labeled flood_adjacent
    if max_depth == 0.0 and edge.status == "flood_adjacent":
        max_depth = 0.16 if not edge.is_bridge else 0.10
    return round(max_depth, 3)


def build_road_graph(
    scenario: ScenarioConfig,
    include_blocked: bool = False,
    resource_type: str | None = None,
    use_depth_physics: bool = False,
) -> nx.Graph:
    """Build weighted NetworkX graph from active scenario roads.

    When use_depth_physics=True and resource_type is provided, applies Pregnolato et al. (2017)
    depth-disruption speed reduction and vehicle-specific passability cutoffs.
    """
    g = nx.Graph()
    node_map = {n.id: n for n in scenario.nodes}
    active_polys = active_flood_polygons(scenario) if use_depth_physics else []
    for n in scenario.nodes:
        g.add_node(n.id, data=n)

    status_speed_multiplier = {
        "open": 1.0,
        "congested": 0.62,
        "flood_adjacent": 0.50,
        "blocked": 0.0,
    }
    cutoff_m = VEHICLE_DEPTH_CUTOFF_M.get(resource_type or "", 10.0) if (use_depth_physics and resource_type) else 10.0

    for e in scenario.edges:
        if e.status == "blocked" and not include_blocked:
            continue
        if e.source not in node_map or e.target not in node_map:
            continue
        n1, n2 = node_map[e.source], node_map[e.target]
        depth_m = _edge_flood_depth_m(n1, n2, active_polys, e) if use_depth_physics else 0.0

        # Boats can traverse flooded river channels & submerged segments; road vehicles obey cutoff
        if use_depth_physics and resource_type and resource_type != "boat" and depth_m > cutoff_m and not include_blocked:
            continue

        mult = status_speed_multiplier.get(e.status, 1.0)
        if use_depth_physics and resource_type != "boat" and depth_m > 0.01 and mult > 0:
            phys_speed = pregnolato_speed_kmh(depth_m, e.base_speed_kmh)
            eff_speed = max(5.0, min(e.base_speed_kmh * mult, phys_speed))
        else:
            eff_speed = max(5.0, e.base_speed_kmh * mult) if mult > 0 else 1.0

        travel_min = (e.distance_km / eff_speed) * 60.0 if mult > 0 else 1e6
        edge_risk = min(1.0, e.risk_factor + (0.25 if e.status == "flood_adjacent" else 0.0) + (0.12 if e.status == "congested" else 0.0))
        if resource_type == "boat" and depth_m > 0.15:
            edge_risk = max(0.08, edge_risk * 0.72)
        g.add_edge(
            e.source,
            e.target,
            id=e.id,
            name=e.name,
            distance_km=e.distance_km,
            travel_min=travel_min,
            risk_factor=edge_risk,
            status=e.status,
            is_bridge=e.is_bridge,
            est_depth_m=depth_m,
        )
    return g


def shortest_route(
    g: nx.Graph,
    node_map: dict[str, MapNode],
    source_id: str,
    target_id: str,
    speed_factor: float = 1.0,
) -> dict[str, Any] | None:
    if source_id not in g or target_id not in g:
        return None
    try:
        path = nx.shortest_path(g, source_id, target_id, weight="travel_min")
    except (nx.NetworkXNoPath, nx.NodeNotFound):
        return None
    dist = 0.0
    tmin = 0.0
    risk_acc = 0.0
    edge_ids: list[str] = []
    edge_names: list[str] = []
    for u, v in zip(path[:-1], path[1:]):
        d = g.get_edge_data(u, v)
        dist += float(d["distance_km"])
        tmin += float(d["travel_min"]) / max(0.3, speed_factor)
        risk_acc += float(d["risk_factor"])
        edge_ids.append(d["id"])
        edge_names.append(d["name"])
    avg_risk = risk_acc / max(1, len(edge_ids))
    coords = [[node_map[nid].lat, node_map[nid].lng] for nid in path if nid in node_map]
    return {
        "node_ids": path,
        "edge_ids": edge_ids,
        "edge_names": edge_names,
        "coords": coords,
        "distance_km": round(dist, 2),
        "travel_time_min": round(tmin, 1),
        "risk_score": round(min(1.0, avg_risk), 3),
    }


def _otsu_threshold(values: np.ndarray) -> float:
    hist, edges = np.histogram(values.ravel(), bins=64)
    centers = (edges[:-1] + edges[1:]) * 0.5
    total = hist.sum()
    if total == 0:
        return float(np.median(values))
    sum_total = float(np.dot(hist, centers))
    sum_bg = 0.0
    w_bg = 0.0
    best_var = -1.0
    best_thresh = float(np.median(values))
    for h, c in zip(hist, centers):
        w_bg += float(h)
        if w_bg == 0:
            continue
        w_fg = float(total) - w_bg
        if w_fg == 0:
            break
        sum_bg += float(h) * float(c)
        m_bg = sum_bg / w_bg
        m_fg = (sum_total - sum_bg) / w_fg
        var_between = w_bg * w_fg * (m_bg - m_fg) ** 2
        if var_between > best_var:
            best_var = var_between
            best_thresh = float(c)
    return best_thresh


def run_sar_change_detection(scenario: ScenarioConfig) -> dict[str, Any]:
    """Generate a controlled synthetic Sentinel-1 VV backscatter pair & run Otsu change detection.

    NOTE: Explicitly labeled as a SIMULATED DEMONSTRATION RASTER — no live satellite imagery claimed.
    Metrics (IoU, precision, recall) compare the thresholded mask against the active scenario polygons.
    """
    south, west, north, east = scenario.bbox
    grid_n = 48
    lats = np.linspace(north, south, grid_n)  # top-to-bottom image rows
    lngs = np.linspace(west, east, grid_n)
    active_polys = active_flood_polygons(scenario)

    ref_mask = np.zeros((grid_n, grid_n), dtype=np.uint8)
    for r, lat in enumerate(lats):
        for c, lng in enumerate(lngs):
            if any(point_in_polygon(float(lng), float(lat), fp.coordinates) for fp in active_polys):
                ref_mask[r, c] = 1

    # Seed deterministically per scenario & flood stage so outputs are reproducible
    seed = sum(ord(ch) for ch in scenario.id) + scenario.flood_stage * 97
    rng = np.random.default_rng(seed)

    # Typical C-band VV backscatter (dB): land ~ -11 dB, flooded smooth water ~ -20 dB
    pre_vv = rng.normal(loc=-10.8, scale=1.9, size=(grid_n, grid_n))
    # Persistent river channel baseline (slightly darker)
    river_seed_mask = (ref_mask == 1) & (rng.random((grid_n, grid_n)) < 0.14)
    pre_vv[river_seed_mask] -= 4.0

    post_vv = pre_vv.copy() + rng.normal(loc=0.0, scale=0.85, size=(grid_n, grid_n))
    # Strong drop in specular flood zones + mild urban double-bounce ambiguity near edges
    post_vv[ref_mask == 1] = rng.normal(loc=-19.4, scale=2.1, size=int(ref_mask.sum()))
    # Speckle / false-positive pockets on wet ground
    ambiguous = (ref_mask == 0) & (rng.random((grid_n, grid_n)) < 0.035)
    post_vv[ambiguous] -= 7.2

    # Log-ratio / dB difference change map (negative drop indicates new open water)
    diff_db = post_vv - pre_vv
    # Combine backscatter drop with post-event darkness for simple SAR thresholding
    water_score = -0.6 * diff_db - 0.4 * (post_vv + 12.0)
    thresh = _otsu_threshold(water_score)
    pred_mask = (water_score >= thresh).astype(np.uint8)

    tp = int(np.sum((pred_mask == 1) & (ref_mask == 1)))
    fp = int(np.sum((pred_mask == 1) & (ref_mask == 0)))
    fn = int(np.sum((pred_mask == 0) & (ref_mask == 1)))
    iou = tp / max(1, tp + fp + fn)
    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = 2 * precision * recall / max(1e-9, precision + recall)

    total_bbox_km2 = haversine_km(south, west, south, east) * haversine_km(south, west, north, west)
    detected_area_km2 = total_bbox_km2 * (float(pred_mask.sum()) / (grid_n * grid_n))
    polygon_area_total = sum(polygon_area_km2(p.coordinates) for p in active_polys)

    return {
        "scenario_id": scenario.id,
        "flood_stage": scenario.flood_stage,
        "provenance": "SIMULATED",
        "disclaimer": (
            "Synthetic C-band VV backscatter demonstration raster derived from scenario flood polygons. "
            "Not a live Sentinel-1 acquisition. Metrics reflect threshold recovery on controlled demo data."
        ),
        "method": "Sentinel-1 VV Log-Ratio Change Detection + Otsu Adaptive Thresholding",
        "grid_size": grid_n,
        "threshold_score": round(float(thresh), 3),
        "mean_pre_db": round(float(np.mean(pre_vv)), 2),
        "mean_post_db": round(float(np.mean(post_vv)), 2),
        "mean_flood_drop_db": round(float(np.mean(diff_db[ref_mask == 1])) if ref_mask.sum() else 0.0, 2),
        "detected_area_km2": round(detected_area_km2, 2),
        "polygon_area_km2": round(polygon_area_total, 2),
        "metrics_vs_reference_mask": {
            "iou": round(float(iou), 3),
            "precision": round(float(precision), 3),
            "recall": round(float(recall), 3),
            "f1": round(float(f1), 3),
        },
        "pre_vv": np.round(pre_vv, 2).tolist(),
        "post_vv": np.round(post_vv, 2).tolist(),
        "pred_mask": pred_mask.tolist(),
        "ref_mask": ref_mask.tolist(),
        "active_polygons": [
            {
                "id": p.id,
                "name": p.name,
                "severity": p.severity,
                "stage": p.stage,
                "area_km2": round(polygon_area_km2(p.coordinates), 2),
                "depth_m_est": p.depth_m_est,
                "confidence": p.confidence,
                "provenance": p.provenance,
            }
            for p in active_polys
        ],
    }


def compute_impact_assessment(scenario: ScenarioConfig) -> dict[str, Any]:
    """Compute geospatial impact summary, road flood overlap, and facility accessibility."""
    node_map = {n.id: n for n in scenario.nodes}
    active_polys = active_flood_polygons(scenario)
    g = build_road_graph(scenario, include_blocked=False)

    # Recompute geometric overlap with active flood polygons
    intersecting_roads = []
    blocked_roads = []
    for e in scenario.edges:
        n1, n2 = node_map.get(e.source), node_map.get(e.target)
        geo_overlap = sample_segment_flood_overlap(n1, n2, active_polys) if (n1 and n2) else 0.0
        eff_overlap = max(e.flood_overlap_ratio, geo_overlap)
        if e.status == "blocked":
            blocked_roads.append(
                {
                    "id": e.id,
                    "name": e.name,
                    "is_bridge": e.is_bridge,
                    "note": e.status_note or "Blocked (user/field report)",
                    "provenance": e.provenance,
                }
            )
        if eff_overlap >= 0.12 or e.status == "flood_adjacent":
            intersecting_roads.append(
                {
                    "id": e.id,
                    "name": e.name,
                    "status": e.status,
                    "overlap_pct": round(eff_overlap * 100, 1),
                    "is_bridge": e.is_bridge,
                    "risk_factor": e.risk_factor,
                    "caution": "SAR overlap indicates inundation proximity; requires field verification to confirm blockage.",
                }
            )

    hospitals = [n for n in scenario.nodes if n.node_type == "hospital"]
    shelters = [n for n in scenario.nodes if n.node_type == "shelter"]
    lam = scenario.uncertainty_lambda

    zone_impacts = []
    total_pop = 0
    total_exposed = 0
    total_base_demand = 0
    total_eff_demand = 0
    isolated_count = 0

    for z in scenario.zones:
        exposed = int(round(z.base_population * z.exposed_ratio))
        eff_demand = int(round(z.base_demand * (1.0 + lam * z.uncertainty)))
        total_pop += z.base_population
        total_exposed += exposed
        total_base_demand += z.base_demand
        total_eff_demand += eff_demand

        hosp_times = [
            r["travel_time_min"]
            for h in hospitals
            if (r := shortest_route(g, node_map, z.node_id, h.id)) is not None
        ]
        shlt_times = [
            r["travel_time_min"]
            for s in shelters
            if (r := shortest_route(g, node_map, z.node_id, s.id)) is not None
        ]
        base_times = [
            r["travel_time_min"]
            for b in scenario.nodes
            if b.node_type == "base" and (r := shortest_route(g, node_map, b.id, z.node_id)) is not None
        ]
        is_isolated = len(base_times) == 0
        if is_isolated:
            isolated_count += 1

        zone_impacts.append(
            {
                "zone_id": z.id,
                "zone_name": z.name,
                "severity": z.severity,
                "priority": z.priority,
                "terrain": z.terrain,
                "population": z.base_population,
                "estimated_exposed_population": exposed,
                "vulnerable_population_est": int(round(exposed * z.vulnerable_ratio)),
                "base_demand": z.base_demand,
                "uncertainty": z.uncertainty,
                "uncertainty_buffer": eff_demand - z.base_demand,
                "effective_demand": eff_demand,
                "isolation_index": z.isolation_index,
                "nearest_hospital_min": round(min(hosp_times), 1) if hosp_times else None,
                "nearest_shelter_min": round(min(shlt_times), 1) if shlt_times else None,
                "nearest_base_min": round(min(base_times), 1) if base_times else None,
                "road_access_status": "isolated" if is_isolated else ("strained" if min(base_times) > 15 else "accessible"),
                "field_report": z.field_report,
                "provenance": z.provenance,
            }
        )

    flood_area_km2 = round(sum(polygon_area_km2(p.coordinates) for p in active_polys), 2)
    avg_uncertainty = round(sum(z.uncertainty for z in scenario.zones) / max(1, len(scenario.zones)), 3)

    return {
        "scenario_id": scenario.id,
        "flood_stage": scenario.flood_stage,
        "flood_area_km2": flood_area_km2,
        "active_polygon_count": len(active_polys),
        "total_population_in_zones": total_pop,
        "estimated_exposed_population": total_exposed,
        "total_base_demand": total_base_demand,
        "total_effective_demand": total_eff_demand,
        "avg_uncertainty": avg_uncertainty,
        "blocked_road_count": len(blocked_roads),
        "flood_adjacent_road_count": len(intersecting_roads),
        "isolated_zone_count": isolated_count,
        "hospital_count": len(hospitals),
        "shelter_count": len(shelters),
        "available_resources": sum(1 for r in scenario.resources if r.available),
        "total_resources": len(scenario.resources),
        "total_resource_capacity": sum(r.capacity for r in scenario.resources if r.available),
        "blocked_roads": blocked_roads,
        "intersecting_roads": sorted(intersecting_roads, key=lambda x: -x["overlap_pct"]),
        "zone_impacts": sorted(zone_impacts, key=lambda x: (-x["priority"], -x["effective_demand"])),
        "assumptions": [
            "Exposed population estimates are derived from simulated zone populations × active exposed ratios.",
            "Uncertainty-adjusted demand uses d_eff = d_base × (1 + λ × u_zone) with λ = " + f"{lam:.2f}.",
            "Travel times adjust base arterial speeds by road status (congested: 0.62×, flood-adjacent: 0.50×, blocked: impassable).",
            "Flood-polygon road overlap flags caution only; a road is treated as impassable only when explicitly marked blocked.",
        ],
    }
