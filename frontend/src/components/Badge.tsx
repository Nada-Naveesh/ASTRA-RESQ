import React from 'react';
import type { DataProvenance } from '../types/astra';

const PROVENANCE_STYLES: Record<DataProvenance, string> = {
  REAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  SIMULATED: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  'USER-REPORTED': 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  ESTIMATED: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
};

export const ProvenanceBadge: React.FC<{ provenance: DataProvenance; compact?: boolean }> = ({
  provenance,
  compact,
}) => (
  <span
    className={`inline-flex items-center rounded border font-mono uppercase tracking-wide ${
      compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
    } font-medium ${PROVENANCE_STYLES[provenance] || PROVENANCE_STYLES.SIMULATED}`}
  >
    {provenance}
  </span>
);

export const StatusPill: React.FC<{
  label: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'sky' | 'slate' | 'violet';
}> = ({ label, tone = 'slate' }) => {
  const styles = {
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    violet: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    slate: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[tone]}`}>
      {label}
    </span>
  );
};

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: 'sky' | 'emerald' | 'amber' | 'rose' | 'violet';
  delta?: string;
  deltaPositive?: boolean;
}> = ({ label, value, subtext, icon, accent = 'sky', delta, deltaPositive }) => {
  const borderAccent = {
    sky: 'border-t-sky-500/60',
    emerald: 'border-t-emerald-500/60',
    amber: 'border-t-amber-500/60',
    rose: 'border-t-rose-500/60',
    violet: 'border-t-violet-500/60',
  }[accent];

  const iconColor = {
    sky: 'text-sky-400',
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
    rose: 'text-rose-400',
    violet: 'text-violet-400',
  }[accent];

  return (
    <div className={`panel-card border-t-2 ${borderAccent} p-4 flex flex-col justify-between min-w-0`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wider font-medium text-slate-400">{label}</span>
        {icon && <span className={iconColor}>{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2 flex-wrap">
        <span className="text-2xl font-semibold text-slate-50 tabular-nums tracking-tight">{value}</span>
        {delta && (
          <span
            className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
              deltaPositive
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      {subtext && <p className="mt-1 text-xs text-slate-400 leading-snug">{subtext}</p>}
    </div>
  );
};
