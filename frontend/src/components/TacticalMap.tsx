import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { AssignmentItem, RoadEdge, ScenarioConfig } from '../types/astra';

export interface MapLayerVisibility {
  flood: boolean;
  roads: boolean;
  routes: boolean;
  facilities: boolean;
  zones: boolean;
  previousRoutes: boolean;
}

interface Props {
  scenario: ScenarioConfig;
  assignments?: AssignmentItem[];
  previousAssignments?: AssignmentItem[];
  layers: MapLayerVisibility;
  height?: string;
  interactiveRoadToggle?: boolean;
  onRoadClick?: (edge: RoadEdge) => void;
  onZoneClick?: (zoneId: string) => void;
  selectedEdgeId?: string | null;
}

const ROAD_COLORS: Record<string, string> = {
  open: '#334155',
  congested: '#f59e0b',
  flood_adjacent: '#fb923c',
  blocked: '#f43f5e',
};

const ROUTE_PALETTE = ['#38bdf8', '#22d3ee', '#34d399', '#a78bfa', '#fbbf24', '#60a5fa'];

export const TacticalMap: React.FC<Props> = ({
  scenario,
  assignments = [],
  previousAssignments = [],
  layers,
  height = '500px',
  interactiveRoadToggle = false,
  onRoadClick,
  onZoneClick,
  selectedEdgeId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const lastScenarioRef = useRef<string>('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [scenario.center.lat, scenario.center.lng],
      zoom: scenario.zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    lastScenarioRef.current = scenario.id;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastScenarioRef.current !== scenario.id) {
      map.setView([scenario.center.lat, scenario.center.lng], scenario.zoom, { animate: true });
      lastScenarioRef.current = scenario.id;
    }
  }, [scenario.id, scenario.center.lat, scenario.center.lng, scenario.zoom]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    const nodeMap = new Map(scenario.nodes.map((n) => [n.id, n]));

    // 1. Flood polygons
    if (layers.flood) {
      scenario.flood_polygons
        .filter((fp) => fp.stage <= scenario.flood_stage)
        .forEach((fp) => {
          const latlngs = fp.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]);
          const col =
            fp.severity === 'critical' ? '#0284c7' : fp.severity === 'severe' ? '#0ea5e9' : '#38bdf8';
          const fillOp = fp.severity === 'critical' ? 0.34 : fp.severity === 'severe' ? 0.25 : 0.18;
          const poly = L.polygon(latlngs, {
            color: col,
            weight: 1.5,
            dashArray: fp.stage > 1 ? '6 4' : undefined,
            fillColor: col,
            fillOpacity: fillOp,
          });
          poly.bindTooltip(
            `<div><b>${fp.name}</b><br/>Stage ${fp.stage} • ${fp.severity.toUpperCase()}<br/>Est. depth: ${fp.depth_m_est} m • Conf: ${Math.round(
              fp.confidence * 100
            )}%<br/><span style="color:#fbbf24">SIMULATED POLYGON</span></div>`,
            { className: 'astra-tooltip', sticky: true }
          );
          poly.addTo(group);
        });
    }

    // 2. Road network
    if (layers.roads) {
      scenario.edges.forEach((e) => {
        const n1 = nodeMap.get(e.source);
        const n2 = nodeMap.get(e.target);
        if (!n1 || !n2) return;
        const isSelected = selectedEdgeId === e.id;
        const color = ROAD_COLORS[e.status] || '#475569';
        const line = L.polyline(
          [
            [n1.lat, n1.lng],
            [n2.lat, n2.lng],
          ],
          {
            color: isSelected ? '#ffffff' : color,
            weight: e.status === 'blocked' ? 5 : isSelected ? 4.5 : e.is_bridge ? 3.2 : 2.3,
            opacity: e.status === 'open' ? 0.72 : 0.92,
            dashArray: e.status === 'blocked' ? '6 6' : e.road_type === 'river_channel' ? '3 5' : undefined,
          }
        );
        line.bindTooltip(
          `<div><b>${e.name}</b> (${e.id})${e.is_bridge ? ' • Bridge/Causeway' : ''}<br/>
          Status: <b style="color:${color}">${e.status.replace('_', ' ').toUpperCase()}</b> • ${e.distance_km} km<br/>
          Flood overlap: ${Math.round(e.flood_overlap_ratio * 100)}% • Risk: ${e.risk_factor.toFixed(2)}
          ${interactiveRoadToggle ? `<br/><span style="color:#38bdf8">Click to ${e.status === 'blocked' ? 'RESTORE' : 'BLOCK'} corridor</span>` : ''}</div>`,
          { className: 'astra-tooltip', sticky: true }
        );
        if (onRoadClick) {
          line.on('click', () => onRoadClick(e));
        }
        line.addTo(group);

        if (e.status === 'blocked') {
          const midLat = (n1.lat + n2.lat) / 2;
          const midLng = (n1.lng + n2.lng) / 2;
          L.marker([midLat, midLng], {
            interactive: false,
            icon: L.divIcon({
              className: 'bg-transparent border-0',
              html: `<div style="width:18px;height:18px;margin-left:-9px;margin-top:-9px;border-radius:999px;background:#e11d48;color:white;border:2px solid #070d18;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 0 10px rgba(244,63,94,0.8)">✕</div>`,
            }),
          }).addTo(group);
        }
      });
    }

    // 3. Previous assignment routes (dashed faded overlay for Resilience Replay diff)
    if (layers.previousRoutes && previousAssignments.length > 0) {
      previousAssignments.forEach((a) => {
        if (a.route_coords.length < 2) return;
        const pLine = L.polyline(a.route_coords, {
          color: '#f59e0b',
          weight: 2.5,
          opacity: 0.5,
          dashArray: '5 7',
        });
        pLine.bindTooltip(
          `<div><b>Previous Plan:</b> ${a.resource_id} → ${a.zone_name}<br/>ETA ${a.travel_time_min} min</div>`,
          { className: 'astra-tooltip', sticky: true }
        );
        pLine.addTo(group);
      });
    }

    // 4. Active assigned routes
    if (layers.routes && assignments.length > 0) {
      assignments.forEach((a, idx) => {
        if (a.route_coords.length < 2) return;
        const col = ROUTE_PALETTE[idx % ROUTE_PALETTE.length];
        const glow = L.polyline(a.route_coords, {
          color: col,
          weight: 7,
          opacity: 0.16,
        });
        glow.addTo(group);

        const rLine = L.polyline(a.route_coords, {
          color: col,
          weight: 3.2,
          opacity: 0.95,
        });
        rLine.bindTooltip(
          `<div><b>${a.resource_id} (${a.resource_name}) → ${a.zone_name}</b><br/>
          ETA: ${a.travel_time_min} min • ${a.distance_km} km • Risk: ${a.risk_score.toFixed(2)}</div>`,
          { className: 'astra-tooltip', sticky: true }
        );
        rLine.addTo(group);

        // Midpoint unit tag
        const midIdx = Math.floor(a.route_coords.length / 2);
        const [mlat, mlng] = a.route_coords[midIdx];
        L.marker([mlat, mlng], {
          interactive: false,
          icon: L.divIcon({
            className: 'bg-transparent border-0',
            html: `<div style="transform:translate(-50%,-50%);background:#070d18;color:${col};border:1px solid ${col};border-radius:4px;padding:1px 4px;font-size:9px;font-family:monospace;font-weight:700;white-space:nowrap">${a.resource_id}→${a.zone_id}</div>`,
          }),
        }).addTo(group);
      });
    }

    // 5. Facilities (bases, hospitals, shelters)
    if (layers.facilities) {
      scenario.nodes
        .filter((n) => n.node_type !== 'zone' && n.node_type !== 'junction')
        .forEach((n) => {
          const cfg =
            n.node_type === 'base'
              ? { bg: '#0284c7', sym: 'B', label: 'Rescue Base' }
              : n.node_type === 'hospital'
              ? { bg: '#10b981', sym: 'H', label: 'Hospital' }
              : { bg: '#8b5cf6', sym: 'S', label: 'Shelter' };
          const mk = L.marker([n.lat, n.lng], {
            icon: L.divIcon({
              className: 'bg-transparent border-0',
              html: `<div style="width:22px;height:22px;margin-left:-11px;margin-top:-11px;border-radius:5px;background:${cfg.bg};color:white;border:2px solid #070d18;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;box-shadow:0 2px 8px rgba(0,0,0,0.6)">${cfg.sym}</div>`,
            }),
          });
          mk.bindTooltip(
            `<div><b>${n.name}</b><br/>${cfg.label} • Elev: ${n.elevation_m}m${n.capacity ? ` • Cap: ${n.capacity}` : ''}</div>`,
            { className: 'astra-tooltip', direction: 'top', offset: [0, -10] }
          );
          mk.addTo(group);
        });
    }

    // 6. Affected Emergency Zones
    if (layers.zones) {
      scenario.zones.forEach((z) => {
        const col =
          z.severity === 'critical' ? '#f43f5e' : z.severity === 'high' ? '#f59e0b' : '#38bdf8';
        const rad = z.severity === 'critical' ? 12 : z.severity === 'high' ? 10 : 8;
        const c = L.circleMarker([z.lat, z.lng], {
          radius: rad,
          color: '#070d18',
          weight: 2,
          fillColor: col,
          fillOpacity: 0.9,
        });
        c.bindTooltip(
          `<div><b>${z.id}: ${z.name}</b> (P${z.priority})<br/>
          Severity: <b style="color:${col}">${z.severity.toUpperCase()}</b> • Demand: ${z.base_demand}<br/>
          Uncertainty: ${Math.round(z.uncertainty * 100)}% • Isolation: ${z.isolation_index.toFixed(2)}</div>`,
          { className: 'astra-tooltip', direction: 'top', offset: [0, -10] }
        );
        if (onZoneClick) {
          c.on('click', () => onZoneClick(z.id));
        }
        c.addTo(group);

        L.marker([z.lat, z.lng], {
          interactive: false,
          icon: L.divIcon({
            className: 'bg-transparent border-0',
            html: `<div style="transform:translate(13px,-8px);white-space:nowrap;font-size:10px;font-weight:600;color:#f8fafc;text-shadow:0 1px 4px #000">${z.id} ${z.name.split(' ')[0]}</div>`,
          }),
        }).addTo(group);
      });
    }
  }, [scenario, assignments, previousAssignments, layers, interactiveRoadToggle, selectedEdgeId, onRoadClick, onZoneClick]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-[#1e3252]" style={{ height }}>
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute bottom-3 left-3 z-[400] bg-[#0b1526]/92 backdrop-blur border border-[#1e3252] rounded-md px-3 py-2 text-[10px] text-slate-300 max-w-[260px]">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />Critical Zone</div>
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />High Zone</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-sky-500/45 border border-sky-400" />Flood Extent</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-rose-500" />Blocked Road</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sky-600 text-[8px] font-bold text-white flex items-center justify-center">B</span>Base</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-600 text-[8px] font-bold text-white flex items-center justify-center">H</span>Hospital</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-violet-600 text-[8px] font-bold text-white flex items-center justify-center">S</span>Shelter</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-sky-400" />Active Route</div>
        </div>
        {interactiveRoadToggle && (
          <div className="mt-1.5 pt-1.5 border-t border-slate-700/60 text-sky-300 font-medium">
            Tip: Click any road link on the map to block / restore it.
          </div>
        )}
      </div>
    </div>
  );
};
