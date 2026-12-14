import type {
  AlertEvent,
  AppSettings,
  EnvironmentProfile,
  EnvironmentProfileId,
  HardwareModuleSpec,
  MetricSummaryStats,
  OfflineSyncRecord,
  ReadingEvaluation,
  SeverityLevel,
  TestingSession,
  TelemetryReading,
  ThresholdConfig,
} from '../types/portair.ts';

export const ENVIRONMENT_PROFILES: Record<EnvironmentProfileId, EnvironmentProfile> = {
  traffic: {
    id: 'traffic',
    name: 'Traffic Corridor',
    shortName: 'Traffic',
    description: 'Roadside junctions and high-density commuter corridors with intermittent exhaust plumes.',
    typicalConditions: 'Elevated particulate resuspension and variable raw gas response during peak hours.',
    baselines: {
      particulateMassUgM3: 68.4,
      particulateVariance: 24,
      gasResponseRaw: 1940,
      gasVariance: 420,
      temperatureC: 30.2,
      temperatureVariance: 2.2,
      humidityPct: 54.0,
      humidityVariance: 6.5,
    },
  },
  industrial: {
    id: 'industrial',
    name: 'Industrial Environment',
    shortName: 'Industrial',
    description: 'Manufacturing perimeter, workshop bays, and loading docks with process emissions.',
    typicalConditions: 'Sustained particulate load and sharp VOC/smoke gas-response spikes.',
    baselines: {
      particulateMassUgM3: 104.2,
      particulateVariance: 36,
      gasResponseRaw: 2480,
      gasVariance: 510,
      temperatureC: 32.8,
      temperatureVariance: 2.8,
      humidityPct: 48.0,
      humidityVariance: 7.0,
    },
  },
  waste: {
    id: 'waste',
    name: 'Waste Disposal Area',
    shortName: 'Waste Site',
    description: 'Municipal transfer stations and landfill perimeters with organic decomposition vapors.',
    typicalConditions: 'High MQ-135 raw response variability paired with elevated ambient humidity.',
    baselines: {
      particulateMassUgM3: 82.6,
      particulateVariance: 28,
      gasResponseRaw: 2790,
      gasVariance: 540,
      temperatureC: 29.5,
      temperatureVariance: 2.4,
      humidityPct: 71.0,
      humidityVariance: 8.0,
    },
  },
  campus: {
    id: 'campus',
    name: 'Schools & Colleges',
    shortName: 'Schools & Colleges',
    description: 'Classroom courtyards, campus walkways, and student drop-off zones.',
    typicalConditions: 'Moderate baseline particulate concentration with mild morning pickup variance.',
    baselines: {
      particulateMassUgM3: 31.8,
      particulateVariance: 11,
      gasResponseRaw: 1180,
      gasVariance: 210,
      temperatureC: 26.4,
      temperatureVariance: 1.6,
      humidityPct: 58.0,
      humidityVariance: 5.0,
    },
  },
};

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  particulateWarningUgM3: 65,
  particulateCriticalUgM3: 120,
  gasRawWarningAdc: 2200,
  gasRawCriticalAdc: 2900,
  tempMaxWarningC: 36,
  tempMinWarningC: 10,
  humidityMaxWarningPct: 78,
  humidityMinWarningPct: 25,
};

export const DEFAULT_SETTINGS: AppSettings = {
  thresholds: DEFAULT_THRESHOLDS,
  samplingIntervalMs: 2000,
  sdAutoSync: true,
  rtcTimezone: 'Asia/Kolkata (IST, UTC+05:30)',
  deviceApiEndpoint: '/api/telemetry',
  deviceId: 'PORTAIR-ESP32-01',
};

