import React from 'react';
import { Info, Satellite } from 'lucide-react';
import { SarCanvas } from '../components/SarCanvas';
import { KpiCard, ProvenanceBadge } from '../components/Badge';
import type { SARAnalysis, ScenarioBundle } from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
  sar: SARAnalysis | null;
  loading: boolean;
  onRefreshSar: () => void;
}

export const FloodIntelligenceView: React.FC<Props> = ({ bundle, sar, loading, onRefreshSar }) => {
  const { scenario } = bundle;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Satellite className="w-5 h-5 text-sky-400" />
            Flood Intelligence &amp; SAR Change Detection
          </h1>
          <p className="text-xs text-slate-400">
            C-band VV Sentinel-1 methodology with Otsu adaptive log-ratio thresholding — works through monsoon clouds and at night.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ProvenanceBadge provenance="SIMULATED" />
          <button
            onClick={onRefreshSar}
            disabled={loading}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#111e34] border border-[#23385c] hover:border-sky-500/60 text-slate-200 cursor-pointer"
          >
            {loading ? 'Processing…' : 'Re-run Thresholding'}
          </button>
        </div>
      </div>

      {/* Honest disclaimer */}
      <div className="rounded-lg bg-amber-500/10 border border-amber-500/35 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <div>
          <strong>Controlled Demonstration Raster:</strong> {scenario.sar_acquisition_label}. Metrics below measure how faithfully Otsu log-ratio thresholding recovers the synthetic inundation mask — no live satellite acquisition or fabricated deep-learning accuracy is claimed.
        </div>
      </div>

      {sar && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard
              label="Detected Flood Area"
              value={`${sar.detected_area_km2.toFixed(2)} km²`}
              subtext={`Polygon ref: ${sar.polygon_area_km2.toFixed(2)} km²`}
              accent="sky"
            />
            <KpiCard
              label="IoU (vs Ref Mask)"
              value={sar.metrics_vs_reference_mask.iou.toFixed(3)}
              subtext="Intersection over Union"
              accent="emerald"
            />
            <KpiCard
              label="Precision"
              value={`${(sar.metrics_vs_reference_mask.precision * 100).toFixed(1)}%`}
              subtext="Flood pixels confirmed"
              accent="sky"
            />
            <KpiCard
              label="Recall"
              value={`${(sar.metrics_vs_reference_mask.recall * 100).toFixed(1)}%`}
              subtext={`F1 Score: ${sar.metrics_vs_reference_mask.f1.toFixed(3)}`}
              accent="violet"
            />
            <KpiCard
              label="Flood Backscatter Drop"
              value={`${sar.mean_flood_drop_db.toFixed(1)} dB`}
              subtext={`Otsu threshold: ${sar.threshold_score.toFixed(2)}`}
              accent="amber"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SarCanvas
              grid={sar.pre_vv}
              mode="sar_db"
              title="Pre-Event SAR Backscatter (VV)"
              subtitle={`Mean: ${sar.mean_pre_db} dB • Dry baseline`}
              size={240}
            />
            <SarCanvas
              grid={sar.post_vv}
              mode="sar_db"
              title="Post-Event SAR Backscatter (VV)"
              subtitle={`Mean: ${sar.mean_post_db} dB • Specular water drop`}
              size={240}
            />
            <SarCanvas
              grid={sar.pred_mask}
              mode="mask"
              title="Detected Flood Mask (Otsu)"
              subtitle={`Blue = inferred water • Stage ${sar.flood_stage}`}
              size={240}
            />
          </div>

          {/* Active Polygons Table */}
          <div className="panel-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Active Flood Extent Polygons</h2>
              <span className="text-[11px] text-slate-400 font-mono">Method: {sar.method}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Polygon Name</th>
                    <th className="py-2 pr-3">Stage</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Area (km²)</th>
                    <th className="py-2 pr-3">Est. Depth (m)</th>
                    <th className="py-2 pr-3">Confidence</th>
                    <th className="py-2">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sar.active_polygons.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-mono text-sky-400">{p.id}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-100">{p.name}</td>
                      <td className="py-2.5 pr-3 font-mono">Stage {p.stage}</td>
                      <td className="py-2.5 pr-3 capitalize">{p.severity}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{p.area_km2.toFixed(2)}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{p.depth_m_est.toFixed(1)}</td>
                      <td className="py-2.5 pr-3 font-mono">{Math.round(p.confidence * 100)}%</td>
                      <td className="py-2.5"><ProvenanceBadge provenance={p.provenance} compact /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
