import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { IndiaRegionSlot } from '../types/astra';

interface Props {
  regions: IndiaRegionSlot[];
  indiaOutline: [number, number][];
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
  height?: string;
}

export const IndiaOverviewMap: React.FC<Props> = ({
  regions,
  indiaOutline,
  activeScenarioId,
  onSelectScenario,
  height = '420px',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [21.5, 81.2],
      zoom: 5,
      minZoom: 4,
      maxZoom: 8,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    if (indiaOutline.length > 0) {
      L.polyline(indiaOutline, {
        color: '#38bdf8',
        weight: 1.4,
        opacity: 0.45,
        dashArray: '4 4',
      }).addTo(group);
    }

    regions.forEach((r) => {
      const isActive = r.id === activeScenarioId;
      const isDemo = r.has_full_scenario;
      const color = isActive ? '#38bdf8' : isDemo ? '#10b981' : '#64748b';

      if (isActive) {
        L.circleMarker([r.lat, r.lng], {
          radius: 18,
          color: '#38bdf8',
          weight: 1.5,
          fillColor: '#38bdf8',
          fillOpacity: 0.16,
        }).addTo(group);
      }

      const marker = L.circleMarker([r.lat, r.lng], {
        radius: isDemo ? (isActive ? 9 : 7) : 5,
        color: '#070d18',
        weight: 2,
        fillColor: color,
        fillOpacity: isDemo ? 0.95 : 0.75,
      });

      marker.bindTooltip(
        `<div style="line-height:1.35">
          <div style="font-weight:600;color:${isDemo ? '#f8fafc' : '#cbd5e1'}">${r.city}, ${r.state}</div>
          <div style="font-size:10px;color:#94a3b8">${r.hazard_type}</div>
          <div style="font-size:10px;color:${isDemo ? '#38bdf8' : '#64748b'};margin-top:2px">
            ${isDemo ? 'Click to load full demo scenario' : 'Configuration slot (extensible)'}
          </div>
        </div>`,
        { className: 'astra-tooltip', direction: 'top', offset: [0, -8] }
      );

      if (isDemo) {
        marker.on('click', () => onSelectScenario(r.id));
      }
      marker.addTo(group);

      if (isDemo) {
        const label = L.marker([r.lat, r.lng], {
          interactive: false,
          icon: L.divIcon({
            className: 'bg-transparent border-0',
            html: `<div style="transform:translate(12px,-8px);white-space:nowrap;font-size:10px;font-weight:600;color:${
              isActive ? '#7dd3fc' : '#e2e8f0'
            };text-shadow:0 1px 4px #000">${r.city.split(' ')[0]}</div>`,
          }),
        });
        label.addTo(group);
      }
    });
  }, [regions, indiaOutline, activeScenarioId, onSelectScenario]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-[#1e3252]" style={{ height }}>
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute bottom-3 left-3 z-[400] bg-[#0b1526]/90 backdrop-blur border border-[#1e3252] rounded-md px-3 py-2 text-[10px] space-y-1 text-slate-300">
        <div className="font-semibold uppercase tracking-wider text-slate-400">India Regional Nodes</div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 ring-2 ring-sky-400/30" /> Active Demo Scenario
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Loaded Demo Region (Click)
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-slate-500" /> Extensible Config Slot
        </div>
      </div>
    </div>
  );
};