export const HARDWARE_MODULES: HardwareModuleSpec[] = [
  {
    id: 'esp32',
    name: 'ESP32 DevKit V1',
    role: 'Main Wi-Fi / BLE Microcontroller (3.3V Logic)',
    interfaceBus: 'Dual-Core Xtensa LX6 · HTTP/REST',
    pins: '30-pin DevKit V1 Header (3.3V GPIO)',
    measurementScope: 'Coordinates sensor polling, local SD buffering, and API synchronization',
    accuracyNote: 'Hardware offline and not connected yet; dashboard displays simulated DEMO DATA only.',
    connectionStatus: 'not_connected_demo',
  },
  {
    id: 'mpm30-c4',
    name: 'MPM30-C4 Particulate Sensor',
    role: 'General Particulate Mass Sensor',
    interfaceBus: 'UART / PWM',
    pins: 'ESP32 UART pins & connector order pending hardware verification (level-shift 5V UART)',
    measurementScope: 'General particulate mass concentration in µg/m³',
    accuracyNote: 'Outputs general particulate mass (µg/m³) only — never PM1.0, PM2.5, or PM10. 5V UART signal must never connect directly to 3.3V ESP32 GPIO.',
    connectionStatus: 'not_connected_demo',
  },
  {
    id: 'mq-135',
    name: 'MQ-135 Gas-Response Sensor',
    role: 'Broad-Spectrum Analog Gas Sensor',
    interfaceBus: '12-bit Analog ADC',
    pins: 'AOUT GPIO34 (voltage divider) · Heater VCC 5V',
    measurementScope: 'Raw analog ADC response (0–4095) and voltage (mV)',
    accuracyNote: 'Reports raw gas-response readings only; individual gas ppm or CO2 concentrations require chamber calibration.',
    connectionStatus: 'not_connected_demo',
  },
  {
    id: 'dht11',
    name: 'DHT11 Climate Sensor',
    role: 'Ambient Temperature & Humidity',
    interfaceBus: 'Single-Wire Digital',
    pins: 'DATA GPIO4 · 3.3V',
    measurementScope: 'Temperature (°C) and Relative Humidity (% RH)',
    accuracyNote: 'Nominal ±2 °C temperature and ±5% RH resolution across 0–50 °C.',
    connectionStatus: 'not_connected_demo',
  },
  {
    id: 'ds3231',
    name: 'DS3231 Real-Time Clock',
    role: 'Battery-Backed Precision RTC',
    interfaceBus: 'I2C (0x68)',
    pins: 'SDA GPIO21 · SCL GPIO22 · 3.3V',
    measurementScope: 'IST (Asia/Kolkata) timestamping during offline field deployments',
    accuracyNote: 'Maintains ±2 ppm clock stability even without Wi-Fi connectivity; currently simulated.',
    connectionStatus: 'not_connected_demo',
  },
  {
    id: 'microsd',
    name: 'MicroSD Card Module',
    role: 'Local Offline Ring-Buffer Storage',
    interfaceBus: 'SPI Bus',
    pins: 'CS GPIO5 · MOSI 23 · MISO 19 · SCK 18',
    measurementScope: 'Offline telemetry queuing when network coverage is unavailable',
    accuracyNote: 'Stores buffered offline logs on removable storage; current queue is software-simulated.',
    connectionStatus: 'not_connected_demo',
  },
];

export function adcToMillivolts(adc: number): number {
  const clamped = Math.max(0, Math.min(4095, Math.round(adc)));
  return Math.round((clamped / 4095) * 3300);
}

export function adcToBaselineRatio(adc: number, cleanAirAdc = 950): number {
  const safeClean = Math.max(200, cleanAirAdc);
  const ratio = Math.max(0.2, adc / safeClean);
  return Number(ratio.toFixed(2));
}

/**
 * Deterministic pseudo-random helper so initial seed series and unit tests are reproducible.
 */
