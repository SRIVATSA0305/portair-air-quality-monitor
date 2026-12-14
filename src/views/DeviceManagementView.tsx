import React, { useState } from 'react';
import { CheckCircle2, Cpu, HardDrive, Send, WifiOff } from 'lucide-react';
import type { OfflineSyncRecord } from '../types/portair.ts';
import {
  ENVIRONMENT_PROFILES,
  formatDateTimeReadable,
  HARDWARE_MODULES,
} from '../utils/telemetry.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';

interface DeviceManagementViewProps {
  deviceId: string;
  syncQueue: OfflineSyncRecord[];
  onSimulateMicroSdSync: () => Promise<{ syncedBatches: number; syncedRecords: number }>;
  onTestApiIngestion: () => Promise<{ ok: boolean; message: string }>;
}

export const DeviceManagementView: React.FC<DeviceManagementViewProps> = ({
  deviceId,
  syncQueue,
  onSimulateMicroSdSync,
  onTestApiIngestion,
}) => {
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [testingApi, setTestingApi] = useState(false);

  const pendingCount = syncQueue.filter((item) => item.status === 'pending_sd').length;

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await onSimulateMicroSdSync();
      setSyncMessage(
        result.syncedBatches > 0
          ? `Simulated SD sync test complete: moved ${result.syncedRecords} demo rows across ${result.syncedBatches} mock batches. This does NOT communicate with real MicroSD or ESP32 hardware.`
          : 'All simulated MicroSD demo batches are already marked synced in software.',
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleApiTest = async () => {
    setTestingApi(true);
    try {
      const res = await onTestApiIngestion();
      setApiTestResult(res.message);
    } finally {
      setTestingApi(false);
    }
  };

  return (
    <div className="space-y-6">
      <DemoNotice contextNote="All hardware modules remain offline. API test and MicroSD sync actions are software simulations only and do not represent real hardware communication." />

      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-lg bg-[#0B162C] text-emerald-400 flex items-center justify-center shrink-0">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-display font-bold text-slate-900">
                Portable Node {deviceId}
              </h2>
              <span className="text-xs text-amber-700 font-medium inline-flex items-center gap-1">
                <WifiOff className="h-3.5 w-3.5" />
                <span>Offline — Hardware Not Connected</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              ESP32 DevKit V1 · MPM30-C4 (UART/PWM) · MQ-135 · DHT11 · DS3231 RTC · MicroSD SPI
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleApiTest}
            disabled={testingApi}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5 text-emerald-700" />
            <span>{testingApi ? 'Testing Schema...' : 'Test API Schema (Simulated)'}</span>
          </button>

          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B162C] text-white text-xs font-medium hover:bg-[#162947] transition-colors whitespace-nowrap"
          >
            <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {syncing
                ? 'Simulating Sync...'
                : pendingCount > 0
                  ? `Simulate MicroSD Sync (${pendingCount})`
                  : 'Demo Queue Synced'}
            </span>
          </button>
        </div>
      </section>

      {(syncMessage || apiTestResult) && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{apiTestResult ?? syncMessage}</span>
        </div>
      )}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Hardware Subsystem Inventory & Electrical Boundaries (All Offline)
          </h3>
          <span className="text-xs text-amber-800 font-medium">
            MPM30-C4 UART/PWM pin order pending hardware verification; never connect 5V UART directly to 3.3V ESP32 GPIO
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {HARDWARE_MODULES.map((mod) => (
            <article
              key={mod.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">{mod.name}</h4>
                  <span className="text-[11px] font-mono text-amber-700 shrink-0">
                    Offline
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{mod.role}</p>

                <dl className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Bus</dt>
                    <dd className="font-mono text-slate-800 text-right">{mod.interfaceBus}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Pinout</dt>
                    <dd className="font-mono text-slate-800 text-right">{mod.pins}</dd>
                  </div>
                </dl>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1">
                <p className="text-xs text-slate-700">{mod.measurementScope}</p>
                <p className="text-[11px] text-slate-500 leading-snug">{mod.accuracyNote}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              MicroSD Offline Ring-Buffer Queue (Software Simulation Only)
            </h3>
            <p className="text-xs text-slate-500">
              Simulated demo batches with IST timestamps — does not reflect live MicroSD hardware
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-4">Batch File</th>
                  <th className="py-2.5 px-4">Example Profile</th>
                  <th className="py-2.5 px-4">Simulated RTC (IST)</th>
                  <th className="py-2.5 px-4 text-right">Rows</th>
                  <th className="py-2.5 px-4 text-right">Size</th>
                  <th className="py-2.5 px-4">Sync State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {syncQueue.map((batch) => (
                  <tr key={batch.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-900">{batch.batchLabel}</td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {ENVIRONMENT_PROFILES[batch.environmentId].shortName}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                      {formatDateTimeReadable(batch.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {batch.recordCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {batch.fileSizeKb.toFixed(1)} KB
                    </td>
                    <td className="py-2.5 px-4 font-medium">
                      {batch.status === 'pending_sd' ? (
                        <span className="text-amber-700">Queued on SD</span>
                      ) : (
                        <span className="text-emerald-700">Synced</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-[#0B162C] text-slate-100 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">ESP32 Ingestion Contract</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Future firmware will POST JSON readings directly to <span className="font-mono text-emerald-300">POST /api/telemetry</span>.
          </p>
          <pre className="text-[11px] font-mono text-slate-300 bg-[#091224] border border-[#162947] rounded-lg p-3 overflow-x-auto leading-relaxed">
{`{
  "deviceId": "${deviceId}",
  "environmentId": "traffic",
  "rtcTimestamp": "2026-12-13T14:00:00Z",
  "particulateMassUgM3": 68.4,
  "gasResponseRaw": 1940,
  "temperatureC": 30.2,
  "humidityPct": 54.0
}`}
          </pre>
        </section>
      </div>
    </div>
  );
};
