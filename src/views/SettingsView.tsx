import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, Save } from 'lucide-react';
import type { AppSettings } from '../types/portair.ts';
import { validateSettings } from '../utils/telemetry.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';

interface SettingsViewProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onResetDemoData: (options?: { resetThresholds?: boolean }) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onResetDemoData,
}) => {
  const [draft, setDraft] = useState<AppSettings>(() => ({
    ...settings,
    thresholds: { ...settings.thresholds },
  }));
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof AppSettings['thresholds'] | 'deviceId', string>>
  >({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [alsoResetThresholds, setAlsoResetThresholds] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setDraft({
      ...settings,
      thresholds: { ...settings.thresholds },
    });
  }, [settings]);

  const updateThreshold = (key: keyof AppSettings['thresholds'], rawValue: string) => {
    const parsed = rawValue.trim() === '' ? Number.NaN : Number(rawValue);
    setDraft((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        [key]: parsed,
      },
    }));
    setSavedNotice(null);
  };

  const numberInputValue = (val: number) => (Number.isNaN(val) ? '' : val);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSettings(draft);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      setFieldErrors(validation.fieldErrors);
      setSavedNotice(null);
      return;
    }

    setValidationErrors([]);
    setFieldErrors({});
    setSaving(true);
    try {
      await onSaveSettings(draft);
      setSavedNotice(
        'Settings saved persistently in browser storage for this demo session and applied to simulated charts & alerts.',
      );
      setResetNotice(null);
    } catch {
      setValidationErrors(['Failed to persist settings. Please retry.']);
      setSavedNotice(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetDemoData({ resetThresholds: alsoResetThresholds });
      setValidationErrors([]);
      setFieldErrors({});
      setSavedNotice(null);
      setResetNotice(
        alsoResetThresholds
          ? 'Simulated readings, testing sessions, MicroSD demo records, and saved thresholds were restored to original defaults.'
          : 'Simulated readings, testing sessions, and MicroSD demo records were reset to sample defaults. Your saved alert threshold preferences were preserved.',
      );
      setConfirmResetOpen(false);
      setAlsoResetThresholds(false);
    } finally {
      setResetting(false);
    }
  };

  const inputClass = (hasError?: string) =>
    `w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-500'
        : 'border-slate-200 focus:ring-emerald-600'
    }`;

  return (
    <div className="space-y-6 max-w-4xl">
      <DemoNotice contextNote="Threshold changes apply to simulated demo alerts and charts only; hardware remains offline." />

      <form onSubmit={handleSave} noValidate className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              Provisional Alert Threshold Configuration (Demo)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Particulate (MPM30-C4 µg/m³) and MQ-135 (raw ADC, 0–4095) thresholds below are provisional demo settings—not scientifically validated or chamber-calibrated. Configure future-ready limits as calibration curves are established.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pm-warn" className="block text-xs font-medium text-slate-700 mb-1">
                MPM30-C4 Particulate Warning (µg/m³)
              </label>
              <input
                id="pm-warn"
                type="number"
                step="any"
                min={0}
                value={numberInputValue(draft.thresholds.particulateWarningUgM3)}
                onChange={(e) => updateThreshold('particulateWarningUgM3', e.target.value)}
                className={inputClass(fieldErrors.particulateWarningUgM3)}
              />
            </div>

            <div>
              <label htmlFor="pm-crit" className="block text-xs font-medium text-slate-700 mb-1">
                MPM30-C4 Particulate Critical (µg/m³)
              </label>
              <input
                id="pm-crit"
                type="number"
                step="any"
                min={0}
                value={numberInputValue(draft.thresholds.particulateCriticalUgM3)}
                onChange={(e) => updateThreshold('particulateCriticalUgM3', e.target.value)}
                className={inputClass(fieldErrors.particulateCriticalUgM3)}
              />
            </div>

            <div>
              <label htmlFor="gas-warn" className="block text-xs font-medium text-slate-700 mb-1">
                MQ-135 Raw Gas Warning (0–4095 ADC)
              </label>
              <input
                id="gas-warn"
                type="number"
                min={0}
                max={4095}
                value={numberInputValue(draft.thresholds.gasRawWarningAdc)}
                onChange={(e) => updateThreshold('gasRawWarningAdc', e.target.value)}
                className={inputClass(fieldErrors.gasRawWarningAdc)}
              />
            </div>

            <div>
              <label htmlFor="gas-crit" className="block text-xs font-medium text-slate-700 mb-1">
                MQ-135 Raw Gas Critical (0–4095 ADC)
              </label>
              <input
                id="gas-crit"
                type="number"
                min={0}
                max={4095}
                value={numberInputValue(draft.thresholds.gasRawCriticalAdc)}
                onChange={(e) => updateThreshold('gasRawCriticalAdc', e.target.value)}
                className={inputClass(fieldErrors.gasRawCriticalAdc)}
              />
            </div>

            <div>
              <label htmlFor="temp-min" className="block text-xs font-medium text-slate-700 mb-1">
                DHT11 Min Temperature (°C)
              </label>
              <input
                id="temp-min"
                type="number"
                step="any"
                value={numberInputValue(draft.thresholds.tempMinWarningC)}
                onChange={(e) => updateThreshold('tempMinWarningC', e.target.value)}
                className={inputClass(fieldErrors.tempMinWarningC)}
              />
            </div>

            <div>
              <label htmlFor="temp-max" className="block text-xs font-medium text-slate-700 mb-1">
                DHT11 Max Temperature (°C)
              </label>
              <input
                id="temp-max"
                type="number"
                step="any"
                value={numberInputValue(draft.thresholds.tempMaxWarningC)}
                onChange={(e) => updateThreshold('tempMaxWarningC', e.target.value)}
                className={inputClass(fieldErrors.tempMaxWarningC)}
              />
            </div>

            <div>
              <label htmlFor="hum-min" className="block text-xs font-medium text-slate-700 mb-1">
                DHT11 Min Humidity (0–100% RH)
              </label>
              <input
                id="hum-min"
                type="number"
                step="any"
                min={0}
                max={100}
                value={numberInputValue(draft.thresholds.humidityMinWarningPct)}
                onChange={(e) => updateThreshold('humidityMinWarningPct', e.target.value)}
                className={inputClass(fieldErrors.humidityMinWarningPct)}
              />
            </div>

            <div>
              <label htmlFor="hum-max" className="block text-xs font-medium text-slate-700 mb-1">
                DHT11 Max Humidity (0–100% RH)
              </label>
              <input
                id="hum-max"
                type="number"
                step="any"
                min={0}
                max={100}
                value={numberInputValue(draft.thresholds.humidityMaxWarningPct)}
                onChange={(e) => updateThreshold('humidityMaxWarningPct', e.target.value)}
                className={inputClass(fieldErrors.humidityMaxWarningPct)}
              />
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Node & Storage Preferences
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="device-id-input" className="block text-xs font-medium text-slate-700 mb-1">
                Portable Node Identifier
              </label>
              <input
                id="device-id-input"
                type="text"
                value={draft.deviceId}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, deviceId: e.target.value }));
                  setSavedNotice(null);
                }}
                className={inputClass(fieldErrors.deviceId)}
              />
            </div>

            <div>
              <label htmlFor="rtc-tz" className="block text-xs font-medium text-slate-700 mb-1">
                DS3231 RTC Timezone (IST)
              </label>
              <input
                id="rtc-tz"
                type="text"
                readOnly
                value="IST (Asia/Kolkata)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-700 cursor-not-allowed"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Locked to Indian Standard Time (Asia/Kolkata, UTC+05:30) across simulated RTC logs and reports.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div className="flex items-start gap-2.5">
              <input
                id="sd-autosync"
                type="checkbox"
                checked={draft.sdAutoSync}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, sdAutoSync: e.target.checked }));
                  setSavedNotice(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <div>
                <label htmlFor="sd-autosync" className="text-xs font-medium text-slate-800 block">
                  Automatically synchronize MicroSD offline ring buffer when ESP32 connects to API
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  This preference is saved for future-ready node provisioning. Actual MicroSD synchronization requires ESP32 firmware and live backend hardware integration; hardware is currently offline.
                </p>
              </div>
            </div>
          </div>
        </section>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-xs text-rose-900 space-y-1"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 text-rose-700 shrink-0" />
              <span>Please fix the following validation issues before saving:</span>
            </div>
            <ul className="list-disc pl-6 space-y-0.5 text-rose-800">
              {validationErrors.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-900 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B162C] text-white text-xs font-medium hover:bg-[#162947] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h3 className="text-base font-display font-semibold text-slate-900">
              Reset Simulated Demo Data
            </h3>
            <p className="text-xs text-slate-500">
              Restores simulated sensor readings, example testing sessions, and MicroSD demo queue records to their original sample state. Your saved alert threshold preferences remain untouched unless you explicitly choose to reset them.
            </p>
          </div>

          {!confirmResetOpen && (
            <button
              type="button"
              onClick={() => {
                setConfirmResetOpen(true);
                setAlsoResetThresholds(false);
                setResetNotice(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-medium text-rose-800 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>

        {confirmResetOpen && (
          <div
            role="dialog"
            aria-label="Confirm demo data reset"
            className="border border-amber-200 bg-amber-50/70 rounded-lg p-4 space-y-3"
          >
            <p className="text-xs font-medium text-slate-900">
              Confirm resetting simulated sensor readings, testing sessions, and MicroSD demo records to original example data?
            </p>

            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoResetThresholds}
                onChange={(e) => setAlsoResetThresholds(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-600"
              />
              <span>Also reset my saved alert threshold preferences to provisional demo defaults</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-medium hover:bg-rose-800 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{resetting ? 'Resetting...' : 'Confirm Reset'}</span>
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setConfirmResetOpen(false);
                  setAlsoResetThresholds(false);
                }}
                className="inline-flex items-center px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {resetNotice && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 text-xs text-emerald-900 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{resetNotice}</span>
          </div>
        )}
      </section>
    </div>
  );
};
