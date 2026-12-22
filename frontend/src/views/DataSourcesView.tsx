import React from 'react';
import { Database, ExternalLink } from 'lucide-react';
import { ProvenanceBadge } from '../components/Badge';
import type { ScenarioBundle } from '../types/astra';

interface Props {
  bundle: ScenarioBundle;
}

export const DataSourcesView: React.FC<Props> = ({ bundle }) => {
  const { scenario } = bundle;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-sky-400" />
          Data Sources &amp; Intelligence Pipeline
        </h1>
        <p className="text-xs text-slate-400">
          Transparent provenance tracking for every layer powering {scenario.name}. Simulated inputs are never presented as live satellite telemetry.
        </p>
      </div>

      {/* Provenance Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { badge: 'REAL' as const, desc: 'Identified public portal, reference schema, or documented geographic metadata.' },
          { badge: 'SIMULATED' as const, desc: 'Controlled synthetic data created for reproducible offline Hackathon Demo Mode.' },
          { badge: 'USER-REPORTED' as const, desc: 'Manually entered fleet counts, road blockages, disruptions, or field reports.' },
          { badge: 'ESTIMATED' as const, desc: 'Derived by ASTRA-RESQ models (exposed pop., ETAs, uncertainty buffers, fairness).' },
        ].map((item) => (
          <div key={item.badge} className="panel-card p-3 space-y-1.5">
            <ProvenanceBadge provenance={item.badge} />
            <p className="text-[11px] text-slate-300 leading-snug">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Dataset Catalog Table */}
      <div className="panel-card p-4 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Source &amp; Dataset</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Provenance</th>
              <th className="py-2 pr-3">Reliability</th>
              <th className="py-2">Limitations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {scenario.datasets.map((ds) => (
              <tr key={ds.id} className="align-top hover:bg-slate-800/30">
                <td className="py-3 pr-3 font-medium text-sky-300 whitespace-nowrap">{ds.category}</td>
                <td className="py-3 pr-3">
                  <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                    {ds.dataset_name}
                    {ds.url && (
                      <a href={ds.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:text-sky-300">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">{ds.source}</div>
                  <div className="text-[10px] text-emerald-300/90 mt-0.5">{ds.processing_status}</div>
                </td>
                <td className="py-3 pr-3 text-slate-300 whitespace-nowrap">{ds.data_type}</td>
                <td className="py-3 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">{ds.timestamp}</td>
                <td className="py-3 pr-3"><ProvenanceBadge provenance={ds.provenance} compact /></td>
                <td className="py-3 pr-3 w-28">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded"
                        style={{ width: `${Math.round(ds.reliability_score * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-300">{Math.round(ds.reliability_score * 100)}%</span>
                  </div>
                </td>
                <td className="py-3 text-[11px] text-slate-400 max-w-xs leading-snug">{ds.limitations}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
