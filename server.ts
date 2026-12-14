import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AppSettings,
  EnvironmentProfileId,
  OfflineSyncRecord,
  TelemetryReading,
  TestingSession,
} from './src/types/portair.ts';
import {
  adcToBaselineRatio,
  adcToMillivolts,
  createInitialOfflineSyncQueue,
  createInitialTestingSessions,
  DEFAULT_SETTINGS,
  ENVIRONMENT_PROFILES,
  generateHistoricalSeries,
  validateEsp32Payload,
} from './src/utils/telemetry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerStore {
  sessions: TestingSession[];
  syncQueue: OfflineSyncRecord[];
  settings: AppSettings;
  ingestedTestPackets: TelemetryReading[];
}

const store: ServerStore = {
  sessions: createInitialTestingSessions(),
  syncQueue: createInitialOfflineSyncQueue(),
  settings: { ...DEFAULT_SETTINGS, thresholds: { ...DEFAULT_SETTINGS.thresholds } },
  ingestedTestPackets: [],
};

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'PORTAIR Environmental Monitoring API',
      hardwareConnected: false,
      mode: 'demo-simulation',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/state', (_req, res) => {
    res.json({
      hardwareConnected: false,
      sessions: store.sessions,
      syncQueue: store.syncQueue,
      settings: store.settings,
      ingestedTestPacketsCount: store.ingestedTestPackets.length,
    });
  });

  app.post('/api/telemetry', (req, res) => {
    const validation = validateEsp32Payload(req.body);
    if (!validation.valid) {
      res.status(400).json({
        accepted: false,
        errors: validation.errors,
      });
      return;
    }

    const body = req.body as {
      deviceId: string;
      environmentId?: EnvironmentProfileId;
      rtcTimestamp?: string;
      particulateMassUgM3: number;
      gasResponseRaw: number;
      temperatureC: number;
      humidityPct: number;
    };

    const envId: EnvironmentProfileId =
      body.environmentId && ENVIRONMENT_PROFILES[body.environmentId]
        ? body.environmentId
        : 'traffic';

    const reading: TelemetryReading = {
      id: `api-${Date.now()}`,
      deviceId: body.deviceId.trim(),
      environmentId: envId,
      rtcTimestamp: body.rtcTimestamp || new Date().toISOString(),
      particulateMassUgM3: Number(body.particulateMassUgM3.toFixed(1)),
      gasResponseRaw: Math.round(body.gasResponseRaw),
      gasVoltageMv: adcToMillivolts(body.gasResponseRaw),
      gasBaselineRatio: adcToBaselineRatio(body.gasResponseRaw),
      temperatureC: Number(body.temperatureC.toFixed(1)),
      humidityPct: Number(body.humidityPct.toFixed(1)),
      sdSynced: true,
      isDemoData: true,
    };

    store.ingestedTestPackets = [reading, ...store.ingestedTestPackets].slice(0, 50);

    res.status(201).json({
      accepted: true,
      hardwareConnected: false,
      hardwareCommunication: false,
      note: 'Validated by ESP32 ingestion schema (software simulation test only — no real hardware connected)',
      reading,
    });
  });

  app.post('/api/sessions', (req, res) => {
    const { title, siteName, environmentId, operatorName, notes, sampleCount } = req.body ?? {};
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof siteName !== 'string' ||
      !siteName.trim() ||
      typeof operatorName !== 'string' ||
      !operatorName.trim()
    ) {
      res.status(400).json({ error: 'Title, site name, and operator name are required.' });
      return;
    }

    const envId: EnvironmentProfileId =
      typeof environmentId === 'string' && environmentId in ENVIRONMENT_PROFILES
        ? (environmentId as EnvironmentProfileId)
        : 'traffic';

    const count =
      typeof sampleCount === 'number' && sampleCount >= 6 && sampleCount <= 60
        ? Math.round(sampleCount)
        : 12;

    const nowMs = Date.now();
    const newSession: TestingSession = {
      id: `sess-${envId}-${nowMs}`,
      title: title.trim(),
      siteName: siteName.trim(),
      environmentId: envId,
      operatorName: operatorName.trim(),
      deviceId: store.settings.deviceId,
      status: 'completed',
      startedAt: new Date(nowMs - count * 120_000).toISOString(),
      endedAt: new Date(nowMs).toISOString(),
      sampleCount: count,
      notes: typeof notes === 'string' ? notes.trim() : '',
      readings: generateHistoricalSeries(envId, count, 2, nowMs, store.settings.deviceId),
      isDemoData: true,
    };

    store.sessions = [newSession, ...store.sessions];
    res.status(201).json({ session: newSession });
  });

  app.delete('/api/sessions/:id', (req, res) => {
    const before = store.sessions.length;
    store.sessions = store.sessions.filter((s) => s.id !== req.params.id);
    if (store.sessions.length === before) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json({ deleted: true, id: req.params.id });
  });

  app.post('/api/sync/microsd', (_req, res) => {
    let syncedBatches = 0;
    let syncedRecords = 0;
    store.syncQueue = store.syncQueue.map((item) => {
      if (item.status === 'pending_sd') {
        syncedBatches += 1;
        syncedRecords += item.recordCount;
        return { ...item, status: 'synced_to_server' };
      }
      return item;
    });
    res.json({
      hardwareConnected: false,
      simulatedOnly: true,
      syncedBatches,
      syncedRecords,
      syncQueue: store.syncQueue,
    });
  });

  app.put('/api/settings', (req, res) => {
    const incoming = req.body as Partial<AppSettings>;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload' });
      return;
    }
    store.settings = {
      ...store.settings,
      ...incoming,
      rtcTimezone: DEFAULT_SETTINGS.rtcTimezone,
      thresholds: {
        ...store.settings.thresholds,
        ...(incoming.thresholds ?? {}),
      },
    };
    res.json({ settings: store.settings });
  });

  app.post('/api/reset-demo', (req, res) => {
    const resetThresholds = Boolean((req.body as { resetThresholds?: boolean } | undefined)?.resetThresholds);
    store.sessions = createInitialTestingSessions();
    store.syncQueue = createInitialOfflineSyncQueue();
    if (resetThresholds) {
      store.settings = { ...DEFAULT_SETTINGS, thresholds: { ...DEFAULT_SETTINGS.thresholds } };
    }
    store.ingestedTestPackets = [];
    res.json({
      sessions: store.sessions,
      syncQueue: store.syncQueue,
      settings: store.settings,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`PORTAIR server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start PORTAIR server:', err);
  process.exit(1);
});
