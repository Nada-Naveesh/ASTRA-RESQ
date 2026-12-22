import React, { useState } from 'react';
import { Layers, MapPin, ShieldAlert } from 'lucide-react';
import { IndiaOverviewMap } from '../components/IndiaOverviewMap';
import { TacticalMap, type MapLayerVisibility } from '../components/TacticalMap';
import { ProvenanceBadge } from '../components/Badge';
import type { IndiaRegionSlot, RoadEdge, ScenarioBundle } from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
  regions: IndiaRegionSlot[];
  indiaOutline: [number, number][];
  onSelectScenario: (id: string) => void;
  onToggleRoad: (edge: RoadEdge) => void;
}

export const IndiaMapView: React.FC<Props> = ({
  bundle,
  regions,
  indiaOutline,
  onSelectScenario,
  onToggleRoad,
}) => {
  const { scenario, latest_run, previous_run } = bundle;
  const [viewMode, setViewMode] = useState<'regional' | 'india'>('regional');
  const [layers, setLayers] = useState<MapLayerVisibility>({
    flood: true,
    roads: true,
    routes: true,
    facilities: true,
    zones: true,
    previousRoutes: false,
  });

  const toggle = (k: keyof MapLayerVisibility) => setLayers((prev) => ({ ...prev, [k]: !prev[k] }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white">India &amp; Regional Tactical Map</h1>
          <p className="text-xs text-slate-400">
            Interactive multi-layer geospatial view — switch between national overview and regional tactical routing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ProvenanceBadge provenance="SIMULATED" />
          <div className="flex rounded-lg bg-[#0d1729] border border-[#1e3252] p-0.5 text-xs">
            <button
              onClick={() => setViewMode('india')}
              className={`px-3 py-1.5 rounded-md cursor-pointer transition ${
                viewMode === 'india' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              India Overview
            </button>
            <button
              onClick={() => setViewMode('regional')}
              className={`px-3 py-1.5 rounded-md cursor-pointer transition ${
                viewMode === 'regional' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              {scenario.short_name}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 panel-card p-3 space-y-2.5">
          {viewMode === 'india' ? (
            <IndiaOverviewMap
              regions={regions}
              indiaOutline={indiaOutline}
              activeScenarioId={scenario.id}
              onSelectScenario={(id) => {
                onSelectScenario(id);
                setViewMode('regional');
              }}
              height="560px"
            />
          ) : (
            <TacticalMap
              scenario={scenario}
              assignments={latest_run?.assignments || []}
              previousAssignments={previous_run?.assignments || []}
              layers={layers}
              height="560px"
              interactiveRoadToggle
              onRoadClick={onToggleRoad}
            />
          )}
        </div>

        <div className="lg:col-span-3 space-y-3">
          <div className="panel-card p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Layers className="w-4 h-4 text-sky-400" />
              Layer Controls
            </div>
            {(
              [
                ['flood', 'Flood Extent Polygons'],
                ['roads', 'Road & Bridge Network'],
                ['routes', 'Active Resource Routes'],
                ['previousRoutes', 'Previous Plan Routes (Diff)'],
                ['facilities', 'Bases, Hospitals & Shelters'],
                ['zones', 'Affected Emergency Zones'],
              ] as [keyof MapLayerVisibility, string][]
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-xs text-slate-300 cursor-pointer select-none">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggle(key)}
                  className="accent-sky-500 w-4 h-4 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="panel-card p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Road Disruptions
            </div>
            <p className="text-[11px] text-slate-400">
              Click any road directly on the tactical map to block or restore it and trigger Resilience Replay.
            </p>
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
              {scenario.edges
                .filter((e) => e.status !== 'open')
                .map((e) => (
                  <button
                    key={e.id}
                    onClick={() => onToggleRoad(e)}
                    className="w-full text-left rounded border border-slate-700/70 bg-[#091221] hover:border-sky-500/50 px-2.5 py-2 text-[11px] cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-100">{e.name}</span>
                      <span
                        className={`font-mono text-[9px] uppercase ${
                          e.status === 'blocked' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      >
                        {e.status.replace('_', ' ')}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </div>

          <div className="panel-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <MapPin className="w-4 h-4 text-emerald-400" />
              Active Regions
            </div>
            <div className="space-y-1.5">
              {regions
                .filter((r) => r.has_full_scenario)
                .map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      onSelectScenario(r.id);
                      setViewMode('regional');
                    }}
                    className={`w-full text-left rounded px-2.5 py-1.5 text-xs border cursor-pointer ${
                      r.id === scenario.id
                        ? 'bg-sky-500/15 border-sky-500/50 text-sky-200'
                        : 'bg-[#091221] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {r.city}, {r.state}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
