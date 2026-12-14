import React, { useId, useState } from 'react';
import type { TelemetryReading } from '../types/portair.ts';
import { formatTimestampShort } from '../utils/telemetry.ts';

export type ChartMetricKey =
  | 'particulateMassUgM3'
  | 'gasResponseRaw'
  | 'temperatureC'
  | 'humidityPct';

interface TelemetryChartProps {
  readings: TelemetryReading[];
  metric: ChartMetricKey;
  title: string;
  unit: string;
  accentColor?: string;
  warningThreshold?: number;
  criticalThreshold?: number;
  height?: number;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  readings,
  metric,
  title,
  unit,
  accentColor = '#16A34A',
  warningThreshold,
  criticalThreshold,
  height = 240,
}) => {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  if (readings.length === 0) {
    return (
      <div className="border border-slate-200 rounded-xl bg-white p-6 text-center text-sm text-slate-500">
        No simulated readings available for {title}.
      </div>
    );
  }

  const values = readings.map((r) => r[metric]);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);

  let domainMax = rawMax;
  if (warningThreshold !== undefined && warningThreshold > domainMax && warningThreshold < rawMax * 1.6) {
    domainMax = warningThreshold * 1.08;
  }
  const span = Math.max(1, domainMax - rawMin);
  const minVal = Math.max(0, rawMin - span * 0.15);
  const maxVal = domainMax + span * 0.15;
  const effectiveSpan = Math.max(1, maxVal - minVal);

  const toX = (idx: number) =>
    readings.length === 1
      ? padLeft + innerW / 2
      : padLeft + (idx / (readings.length - 1)) * innerW;

  const toY = (val: number) =>
    padTop + innerH - ((val - minVal) / effectiveSpan) * innerH;

  const points = readings.map((r, idx) => ({
    x: toX(idx),
    y: toY(r[metric]),
    val: r[metric],
    reading: r,
  }));

  const polylinePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${polylinePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = minVal + (1 - t) * effectiveSpan;
    return {
      y: padTop + t * innerH,
      label: metric === 'gasResponseRaw' ? String(Math.round(val)) : val.toFixed(1),
    };
  });

  const xStep = Math.max(2, Math.floor((readings.length - 1) / 4));
  const xTickIndices = readings
    .map((_, idx) => idx)
    .filter(
      (idx) =>
        idx === 0 ||
        idx === readings.length - 1 ||
        (idx % xStep === 0 && idx < readings.length - 2),
    );

  const activePoint =
    hoverIdx !== null && points[hoverIdx]
      ? points[hoverIdx]
      : points[points.length - 1];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">
            Simulated DS3231 RTC (IST) <span aria-hidden="true">·</span> DEMO DATA
          </p>
        </div>
        {activePoint && (
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
            <span className="text-slate-500">
              {formatTimestampShort(activePoint.reading.rtcTimestamp)} IST
            </span>
            <span className="font-semibold text-slate-900">
              {metric === 'gasResponseRaw' ? activePoint.val : activePoint.val.toFixed(1)} {unit}
            </span>
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label={`${title} trend chart`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.18" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {warningThreshold !== undefined &&
            warningThreshold >= minVal &&
            warningThreshold <= maxVal && (
              <g>
                <line
                  x1={padLeft}
                  y1={toY(warningThreshold)}
                  x2={width - padRight}
                  y2={toY(warningThreshold)}
                  stroke="#D97706"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft + 6}
                  y={toY(warningThreshold) - 4}
                  textAnchor="start"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  style={{ paintOrder: 'stroke' }}
                  className="fill-amber-700 text-[10px] font-mono"
                >
                  Warn {warningThreshold}
                </text>
              </g>
            )}

          {criticalThreshold !== undefined &&
            criticalThreshold >= minVal &&
            criticalThreshold <= maxVal && (
              <g>
                <line
                  x1={padLeft}
                  y1={toY(criticalThreshold)}
                  x2={width - padRight}
                  y2={toY(criticalThreshold)}
                  stroke="#DC2626"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft + 6}
                  y={toY(criticalThreshold) - 4}
                  textAnchor="start"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  style={{ paintOrder: 'stroke' }}
                  className="fill-rose-700 text-[10px] font-mono"
                >
                  Crit {criticalThreshold}
                </text>
              </g>
            )}

          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path
            d={polylinePath}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {activePoint && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + innerH}
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          )}

          {points.map((pt, idx) => {
            const isActive = activePoint?.reading.id === pt.reading.id;
            return (
              <g key={pt.reading.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 4.5 : 2.5}
                  fill={isActive ? '#0B162C' : accentColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <rect
                  x={pt.x - Math.max(8, innerW / Math.max(1, readings.length) / 2)}
                  y={padTop}
                  width={Math.max(16, innerW / Math.max(1, readings.length))}
                  height={innerH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}

          {xTickIndices.map((idx) => (
            <text
              key={idx}
              x={toX(idx)}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono"
            >
              {formatTimestampShort(readings[idx].rtcTimestamp).slice(0, 5)}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
};
