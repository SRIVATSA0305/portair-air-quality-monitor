import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  EnvironmentProfileId,
  NavigationPage,
  OfflineSyncRecord,
  TelemetryReading,
  TestingSession,
} from './types/portair.ts';
import {
  createInitialOfflineSyncQueue,
  createInitialTestingSessions,
  DEFAULT_SETTINGS,
  extractAlertsFromReadings,
  generateHistoricalSeries,
  generateReadingAt,
} from './utils/telemetry.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { LiveMonitoringView } from './views/LiveMonitoringView.tsx';
import { AnalyticsView } from './views/AnalyticsView.tsx';
import { TestingSessionsView } from './views/TestingSessionsView.tsx';
import { ReportsView } from './views/ReportsView.tsx';
import { DeviceManagementView } from './views/DeviceManagementView.tsx';
import { SettingsView } from './views/SettingsView.tsx';

const STORAGE_KEYS = {
  sessions: 'portair_demo_sessions_v2',
  settings: 'portair_demo_settings_v2',
  syncQueue: 'portair_demo_sync_v2',
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [environmentId, setEnvironmentId] = useState<EnvironmentProfileId>('traffic');

  const [settings, setSettings] = useState<AppSettings>(() =>
    readLocalJson(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  );
  const [sessions, setSessions] = useState<TestingSession[]>(() =>
    readLocalJson(STORAGE_KEYS.sessions, createInitialTestingSessions()),
  );
  const [syncQueue, setSyncQueue] = useState<OfflineSyncRecord[]>(() =>
    readLocalJson(STORAGE_KEYS.syncQueue, createInitialOfflineSyncQueue()),
  );

  const [selectedReportSessionId, setSelectedReportSessionId] = useState<string>(
    () => sessions[0]?.id ?? '',
  );

  const [dashboardSeriesByEnv, setDashboardSeriesByEnv] = useState<
    Record<EnvironmentProfileId, TelemetryReading[]>
  >(() => ({
    traffic: generateHistoricalSeries('traffic', 24, 30),
    industrial: generateHistoricalSeries('industrial', 24, 30),
    waste: generateHistoricalSeries('waste', 24, 30),
    campus: generateHistoricalSeries('campus', 24, 30),
  }));

  const [liveReadings, setLiveReadings] = useState<TelemetryReading[]>(() =>
    generateHistoricalSeries('traffic', 18, 1, Date.now()),
  );
  const [isStreaming, setIsStreaming] = useState(true);
  const [intervalMs, setIntervalMs] = useState(settings.samplingIntervalMs || 2000);
  const stepCounterRef = useRef(25);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      window.localStorage.setItem(STORAGE_KEYS.syncQueue, JSON.stringify(syncQueue));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions, settings, syncQueue]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        // Hydrate server state only if local storage wasn't customized yet
        if (!window.localStorage.getItem(STORAGE_KEYS.sessions) && Array.isArray(data.sessions)) {
          setSessions(data.sessions);
        }
        if (!window.localStorage.getItem(STORAGE_KEYS.syncQueue) && Array.isArray(data.syncQueue)) {
          setSyncQueue(data.syncQueue);
        }
      })
      .catch(() => {
        // Offline / preview fallback silently keeps deterministic seed state
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const appendSimulatedSample = (targetEnv: EnvironmentProfileId) => {
    stepCounterRef.current += 1;
    const nextReading = generateReadingAt(
      targetEnv,
      new Date().toISOString(),
      stepCounterRef.current,
      settings.deviceId,
      stepCounterRef.current * 1.73,
    );

    setLiveReadings((prev) => [...prev.slice(-29), nextReading]);
    setDashboardSeriesByEnv((prev) => ({
      ...prev,
      [targetEnv]: [...prev[targetEnv].slice(-29), nextReading],
    }));
  };

  useEffect(() => {
    if (!isStreaming || activePage !== 'live') return;
    const timer = window.setInterval(() => {
      appendSimulatedSample(environmentId);
    }, intervalMs);
    return () => window.clearInterval(timer);
  });

  const handleEnvironmentChange = (nextEnv: EnvironmentProfileId) => {
    setEnvironmentId(nextEnv);
    setLiveReadings(generateHistoricalSeries(nextEnv, 18, 1, Date.now(), settings.deviceId));
  };

  const currentDashboardReadings = dashboardSeriesByEnv[environmentId];
  const currentAlerts = useMemo(
    () => extractAlertsFromReadings(currentDashboardReadings, settings.thresholds),
    [currentDashboardReadings, settings.thresholds],
  );
  const pendingSdCount = syncQueue.filter((b) => b.status === 'pending_sd').length;

  const handleCreateSession = async (payload: {
    title: string;
    siteName: string;
    environmentId: EnvironmentProfileId;
    operatorName: string;
    notes: string;
    sampleCount: number;
  }) => {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { session: TestingSession };
        setSessions((prev) => [data.session, ...prev]);
        setSelectedReportSessionId(data.session.id);
        return;
      }
    } catch {
      // Fallback to client-side creation if server unavailable
    }

    const nowMs = Date.now();
    const localSession: TestingSession = {
      id: `sess-${payload.environmentId}-${nowMs}`,
      title: payload.title,
      siteName: payload.siteName,
      environmentId: payload.environmentId,
      operatorName: payload.operatorName,
      deviceId: settings.deviceId,
      status: 'completed',
      startedAt: new Date(nowMs - payload.sampleCount * 120_000).toISOString(),
      endedAt: new Date(nowMs).toISOString(),
      sampleCount: payload.sampleCount,
      notes: payload.notes,
      readings: generateHistoricalSeries(
        payload.environmentId,
        payload.sampleCount,
        2,
        nowMs,
        settings.deviceId,
      ),
      isDemoData: true,
    };
    setSessions((prev) => [localSession, ...prev]);
    setSelectedReportSessionId(localSession.id);
  };

  const handleDeleteSession = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    fetch(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const handleSimulateMicroSdSync = async () => {
    try {
      const res = await fetch('/api/sync/microsd', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as {
          syncedBatches: number;
          syncedRecords: number;
          syncQueue: OfflineSyncRecord[];
        };
        setSyncQueue(data.syncQueue);
        return { syncedBatches: data.syncedBatches, syncedRecords: data.syncedRecords };
      }
    } catch {
      // Fallback local update
    }
    let syncedBatches = 0;
    let syncedRecords = 0;
    setSyncQueue((prev) =>
      prev.map((item) => {
        if (item.status === 'pending_sd') {
          syncedBatches += 1;
          syncedRecords += item.recordCount;
          return { ...item, status: 'synced_to_server' };
        }
        return item;
      }),
    );
    return { syncedBatches, syncedRecords };
  };

  const handleTestApiIngestion = async () => {
    const sample = generateReadingAt(environmentId, new Date().toISOString(), 77, settings.deviceId);
    try {
      const res = await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: sample.deviceId,
          environmentId: sample.environmentId,
          rtcTimestamp: sample.rtcTimestamp,
          particulateMassUgM3: sample.particulateMassUgM3,
          gasResponseRaw: sample.gasResponseRaw,
          temperatureC: sample.temperatureC,
          humidityPct: sample.humidityPct,
        }),
      });
      const data = await res.json();
      if (res.ok && data.accepted) {
        return {
          ok: true,
          message: `Software schema test passed on POST /api/telemetry (${sample.particulateMassUgM3} µg/m³, ${sample.gasResponseRaw} ADC). Hardware remains offline — no real ESP32 communication occurred.`,
        };
      }
      return { ok: false, message: 'Server rejected test telemetry packet.' };
    } catch {
      return { ok: false, message: 'Unable to reach /api/telemetry endpoint.' };
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const normalized: AppSettings = {
      ...next,
      deviceId: next.deviceId.trim(),
      rtcTimezone: DEFAULT_SETTINGS.rtcTimezone,
      thresholds: { ...next.thresholds },
    };
    setSettings(normalized);
    setIntervalMs(normalized.samplingIntervalMs);
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
      });
    } catch {
      // Local storage persistence already succeeded for demo mode
    }
  };

  const handleResetDemoData = async (options?: { resetThresholds?: boolean }) => {
    const shouldResetThresholds = Boolean(options?.resetThresholds);
    const activeDeviceId = shouldResetThresholds ? DEFAULT_SETTINGS.deviceId : settings.deviceId;
    const defaultSessions = createInitialTestingSessions();
    const defaultQueue = createInitialOfflineSyncQueue();

    setSessions(defaultSessions);
    setSyncQueue(defaultQueue);
    setSelectedReportSessionId(defaultSessions[0]?.id ?? '');
    stepCounterRef.current = 25;
    setDashboardSeriesByEnv({
      traffic: generateHistoricalSeries('traffic', 24, 30, undefined, activeDeviceId),
      industrial: generateHistoricalSeries('industrial', 24, 30, undefined, activeDeviceId),
      waste: generateHistoricalSeries('waste', 24, 30, undefined, activeDeviceId),
      campus: generateHistoricalSeries('campus', 24, 30, undefined, activeDeviceId),
    });
    setLiveReadings(generateHistoricalSeries(environmentId, 18, 1, Date.now(), activeDeviceId));

    window.localStorage.removeItem(STORAGE_KEYS.sessions);
    window.localStorage.removeItem(STORAGE_KEYS.syncQueue);

    if (shouldResetThresholds) {
      const freshSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        thresholds: { ...DEFAULT_SETTINGS.thresholds },
      };
      setSettings(freshSettings);
      setIntervalMs(freshSettings.samplingIntervalMs);
      window.localStorage.removeItem(STORAGE_KEYS.settings);
    }

    try {
      await fetch('/api/reset-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetThresholds: shouldResetThresholds }),
      });
    } catch {
      // Local reset already completed
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeAlertsCount={currentAlerts.length}
        pendingSdCount={pendingSdCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickSimulate={() => appendSimulatedSample(environmentId)}
          deviceId={settings.deviceId}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              environmentId={environmentId}
              onChangeEnvironment={handleEnvironmentChange}
              readings={currentDashboardReadings}
              alerts={currentAlerts}
              thresholds={settings.thresholds}
              syncQueue={syncQueue}
              deviceId={settings.deviceId}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'live' && (
            <LiveMonitoringView
              environmentId={environmentId}
              onChangeEnvironment={handleEnvironmentChange}
              liveReadings={liveReadings}
              isStreaming={isStreaming}
              onToggleStreaming={() => setIsStreaming((v) => !v)}
              intervalMs={intervalMs}
              onChangeIntervalMs={setIntervalMs}
              onInjectSample={() => appendSimulatedSample(environmentId)}
              onClearStream={() =>
                setLiveReadings(
                  generateHistoricalSeries(environmentId, 6, 1, Date.now(), settings.deviceId),
                )
              }
              thresholds={settings.thresholds}
            />
          )}

          {activePage === 'analytics' && (
            <AnalyticsView
              environmentId={environmentId}
              onChangeEnvironment={handleEnvironmentChange}
              thresholds={settings.thresholds}
            />
          )}

          {activePage === 'sessions' && (
            <TestingSessionsView
              sessions={sessions}
              onCreateSession={handleCreateSession}
              onDeleteSession={handleDeleteSession}
              onOpenReportForSession={(id) => {
                setSelectedReportSessionId(id);
                setActivePage('reports');
              }}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'reports' && (
            <ReportsView
              sessions={sessions}
              selectedSessionId={selectedReportSessionId}
              onSelectSessionId={setSelectedReportSessionId}
              thresholds={settings.thresholds}
            />
          )}

          {activePage === 'devices' && (
            <DeviceManagementView
              deviceId={settings.deviceId}
              syncQueue={syncQueue}
              onSimulateMicroSdSync={handleSimulateMicroSdSync}
              onTestApiIngestion={handleTestApiIngestion}
            />
          )}

          {activePage === 'settings' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