export function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateReadingAt(
  environmentId: EnvironmentProfileId,
  timestampIso: string,
  stepIndex: number,
  deviceId = 'PORTAIR-ESP32-01',
  jitterSeed?: number,
): TelemetryReading {
  const profile = ENVIRONMENT_PROFILES[environmentId];
  const base = profile.baselines;
  const n1 = jitterSeed !== undefined ? seededNoise(jitterSeed + stepIndex * 1.13) : seededNoise(stepIndex * 3.7 + 1);
  const n2 = jitterSeed !== undefined ? seededNoise(jitterSeed + stepIndex * 2.41) : seededNoise(stepIndex * 5.3 + 2);
  const n3 = jitterSeed !== undefined ? seededNoise(jitterSeed + stepIndex * 3.17) : seededNoise(stepIndex * 7.1 + 3);
  const n4 = jitterSeed !== undefined ? seededNoise(jitterSeed + stepIndex * 4.09) : seededNoise(stepIndex * 9.3 + 4);

  const waveSlow = Math.sin(stepIndex * 0.28);
  const waveFast = Math.cos(stepIndex * 0.65);

  const particulateRaw =
    base.particulateMassUgM3 +
    waveSlow * (base.particulateVariance * 0.6) +
    (n1 - 0.5) * base.particulateVariance;

  const gasRaw =
    base.gasResponseRaw +
    waveFast * (base.gasVariance * 0.45) +
    (n2 - 0.5) * base.gasVariance;

  const tempRaw =
    base.temperatureC +
    Math.sin(stepIndex * 0.14) * (base.temperatureVariance * 0.6) +
    (n3 - 0.5) * base.temperatureVariance;

  const humRaw =
    base.humidityPct -
    Math.sin(stepIndex * 0.14) * (base.humidityVariance * 0.5) +
    (n4 - 0.5) * base.humidityVariance;

  const gasResponseRaw = Math.max(250, Math.min(4095, Math.round(gasRaw)));
  const particulateMassUgM3 = Number(Math.max(4, particulateRaw).toFixed(1));
  const temperatureC = Number(Math.max(5, Math.min(50, tempRaw)).toFixed(1));
  const humidityPct = Number(Math.max(18, Math.min(95, humRaw)).toFixed(1));

  return {
    id: `demo-${environmentId}-${stepIndex}-${Math.round(n1 * 10000)}`,
    deviceId,
    environmentId,
    rtcTimestamp: timestampIso,
    particulateMassUgM3,
    gasResponseRaw,
    gasVoltageMv: adcToMillivolts(gasResponseRaw),
    gasBaselineRatio: adcToBaselineRatio(gasResponseRaw),
    temperatureC,
    humidityPct,
    sdSynced: true,
    isDemoData: true,
  };
}

export function generateHistoricalSeries(
  environmentId: EnvironmentProfileId,
  points = 24,
  intervalMinutes = 30,
  endTimeMs = Date.UTC(2026, 11, 13, 14, 0, 0),
  deviceId = 'PORTAIR-ESP32-01',
): TelemetryReading[] {
  const result: TelemetryReading[] = [];
  for (let i = 0; i < points; i++) {
    const ts = new Date(endTimeMs - (points - 1 - i) * intervalMinutes * 60_000).toISOString();
    result.push(generateReadingAt(environmentId, ts, i + 1, deviceId, 42));
  }
  return result;
}

