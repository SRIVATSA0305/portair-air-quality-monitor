import React from 'react';
import { Pause, Play, Plus, Trash2 } from 'lucide-react';
import type {
  EnvironmentProfileId,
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
import { TelemetryChart } from '../components/TelemetryChart.tsx';

interface LiveMonitoringViewProps {
  environmentId: EnvironmentProfileId;
  onChangeEnvironment: (env: EnvironmentProfileId) => void;
  liveReadings: TelemetryReading[];
  isStreaming: boolean;
  onToggleStreaming: () => void;
  intervalMs: number;
  onChangeIntervalMs: (ms: number) => void;
  onInjectSample: () => void;
  onClearStream: () => void;
  thresholds: ThresholdConfig;
}

export const LiveMonitoringView: React.FC<LiveMonitoringViewProps> = ({
  environmentId,
  onChangeEnvironment,
  liveReadings,
  isStreaming,
  onToggleStreaming,
  intervalMs,
  onChangeIntervalMs,
  onInjectSample,
  onClearStream,
  thresholds,
}) => {
  const latest = liveReadings[liveReadings.length - 1];
  const evaluation = latest ? evaluateReading(latest, thresholds) : null;

  const samplePayload = latest
    ? JSON.stringify(
        {
          deviceId: latest.deviceId,
          environmentId: latest.environmentId,
          rtcTimestamp: latest.rtcTimestamp,
          particulateMassUgM3: latest.particulateMassUgM3,
          gasResponseRaw: latest.gasResponseRaw,
          gasVoltageMv: latest.gasVoltageMv,
          temperatureC: latest.temperatureC,
          humidityPct: latest.humidityPct,
          storage: 'microsd_synced',
          simulated: true,
        },
        null,
        2,
      )
    : '{}';

  return (
    <div className="space-y-6">
      <DemoNotice contextNote="Stream ticks simulate ESP32 polling intervals over REST." />

      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleStreaming}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              isStreaming
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Simulation</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume Simulation</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onInjectSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Step Sample</span>
          </button>

          <button
            type="button"
            onClick={onClearStream}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset Buffer</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="whitespace-nowrap">Cadence:</span>
            <select
              value={intervalMs}
              onChange={(e) => onChangeIntervalMs(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value={1000}>1s</option>
              <option value={2000}>2s</option>
              <option value={5000}>5s</option>
            </select>
          </label>

          <EnvironmentSelector selected={environmentId} onChange={onChangeEnvironment} />
        </div>
      </div>

      {latest && evaluation && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">MPM30-C4 Particulate Mass (UART/PWM)</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                {latest.particulateMassUgM3.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-500">µg/m³</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Provisional: {evaluation.particulate} · DEMO DATA
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">MQ-135 Raw Gas Response</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                {latest.gasResponseRaw}
              </span>
              <span className="text-xs font-mono text-slate-500">ADC</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500 tabular-nums">
              {latest.gasVoltageMv} mV · Provisional: {evaluation.gas}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">DHT11 Temperature</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                {latest.temperatureC.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-500">°C</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              {ENVIRONMENT_PROFILES[environmentId].shortName} demo profile
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">DHT11 Relative Humidity</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                {latest.humidityPct.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-500">% RH</span>
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500 tabular-nums">
              Sim RTC {formatTimestampShort(latest.rtcTimestamp)} IST
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TelemetryChart
          readings={liveReadings}
          metric="particulateMassUgM3"
          title="Live Particulate Mass Stream (MPM30-C4)"
          unit="µg/m³"
          accentColor="#0B162C"
          warningThreshold={thresholds.particulateWarningUgM3}
          criticalThreshold={thresholds.particulateCriticalUgM3}
          height={230}
        />
        <TelemetryChart
          readings={liveReadings}
          metric="gasResponseRaw"
          title="Live Raw Gas Response Stream (MQ-135)"
          unit="ADC"
          accentColor="#15803D"
          warningThreshold={thresholds.gasRawWarningAdc}
          criticalThreshold={thresholds.gasRawCriticalAdc}
          height={230}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          <TelemetryChart
            readings={liveReadings}
            metric="temperatureC"
            title="Live Temperature (DHT11)"
            unit="°C"
            accentColor="#0284C7"
            height={190}
          />
          <TelemetryChart
            readings={liveReadings}
            metric="humidityPct"
            title="Live Relative Humidity (DHT11)"
            unit="% RH"
            accentColor="#0D9488"
            height={190}
          />
        </div>

        <div className="bg-[#0B162C] text-slate-100 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-white">Simulated ESP32 Packet</h3>
            <span className="text-[11px] font-mono text-emerald-300">
              {isStreaming ? 'STREAMING' : 'PAUSED'}
            </span>
          </div>
          <pre className="text-[11px] font-mono text-slate-300 bg-[#091224] border border-[#162947] rounded-lg p-3 overflow-x-auto leading-relaxed">
            {samplePayload}
          </pre>
          <p className="text-[11px] text-slate-400 mt-3">
            Target endpoint: <span className="font-mono text-slate-200">POST /api/telemetry</span> · Hardware not connected.
          </p>
        </div>
      </div>
    </div>
  );
};
