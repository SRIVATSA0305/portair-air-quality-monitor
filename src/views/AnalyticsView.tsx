import React, { useMemo, useState } from 'react';
import type { EnvironmentProfileId, TelemetryReading, ThresholdConfig } from '../types/portair.ts';
import {
  computeMetricStats,
  ENVIRONMENT_PROFILES,
  evaluateReading,
  generateHistoricalSeries,
} from '../utils/telemetry.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';
import { EnvironmentSelector } from '../components/EnvironmentSelector.tsx';

interface AnalyticsViewProps {
  environmentId: EnvironmentProfileId;
  onChangeEnvironment: (env: EnvironmentProfileId) => void;
  thresholds: ThresholdConfig;
}

const ENV_IDS: EnvironmentProfileId[] = ['traffic', 'industrial', 'waste', 'campus'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  environmentId,
  onChangeEnvironment,
  thresholds,
}) => {
  const [windowHours, setWindowHours] = useState<6 | 12 | 24>(12);

  const seriesByEnv = useMemo(() => {
    const pointCount = windowHours * 2;
    return ENV_IDS.reduce<Record<EnvironmentProfileId, TelemetryReading[]>>(
      (acc, id) => {
        acc[id] = generateHistoricalSeries(id, pointCount, 30);
        return acc;
      },
      {} as Record<EnvironmentProfileId, TelemetryReading[]>,
    );
  }, [windowHours]);

  const activeSeries = seriesByEnv[environmentId];
  const pmStats = computeMetricStats(activeSeries.map((r) => r.particulateMassUgM3));
  const gasStats = computeMetricStats(activeSeries.map((r) => r.gasResponseRaw));
  const tempStats = computeMetricStats(activeSeries.map((r) => r.temperatureC));
  const humStats = computeMetricStats(activeSeries.map((r) => r.humidityPct));

  const envComparison = ENV_IDS.map((id) => {
    const rows = seriesByEnv[id];
    const pm = computeMetricStats(rows.map((r) => r.particulateMassUgM3));
    const gas = computeMetricStats(rows.map((r) => r.gasResponseRaw));
    const exceedances = rows.filter((r) => evaluateReading(r, thresholds).overall !== 'nominal').length;
    return {
      id,
      name: ENVIRONMENT_PROFILES[id].name,
      shortName: ENVIRONMENT_PROFILES[id].shortName,
      pmMean: pm.mean,
      pmMax: pm.max,
      gasMean: gas.mean,
      exceedancePct: rows.length ? Math.round((exceedances / rows.length) * 100) : 0,
    };
  });

  const maxPmBar = Math.max(150, ...envComparison.map((e) => e.pmMax));
  const maxGasBar = Math.max(3200, ...envComparison.map((e) => e.gasMean));

  return (
    <div className="space-y-6">
      <DemoNotice contextNote="Comparative analytics are generated from simulated site baseline models." />

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900 tracking-tight">
            Multi-Environment Analytics
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Statistical breakdown for {ENVIRONMENT_PROFILES[environmentId].name} and cross-site benchmarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {([6, 12, 24] as const).map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => setWindowHours(hrs)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  windowHours === hrs
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {hrs}h Window
              </button>
            ))}
          </div>

          <EnvironmentSelector selected={environmentId} onChange={onChangeEnvironment} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Particulate Mass Comparison (MPM30-C4 · µg/m³)
            </h3>
            <p className="text-xs text-slate-500">
              Mean vs. peak general particulate mass across deployment environments
            </p>
          </div>

          <div className="space-y-4 pt-1">
            {envComparison.map((item) => {
              const meanWidth = Math.min(100, Math.round((item.pmMean / maxPmBar) * 100));
              const peakWidth = Math.min(100, Math.round((item.pmMax / maxPmBar) * 100));
              const isSelected = item.id === environmentId;
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isSelected ? 'font-semibold text-slate-900' : 'text-slate-700'}>
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      Mean {item.pmMean.toFixed(1)} · Peak {item.pmMax.toFixed(1)} µg/m³
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden relative">
                    <div
                      className="h-full bg-slate-300 rounded-full absolute left-0 top-0"
                      style={{ width: `${peakWidth}%` }}
                    />
                    <div
                      className={`h-full rounded-full relative ${isSelected ? 'bg-emerald-600' : 'bg-[#0B162C]'}`}
                      style={{ width: `${meanWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Raw Gas Response & Exceedance Rate (MQ-135 · ADC)
            </h3>
            <p className="text-xs text-slate-500">
              Un-calibrated raw analog response mean and sample exceedance frequency
            </p>
          </div>

          <div className="space-y-4 pt-1">
            {envComparison.map((item) => {
              const gasWidth = Math.min(100, Math.round((item.gasMean / maxGasBar) * 100));
              const isSelected = item.id === environmentId;
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isSelected ? 'font-semibold text-slate-900' : 'text-slate-700'}>
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {Math.round(item.gasMean)} ADC · {item.exceedancePct}% above limit
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isSelected ? 'bg-emerald-600' : 'bg-slate-700'}`}
                      style={{ width: `${gasWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Distribution Summary — {ENVIRONMENT_PROFILES[environmentId].name}
            </h3>
            <p className="text-xs text-slate-500">
              {activeSeries.length} simulated samples ({windowHours}h window) · DEMO DATA
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-4">Parameter & Sensor</th>
                <th className="py-2.5 px-4">Unit</th>
                <th className="py-2.5 px-4 text-right">Min</th>
                <th className="py-2.5 px-4 text-right">Mean</th>
                <th className="py-2.5 px-4 text-right">Median</th>
                <th className="py-2.5 px-4 text-right">95th Pct</th>
                <th className="py-2.5 px-4 text-right">Peak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900">
                  General Particulate Mass (MPM30-C4)
                </td>
                <td className="py-3 px-4 font-mono text-slate-500">µg/m³</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{pmStats.min.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{pmStats.mean.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{pmStats.median.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{pmStats.p95.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{pmStats.max.toFixed(1)}</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900">
                  Raw Gas Response (MQ-135)
                </td>
                <td className="py-3 px-4 font-mono text-slate-500">12-bit ADC</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{Math.round(gasStats.min)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{Math.round(gasStats.mean)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{Math.round(gasStats.median)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{Math.round(gasStats.p95)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{Math.round(gasStats.max)}</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900">
                  Ambient Temperature (DHT11)
                </td>
                <td className="py-3 px-4 font-mono text-slate-500">°C</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{tempStats.min.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{tempStats.mean.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{tempStats.median.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{tempStats.p95.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{tempStats.max.toFixed(1)}</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900">
                  Relative Humidity (DHT11)
                </td>
                <td className="py-3 px-4 font-mono text-slate-500">% RH</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{humStats.min.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{humStats.mean.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{humStats.median.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{humStats.p95.toFixed(1)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{humStats.max.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