export function evaluateReading(
  reading: TelemetryReading,
  thresholds: ThresholdConfig = DEFAULT_THRESHOLDS,
): ReadingEvaluation {
  const reasons: string[] = [];

  let particulate: SeverityLevel = 'nominal';
  if (reading.particulateMassUgM3 >= thresholds.particulateCriticalUgM3) {
    particulate = 'critical';
    reasons.push(`Particulate mass (${reading.particulateMassUgM3} µg/m³) exceeds critical limit (${thresholds.particulateCriticalUgM3} µg/m³)`);
  } else if (reading.particulateMassUgM3 >= thresholds.particulateWarningUgM3) {
    particulate = 'warning';
    reasons.push(`Particulate mass (${reading.particulateMassUgM3} µg/m³) exceeds warning limit (${thresholds.particulateWarningUgM3} µg/m³)`);
  }

  let gas: SeverityLevel = 'nominal';
  if (reading.gasResponseRaw >= thresholds.gasRawCriticalAdc) {
    gas = 'critical';
    reasons.push(`MQ-135 raw response (${reading.gasResponseRaw} ADC) exceeds critical limit (${thresholds.gasRawCriticalAdc} ADC)`);
  } else if (reading.gasResponseRaw >= thresholds.gasRawWarningAdc) {
    gas = 'warning';
    reasons.push(`MQ-135 raw response (${reading.gasResponseRaw} ADC) exceeds warning limit (${thresholds.gasRawWarningAdc} ADC)`);
  }

  let temperature: SeverityLevel = 'nominal';
  if (reading.temperatureC > thresholds.tempMaxWarningC || reading.temperatureC < thresholds.tempMinWarningC) {
    temperature = 'warning';
    reasons.push(`Temperature (${reading.temperatureC} °C) outside comfort band (${thresholds.tempMinWarningC}–${thresholds.tempMaxWarningC} °C)`);
  }

  let humidity: SeverityLevel = 'nominal';
  if (reading.humidityPct > thresholds.humidityMaxWarningPct || reading.humidityPct < thresholds.humidityMinWarningPct) {
    humidity = 'warning';
    reasons.push(`Humidity (${reading.humidityPct}% RH) outside target band (${thresholds.humidityMinWarningPct}–${thresholds.humidityMaxWarningPct}%)`);
  }

  const levels = [particulate, gas, temperature, humidity];
  const overall: SeverityLevel = levels.includes('critical')
    ? 'critical'
    : levels.includes('warning')
      ? 'warning'
      : 'nominal';

  return {
    overall,
    particulate,
    gas,
    temperature,
    humidity,
    reasons,
  };
}

export function extractAlertsFromReadings(
  readings: TelemetryReading[],
  thresholds: ThresholdConfig = DEFAULT_THRESHOLDS,
): AlertEvent[] {
  const alerts: AlertEvent[] = [];
  for (let i = readings.length - 1; i >= 0; i--) {
    const r = readings[i];
    const evalResult = evaluateReading(r, thresholds);
    if (evalResult.particulate !== 'nominal') {
      alerts.push({
        id: `alert-pm-${r.id}`,
        timestamp: r.rtcTimestamp,
        environmentId: r.environmentId,
        parameter: 'Particulate Mass (MPM30-C4)',
        severity: evalResult.particulate,
        valueLabel: `${r.particulateMassUgM3.toFixed(1)} µg/m³`,
        thresholdLabel: `${evalResult.particulate === 'critical' ? thresholds.particulateCriticalUgM3 : thresholds.particulateWarningUgM3} µg/m³`,
        message: `General particulate mass concentration reached ${r.particulateMassUgM3.toFixed(1)} µg/m³`,
        isDemoData: true,
      });
    }
    if (evalResult.gas !== 'nominal') {
      alerts.push({
        id: `alert-gas-${r.id}`,
        timestamp: r.rtcTimestamp,
        environmentId: r.environmentId,
        parameter: 'Raw Gas Response (MQ-135)',
        severity: evalResult.gas,
        valueLabel: `${r.gasResponseRaw} ADC (${r.gasVoltageMv} mV)`,
        thresholdLabel: `${evalResult.gas === 'critical' ? thresholds.gasRawCriticalAdc : thresholds.gasRawWarningAdc} ADC`,
        message: `Raw gas sensor response elevated at ${r.gasResponseRaw} ADC`,
        isDemoData: true,
      });
    }
    if (evalResult.temperature !== 'nominal') {
      alerts.push({
        id: `alert-temp-${r.id}`,
        timestamp: r.rtcTimestamp,
        environmentId: r.environmentId,
        parameter: 'Temperature (DHT11)',
        severity: 'warning',
        valueLabel: `${r.temperatureC.toFixed(1)} °C`,
        thresholdLabel: `${thresholds.tempMinWarningC}–${thresholds.tempMaxWarningC} °C`,
        message: `Ambient temperature outside configured range (${r.temperatureC.toFixed(1)} °C)`,
        isDemoData: true,
      });
    }
    if (evalResult.humidity !== 'nominal') {
      alerts.push({
        id: `alert-hum-${r.id}`,
        timestamp: r.rtcTimestamp,
        environmentId: r.environmentId,
        parameter: 'Humidity (DHT11)',
        severity: 'warning',
        valueLabel: `${r.humidityPct.toFixed(1)}% RH`,
        thresholdLabel: `${thresholds.humidityMinWarningPct}–${thresholds.humidityMaxWarningPct}%`,
        message: `Ambient relative humidity outside configured range (${r.humidityPct.toFixed(1)}%)`,
        isDemoData: true,
      });
    }
  }
  return alerts;
}

