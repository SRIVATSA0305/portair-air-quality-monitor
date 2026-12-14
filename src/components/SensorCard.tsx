import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { SeverityLevel } from '../types/portair.ts';

interface SensorCardProps {
  title: string;
  sensorModel: string;
  value: string;
  unit: string;
  severity: SeverityLevel;
  detailLine: string;
  accuracyFootnote: string;
}

const SEVERITY_META: Record<
  SeverityLevel,
  { label: string; textClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  nominal: {
    label: 'Nominal',
    textClass: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    label: 'Warning',
    textClass: 'text-amber-700',
    Icon: AlertTriangle,
  },
  critical: {
    label: 'Critical',
    textClass: 'text-rose-700',
    Icon: AlertOctagon,
  },
};

export const SensorCard: React.FC<SensorCardProps> = ({
  title,
  sensorModel,
  value,
  unit,
  severity,
  detailLine,
  accuracyFootnote,
}) => {
  const status = SEVERITY_META[severity];
  const StatusIcon = status.Icon;

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 truncate">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono">
            {sensorModel} <span aria-hidden="true">·</span> DEMO DATA
          </p>
        </div>
        <div className={`flex items-center gap-1.5 text-xs font-medium shrink-0 ${status.textClass}`}>
          <StatusIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{status.label}</span>
        </div>
      </div>

      <div className="flex items-baseline gap-1.5 pt-1">
        <span className="text-3xl font-mono font-semibold tracking-tight text-slate-900 tabular-nums">
          {value}
        </span>
        <span className="text-xs font-mono text-slate-500">{unit}</span>
      </div>

      <div className="pt-2 border-t border-slate-100 space-y-1">
        <p className="text-xs font-mono text-slate-700 tabular-nums">{detailLine}</p>
        <p className="text-[11px] text-slate-500 leading-snug">{accuracyFootnote}</p>
      </div>
    </article>
  );
};
