import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileDown, Loader2, Printer } from 'lucide-react';
import type { TestingSession, ThresholdConfig } from '../types/portair.ts';
import {
  computeMetricStats,
  ENVIRONMENT_PROFILES,
  evaluateReading,
  extractAlertsFromReadings,
  formatDateTimeReadable,
  formatTimestampShort,
} from '../utils/telemetry.ts';
import { generatePortairPdf } from '../utils/pdfReport.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';
import { TelemetryChart } from '../components/TelemetryChart.tsx';

interface ReportsViewProps {
  sessions: TestingSession[];
  selectedSessionId: string;
  onSelectSessionId: (id: string) => void;
  thresholds: ThresholdConfig;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  sessions,
  selectedSessionId,
  onSelectSessionId,
  thresholds,
}) => {
  const session =
    sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null;

  const [generating, setGenerating] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    reportId?: string;
    filename?: string;
  } | null>(null);

  const sessionObservations = useMemo(() => {
    if (!session) return { alerts: [], criticalCount: 0, warningCount: 0 };
    const alerts = extractAlertsFromReadings(session.readings, thresholds);
    const criticalCount = session.readings.filter(
      (r) => evaluateReading(r, thresholds).overall === 'critical',
    ).length;
    const warningCount = session.readings.filter(
      (r) => evaluateReading(r, thresholds).overall === 'warning',
    ).length;
    return { alerts, criticalCount, warningCount };
  }, [session, thresholds]);

  const handleGenerateAndDownloadPdf = async () => {
    if (!session || generating) return;
    setGenerating(true);
    setDownloadStatus(null);
    try {
      // Allow React to paint loading indicator before synchronous PDF assembly
      await new Promise((resolve) => window.setTimeout(resolve, 180));

      const result = generatePortairPdf(session, thresholds);
      const blob = new Blob([result.bytes.slice().buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setDownloadStatus({
        type: 'success',
        reportId: result.reportId,
        filename: result.filename,
        message: `Generated ${result.pageCount}-page A4 PDF (${result.filename}) for "${session.title}". Marked DEMO DATA (hardware offline).`,
      });
    } catch (err) {
      setDownloadStatus({
        type: 'error',
        message:
          err instanceof Error && err.message
            ? `Failed to generate PDF report: ${err.message}`
            : 'Failed to generate PDF report. Please try again.',
      });
    } finally {
      setGenerating(false);
    }
  };

  if (!session) {
    return (
      <div className="space-y-6">
        <DemoNotice />
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No testing sessions are available to generate a report. Create a session in Testing Sessions first.
        </div>
      </div>
    );
  }

  const endTimestamp =
    session.endedAt ||
    session.readings[session.readings.length - 1]?.rtcTimestamp ||
    session.startedAt;

  const pmStats = computeMetricStats(session.readings.map((r) => r.particulateMassUgM3));
  const gasStats = computeMetricStats(session.readings.map((r) => r.gasResponseRaw));
  const tempStats = computeMetricStats(session.readings.map((r) => r.temperatureC));
  const humStats = computeMetricStats(session.readings.map((r) => r.humidityPct));

  return (
    <div className="space-y-6">
      <DemoNotice contextNote="PDF is the sole downloadable report format and is stamped DEMO DATA across every page." />

      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <label htmlFor="report-session-select" className="text-xs font-medium text-slate-700 whitespace-nowrap">
              Demo Testing Session:
            </label>
            <select
              id="report-session-select"
              value={session.id}
              onChange={(e) => {
                onSelectSessionId(e.target.value);
                setDownloadStatus(null);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 max-w-xs sm:max-w-md"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({ENVIRONMENT_PROFILES[s.environmentId].shortName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              <span>Print View</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateAndDownloadPdf}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B162C] text-white text-xs font-semibold shadow-sm hover:bg-[#162947] focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-colors disabled:opacity-65 whitespace-nowrap shrink-0"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 text-emerald-400 animate-spin" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="h-4 w-4 text-emerald-400" />
                  <span>Generate & Download PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {downloadStatus && (
          <div
            role={downloadStatus.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-4 py-3 text-xs flex items-start gap-2.5 ${
              downloadStatus.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {downloadStatus.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className="font-medium">{downloadStatus.message}</p>
              {downloadStatus.reportId && (
                <p className="font-mono text-[11px] text-emerald-800">
                  Unique Report ID: {downloadStatus.reportId}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-5 grid grid-cols-1 lg:grid-cols-[1fr_auto] items-start gap-4">
          <div>
            <p className="text-xs font-mono text-amber-700 font-semibold">
              DEMO DATA — EXAMPLE SESSION & SIMULATED READINGS (NOT ACTUAL FIELD DATA)
            </p>
            <h2 className="text-2xl font-display font-bold text-slate-900 mt-1">
              {session.title}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {session.siteName} · {ENVIRONMENT_PROFILES[session.environmentId].name}
            </p>
          </div>
          <div className="text-xs font-mono text-slate-600 text-left lg:text-right space-y-0.5 tabular-nums shrink-0">
            <div className="text-rose-700 font-semibold">
              Device: {session.deviceId} (Offline — Not Connected)
            </div>
            <div>Example Operator: {session.operatorName}</div>
            <div>Start (IST): {formatDateTimeReadable(session.startedAt)}</div>
            <div>End (IST): {formatDateTimeReadable(endTimestamp)}</div>
          </div>
        </div>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] text-slate-500">MPM30-C4 Mean Mass</div>
            <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {pmStats.mean.toFixed(1)} µg/m³
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Min {pmStats.min.toFixed(1)} · Peak {pmStats.max.toFixed(1)}
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] text-slate-500">MQ-135 Mean Raw</div>
            <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {Math.round(gasStats.mean)} ADC
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Min {Math.round(gasStats.min)} · Peak {Math.round(gasStats.max)}
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] text-slate-500">DHT11 Temp Mean</div>
            <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {tempStats.mean.toFixed(1)} °C
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Range {tempStats.min.toFixed(1)}–{tempStats.max.toFixed(1)} °C
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5">
            <div className="text-[11px] text-slate-500">DHT11 Humidity Mean</div>
            <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {humStats.mean.toFixed(1)} % RH
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Range {humStats.min.toFixed(1)}–{humStats.max.toFixed(1)}%
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Provisional Warning & Critical Observations (Demo Thresholds)
          </h3>
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-2 text-xs">
            <p className="font-mono text-slate-800 tabular-nums">
              Critical Samples: <strong>{sessionObservations.criticalCount}</strong> · Warning Samples:{' '}
              <strong>{sessionObservations.warningCount}</strong> · Total Readings:{' '}
              <strong>{session.readings.length}</strong>
            </p>
            {sessionObservations.alerts.length === 0 ? (
              <p className="text-slate-600">
                No provisional warning or critical threshold exceedances recorded during this simulated session.
              </p>
            ) : (
              <ul className="space-y-1 text-slate-700">
                {sessionObservations.alerts.slice(0, 5).map((al) => (
                  <li key={al.id} className="font-mono text-[11px]">
                    [{al.severity.toUpperCase()}] {formatTimestampShort(al.timestamp)} IST — {al.parameter}:{' '}
                    {al.valueLabel} (provisional limit {al.thresholdLabel})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TelemetryChart
            readings={session.readings}
            metric="particulateMassUgM3"
            title="MPM30-C4 Particulate Mass Trend"
            unit="µg/m³"
            accentColor="#0B162C"
            warningThreshold={thresholds.particulateWarningUgM3}
            criticalThreshold={thresholds.particulateCriticalUgM3}
            height={200}
          />
          <TelemetryChart
            readings={session.readings}
            metric="gasResponseRaw"
            title="MQ-135 Raw Gas-Response Trend"
            unit="ADC"
            accentColor="#16A34A"
            warningThreshold={thresholds.gasRawWarningAdc}
            criticalThreshold={thresholds.gasRawCriticalAdc}
            height={200}
          />
        </section>

        <section className="space-y-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
          <h3 className="font-semibold text-slate-900 text-xs">
            Measurement Methodology, Sensor Limitations & Provisional Limits
          </h3>
          <p>
            1. <strong>MPM30-C4 (UART/PWM):</strong> Reports general particulate mass concentration in µg/m³ only; individual particle size fractions are not separated.
          </p>
          <p>
            2. <strong>MQ-135:</strong> Reports raw 12-bit ADC response (0–4095) and analog voltage (mV); calibrated CO2 or specific gas concentrations are not claimed.
          </p>
          <p>
            3. <strong>Provisional Thresholds & Simulated RTC (IST):</strong> Alert limits are unvalidated demo settings, hardware remains offline, and timestamps reflect simulated DS3231 RTC values in IST (Asia/Kolkata).
          </p>
        </section>

        <section className="overflow-x-auto">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Simulated Sample Log ({session.readings.length} samples · IST)
          </h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                <th className="py-2 pr-4">Simulated RTC (IST)</th>
                <th className="py-2 px-3 text-right">Mass (µg/m³)</th>
                <th className="py-2 px-3 text-right">MQ-135 (ADC)</th>
                <th className="py-2 px-3 text-right">MQ-135 (mV)</th>
                <th className="py-2 px-3 text-right">Temp (°C)</th>
                <th className="py-2 pl-3 text-right">Humidity (% RH)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
              {session.readings.slice(0, 12).map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-4 text-slate-700">{formatTimestampShort(r.rtcTimestamp)} IST</td>
                  <td className="py-2 px-3 text-right text-slate-900">{r.particulateMassUgM3.toFixed(1)}</td>
                  <td className="py-2 px-3 text-right text-slate-900">{r.gasResponseRaw}</td>
                  <td className="py-2 px-3 text-right text-slate-600">{r.gasVoltageMv}</td>
                  <td className="py-2 px-3 text-right text-slate-700">{r.temperatureC.toFixed(1)}</td>
                  <td className="py-2 pl-3 text-right text-slate-700">{r.humidityPct.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </article>
    </div>
  );
};