export function computeMetricStats(values: number[]): MetricSummaryStats {
  if (values.length === 0) {
    return { min: 0, mean: 0, median: 0, p95: 0, max: 0, count: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  const p95Idx = Math.min(sorted.length - 1, Math.floor(0.95 * (sorted.length - 1)));
  return {
    min: Number(sorted[0].toFixed(2)),
    mean: Number((sum / sorted.length).toFixed(2)),
    median: Number(median.toFixed(2)),
    p95: Number(sorted[p95Idx].toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
    count: sorted.length,
  };
}

export function createInitialTestingSessions(): TestingSession[] {
  const baseTime = Date.UTC(2026, 11, 13, 3, 0, 0); // 08:30 IST
  return [
    {
      id: 'sess-traffic-01',
      title: 'Example: Morning Peak Junction Survey',
      siteName: 'Example Site — Urban Traffic Junction A',
      environmentId: 'traffic',
      operatorName: 'Example Operator A',
      deviceId: 'PORTAIR-ESP32-01',
      status: 'completed',
      startedAt: new Date(baseTime).toISOString(),
      endedAt: new Date(baseTime + 45 * 60_000).toISOString(),
      sampleCount: 16,
      notes: 'DEMO EXAMPLE ONLY: Simulated roadside survey profile (not an actual field measurement).',
      readings: generateHistoricalSeries('traffic', 16, 3, baseTime + 45 * 60_000),
      isDemoData: true,
    },
    {
      id: 'sess-campus-02',
      title: 'Example: Campus Courtyard Baseline Check',
      siteName: 'Example Site — College Courtyard Zone B',
      environmentId: 'campus',
      operatorName: 'Example Operator B',
      deviceId: 'PORTAIR-ESP32-01',
      status: 'completed',
      startedAt: new Date(baseTime + 2 * 3600_000).toISOString(),
      endedAt: new Date(baseTime + 2.5 * 3600_000).toISOString(),
      sampleCount: 12,
      notes: 'DEMO EXAMPLE ONLY: Simulated campus transit baseline (not an actual field measurement).',
      readings: generateHistoricalSeries('campus', 12, 3, baseTime + 2.5 * 3600_000),
      isDemoData: true,
    },
    {
      id: 'sess-industrial-03',
      title: 'Example: Industrial Shed Perimeter Run',
      siteName: 'Example Site — Industrial Estate Sector C',
      environmentId: 'industrial',
      operatorName: 'Example Operator C',
      deviceId: 'PORTAIR-ESP32-01',
      status: 'completed',
      startedAt: new Date(baseTime + 4 * 3600_000).toISOString(),
      endedAt: new Date(baseTime + 4.75 * 3600_000).toISOString(),
      sampleCount: 18,
      notes: 'DEMO EXAMPLE ONLY: Simulated industrial perimeter sweep (not an actual field measurement).',
      readings: generateHistoricalSeries('industrial', 18, 3, baseTime + 4.75 * 3600_000),
      isDemoData: true,
    },
    {
      id: 'sess-waste-04',
      title: 'Example: Transfer Station Perimeter Log',
      siteName: 'Example Site — Waste Transfer Yard D',
      environmentId: 'waste',
      operatorName: 'Example Operator D',
      deviceId: 'PORTAIR-ESP32-01',
      status: 'completed',
      startedAt: new Date(baseTime + 5.5 * 3600_000).toISOString(),
      endedAt: new Date(baseTime + 6 * 3600_000).toISOString(),
      sampleCount: 14,
      notes: 'DEMO EXAMPLE ONLY: Simulated waste perimeter survey (not an actual field measurement).',
      readings: generateHistoricalSeries('waste', 14, 3, baseTime + 6 * 3600_000),
      isDemoData: true,
    },
  ];
}

export function createInitialOfflineSyncQueue(): OfflineSyncRecord[] {
  return [
    {
      id: 'sd-batch-004',
      batchLabel: 'SIM_SD_BATCH_04.LOG',
      createdAt: '2026-12-13T06:45:00.000Z',
      recordCount: 120,
      fileSizeKb: 18.4,
      status: 'pending_sd',
      environmentId: 'waste',
    },
    {
      id: 'sd-batch-003',
      batchLabel: 'SIM_SD_BATCH_03.LOG',
      createdAt: '2026-12-13T05:15:00.000Z',
      recordCount: 90,
      fileSizeKb: 13.8,
      status: 'pending_sd',
      environmentId: 'industrial',
    },
    {
      id: 'sd-batch-002',
      batchLabel: 'SIM_SD_BATCH_02.LOG',
      createdAt: '2026-12-13T03:00:00.000Z',
      recordCount: 180,
      fileSizeKb: 27.6,
      status: 'synced_to_server',
      environmentId: 'traffic',
    },
    {
      id: 'sd-batch-001',
      batchLabel: 'SIM_SD_BATCH_01.LOG',
      createdAt: '2026-12-13T00:30:00.000Z',
      recordCount: 150,
      fileSizeKb: 23.1,
      status: 'synced_to_server',
      environmentId: 'campus',
    },
  ];
}

export interface Esp32ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateEsp32Payload(payload: unknown): Esp32ValidationResult {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Payload must be a JSON object'] };
  }
  const p = payload as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof p.deviceId !== 'string' || p.deviceId.trim().length === 0) {
    errors.push('deviceId must be a non-empty string');
  }
  if (
    typeof p.particulateMassUgM3 !== 'number' ||
    Number.isNaN(p.particulateMassUgM3) ||
    p.particulateMassUgM3 < 0 ||
    p.particulateMassUgM3 > 2000
  ) {
    errors.push('particulateMassUgM3 (MPM30-C4) must be a number between 0 and 2000');
  }
  if (
    typeof p.gasResponseRaw !== 'number' ||
    Number.isNaN(p.gasResponseRaw) ||
    p.gasResponseRaw < 0 ||
    p.gasResponseRaw > 4095
  ) {
    errors.push('gasResponseRaw (MQ-135 12-bit ADC) must be between 0 and 4095');
  }
  if (
    typeof p.temperatureC !== 'number' ||
    Number.isNaN(p.temperatureC) ||
    p.temperatureC < -20 ||
    p.temperatureC > 80
  ) {
    errors.push('temperatureC (DHT11) must be between -20 and 80');
  }
  if (
    typeof p.humidityPct !== 'number' ||
    Number.isNaN(p.humidityPct) ||
    p.humidityPct < 0 ||
    p.humidityPct > 100
  ) {
    errors.push('humidityPct (DHT11) must be between 0 and 100');
  }

  return { valid: errors.length === 0, errors };
}

export interface SettingsValidationResult {
  valid: boolean;
  errors: string[];
  fieldErrors: Partial<Record<keyof AppSettings['thresholds'] | 'deviceId', string>>;
}

export function validateSettings(settings: AppSettings): SettingsValidationResult {
  const errors: string[] = [];
  const fieldErrors: SettingsValidationResult['fieldErrors'] = {};
  const t = settings.thresholds;

  const pmWarnValid = Number.isFinite(t.particulateWarningUgM3) && t.particulateWarningUgM3 >= 0;
  const pmCritValid = Number.isFinite(t.particulateCriticalUgM3) && t.particulateCriticalUgM3 >= 0;
  if (!pmWarnValid) {
    const msg = 'MPM30-C4 particulate warning threshold must be 0 µg/m³ or higher.';
    errors.push(msg);
    fieldErrors.particulateWarningUgM3 = msg;
  }
  if (!pmCritValid) {
    const msg = 'MPM30-C4 particulate critical threshold must be 0 µg/m³ or higher.';
    errors.push(msg);
    fieldErrors.particulateCriticalUgM3 = msg;
  }
  if (pmWarnValid && pmCritValid && t.particulateWarningUgM3 >= t.particulateCriticalUgM3) {
    const msg = 'MPM30-C4 particulate warning threshold must be lower than critical threshold.';
    errors.push(msg);
    fieldErrors.particulateWarningUgM3 = msg;
    fieldErrors.particulateCriticalUgM3 = msg;
  }

  const gasWarnInRange =
    Number.isFinite(t.gasRawWarningAdc) && t.gasRawWarningAdc >= 0 && t.gasRawWarningAdc <= 4095;
  const gasCritInRange =
    Number.isFinite(t.gasRawCriticalAdc) && t.gasRawCriticalAdc >= 0 && t.gasRawCriticalAdc <= 4095;
  if (!gasWarnInRange) {
    const msg = 'MQ-135 raw ADC warning threshold must be between 0 and 4095.';
    errors.push(msg);
    fieldErrors.gasRawWarningAdc = msg;
  }
  if (!gasCritInRange) {
    const msg = 'MQ-135 raw ADC critical threshold must be between 0 and 4095.';
    errors.push(msg);
    fieldErrors.gasRawCriticalAdc = msg;
  }
  if (gasWarnInRange && gasCritInRange && t.gasRawWarningAdc >= t.gasRawCriticalAdc) {
    const msg = 'MQ-135 raw ADC warning threshold must be lower than critical threshold.';
    errors.push(msg);
    fieldErrors.gasRawWarningAdc = msg;
    fieldErrors.gasRawCriticalAdc = msg;
  }

  const tempMinValid = Number.isFinite(t.tempMinWarningC);
  const tempMaxValid = Number.isFinite(t.tempMaxWarningC);
  if (!tempMinValid) {
    const msg = 'Temperature minimum limit must be a valid number.';
    errors.push(msg);
    fieldErrors.tempMinWarningC = msg;
  }
  if (!tempMaxValid) {
    const msg = 'Temperature maximum limit must be a valid number.';
    errors.push(msg);
    fieldErrors.tempMaxWarningC = msg;
  }
  if (tempMinValid && tempMaxValid && t.tempMinWarningC >= t.tempMaxWarningC) {
    const msg = 'Temperature minimum must be lower than temperature maximum.';
    errors.push(msg);
    fieldErrors.tempMinWarningC = msg;
    fieldErrors.tempMaxWarningC = msg;
  }

  const humMinValid =
    Number.isFinite(t.humidityMinWarningPct) &&
    t.humidityMinWarningPct >= 0 &&
    t.humidityMinWarningPct <= 100;
  const humMaxValid =
    Number.isFinite(t.humidityMaxWarningPct) &&
    t.humidityMaxWarningPct >= 0 &&
    t.humidityMaxWarningPct <= 100;
  if (!humMinValid) {
    const msg = 'Humidity minimum must be between 0 and 100%.';
    errors.push(msg);
    fieldErrors.humidityMinWarningPct = msg;
  }
  if (!humMaxValid) {
    const msg = 'Humidity maximum must be between 0 and 100%.';
    errors.push(msg);
    fieldErrors.humidityMaxWarningPct = msg;
  }
  if (humMinValid && humMaxValid && t.humidityMinWarningPct >= t.humidityMaxWarningPct) {
    const msg = 'Humidity minimum must be lower than humidity maximum.';
    errors.push(msg);
    fieldErrors.humidityMinWarningPct = msg;
    fieldErrors.humidityMaxWarningPct = msg;
  }

  if (!settings.deviceId || settings.deviceId.trim().length === 0) {
    const msg = 'Portable Node Identifier cannot be empty.';
    errors.push(msg);
    fieldErrors.deviceId = msg;
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
  };
}

export function formatTimestampShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatDateTimeReadable(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${formatted} IST`;
}
