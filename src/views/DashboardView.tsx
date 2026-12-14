import React, { useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, HardDrive, WifiOff } from 'lucide-react';
import type {
  AlertEvent,
  EnvironmentProfileId,
  NavigationPage,
  OfflineSyncRecord,
  TelemetryReading,
  ThresholdConfig,
} from '../types/portair.ts';
import {
  ENVIRONMENT_PROFILES,
  evaluateReading,
  formatTimestampShort,
} from '../utils/telemetry.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';
import { EnvironmentSelector } from '../components/EnvironmentSelector.tsx';
import { SensorCard } from '../components/SensorCard.tsx';
import { type ChartMetricKey, TelemetryChart } from '../components/TelemetryChart.tsx';

interface DashboardViewProps {
  environmentId: EnvironmentProfileId;
  onChangeEnvironment: (env: EnvironmentProfileId) => void;
  readings: TelemetryReading[];
  alerts: AlertEvent[];
  thresholds: ThresholdConfig;
  syncQueue: OfflineSyncRecord[];
  deviceId: string;
  onNavigate: (page: NavigationPage) => void;
}

const CHART_TABS: Array<{ key: ChartMetricKey; label: string; unit: string; color: string }> = [
  { key: 'particulateMassUgM3', label: 'Particulate Mass', unit: 'µg/m³', color: '#0B162C' },
  { key: 'gasResponseRaw', label: 'Gas Response', unit: 'ADC', color: '#15803D' },
  { key: 'temperatureC', label: 'Temperature', unit: '°C', color: '#0284C7' },
  { key: 'humidityPct', label: 'Humidity', unit: '% RH', color: '#0D9488' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  environmentId,
  onChangeEnvironment,
  readings,
  alerts,
  thresholds,
  syncQueue,
  deviceId,
  onNavigate,
}) => {
  const [selectedMetric, setSelectedMetric] = useState<ChartMetricKey>('particulateMassUgM3');

  const latest = readings[readings.length - 1];
  const evaluation = latest ? evaluateReading(latest, thresholds) : null;
  const profile = ENVIRONMENT_PROFILES[environmentId];
  const pendingBatches = syncQueue.filter((b) => b.status === 'pending_sd');
  const pendingRecords = pendingBatches.reduce((sum, b) => sum + b.recordCount, 0);

  const activeChartMeta = CHART_TABS.find((t) => t.key === selectedMetric) ?? CHART_TABS[0];

  const warningLine =
    selectedMetric === 'particulateMassUgM3'
      ? thresholds.particulateWarningUgM3
      : selectedMetric === 'gasResponseRaw'
        ? thresholds.gasRawWarningAdc
        : undefined;

  const criticalLine =
    selectedMetric === 'particulateMassUgM3'
      ? thresholds.particulateCriticalUgM3
      : selectedMetric === 'gasResponseRaw'
        ? thresholds.gasRawCriticalAdc
        : undefined;

  return (
    <div className="space-y-6">
      <DemoNotice />

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-900 tracking-tight">
            {profile.name} Overview
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">{profile.description}</p>
        </div>
        <EnvironmentSelector selected={environmentId} onChange={onChangeEnvironment} />
      </div>

      {latest && evaluation && (
        <section aria-label="Primary Sensor Readings" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SensorCard
            title="Particulate Mass"
            sensorModel="MPM30-C4 · UART/PWM"
            value={latest.particulateMassUgM3.toFixed(1)}
            unit="µg/m³"
            severity={evaluation.particulate}
            detailLine={`Provisional demo Warn >= ${thresholds.particulateWarningUgM3} · Crit >= ${thresholds.particulateCriticalUgM3} µg/m³`}
            accuracyFootnote="General mass concentration only (no PM1.0 / PM2.5 / PM10 split). Thresholds are uncalibrated demo defaults."
          />
          <SensorCard
            title="Raw Gas Response"
            sensorModel="MQ-135"
            value={String(latest.gasResponseRaw)}
            unit="ADC"
            severity={evaluation.gas}
            detailLine={`${latest.gasVoltageMv} mV · Provisional demo Warn >= ${thresholds.gasRawWarningAdc} ADC`}
            accuracyFootnote="Raw analog response only (not calibrated CO2 or specific gas ppm). Thresholds are uncalibrated demo defaults."
          />
          <SensorCard
            title="Ambient Temperature"
            sensorModel="DHT11"
            value={latest.temperatureC.toFixed(1)}
            unit="°C"
            severity={evaluation.temperature}
            detailLine={`Target band ${thresholds.tempMinWarningC}–${thresholds.tempMaxWarningC} °C`}
            accuracyFootnote="Digital single-wire readout (±2 °C nominal resolution)."
          />
          <SensorCard
            title="Relative Humidity"
            sensorModel="DHT11"
            value={latest.humidityPct.toFixed(1)}
            unit="% RH"
            severity={evaluation.humidity}
            detailLine={`Target band ${thresholds.humidityMinWarningPct}–${thresholds.humidityMaxWarningPct}% RH`}
            accuracyFootnote="Ambient moisture level (±5% RH nominal resolution)."
          />
        </section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-display font-semibold text-slate-900">
              Historical Trend (Simulated 12h Window)
            </h3>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
              {CHART_TABS.map((tab) => {
                const active = selectedMetric === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedMetric(tab.key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <TelemetryChart
            readings={readings}
            metric={selectedMetric}
            title={`${activeChartMeta.label} (${activeChartMeta.unit})`}
            unit={activeChartMeta.unit}
            accentColor={activeChartMeta.color}
            warningThreshold={warningLine}
            criticalThreshold={criticalLine}
            height={255}
          />
        </div>

        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Portable Node Status</h3>
              <button
                type="button"
                onClick={() => onNavigate('devices')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
              >
                Manage Hardware
              </button>
            </div>

            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-slate-500 flex items-center gap-2">
                  <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                  <span>Controller</span>
                </dt>
                <dd className="font-mono text-slate-900 text-right">
                  {deviceId} · Offline
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-slate-500 flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>Simulated RTC (IST)</span>
                </dt>
                <dd className="font-mono tabular-nums text-slate-900 text-right">
                  {latest ? `${formatTimestampShort(latest.rtcTimestamp)} IST` : '--:--:--'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-slate-500 flex items-center gap-2">
                  <HardDrive className="h-3.5 w-3.5 text-emerald-700" />
                  <span>MicroSD Buffer</span>
                </dt>
                <dd className="font-mono tabular-nums text-slate-900 text-right">
                  {pendingBatches.length} demo batches ({pendingRecords} rows)
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
              {profile.typicalConditions}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Provisional Demo Alerts</h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {alerts.length} events
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>All simulated readings are within configured thresholds.</span>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {alerts.slice(0, 6).map((alert) => (
                  <li key={alert.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                    {alert.severity === 'critical' ? (
                      <AlertOctagon className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 truncate">
                          {alert.parameter}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {formatTimestampShort(alert.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5 font-mono text-[11px] tabular-nums">
                        {alert.valueLabel} (limit {alert.thresholdLabel})
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Latest Simulated Readings</h3>
            <p className="text-xs text-slate-500">
              Simulated DS3231 RTC timestamps (IST) <span aria-hidden="true">·</span> DEMO DATA (Example Profile)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
          >
            Open Live Stream
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-4">Simulated RTC (IST)</th>
                <th className="py-2.5 px-4">Environment</th>
                <th className="py-2.5 px-4 text-right">MPM30-C4 Mass (µg/m³)</th>
                <th className="py-2.5 px-4 text-right">MQ-135 Raw (ADC)</th>
                <th className="py-2.5 px-4 text-right">MQ-135 (mV)</th>
                <th className="py-2.5 px-4 text-right">Temp (°C)</th>
                <th className="py-2.5 px-4 text-right">Humidity (% RH)</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {[...readings]
                .reverse()
                .slice(0, 8)
                .map((r) => {
                  const ev = evaluateReading(r, thresholds);
                  const statusLabel =
                    ev.overall === 'critical'
                      ? 'Critical'
                      : ev.overall === 'warning'
                        ? 'Warning'
                        : 'Nominal';
                  const statusColor =
                    ev.overall === 'critical'
                      ? 'text-rose-700'
                      : ev.overall === 'warning'
                        ? 'text-amber-700'
                        : 'text-emerald-700';

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatTimestampShort(r.rtcTimestamp)} IST
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {ENVIRONMENT_PROFILES[r.environmentId].shortName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                        {r.particulateMassUgM3.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                        {r.gasResponseRaw}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {r.gasVoltageMv}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {r.temperatureC.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {r.humidityPct.toFixed(1)}
                      </td>
                      <td className={`py-2.5 px-4 font-medium whitespace-nowrap ${statusColor}`}>
                        {statusLabel}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
