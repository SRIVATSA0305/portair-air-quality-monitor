export type NavigationPage =
  | 'dashboard'
  | 'live'
  | 'analytics'
  | 'sessions'
  | 'reports'
  | 'devices'
  | 'settings';

export type EnvironmentProfileId =
  | 'traffic'
  | 'industrial'
  | 'waste'
  | 'campus';

export type SeverityLevel = 'nominal' | 'warning' | 'critical';

export interface EnvironmentProfile {
  id: EnvironmentProfileId;
  name: string;
  shortName: string;
  description: string;
  typicalConditions: string;
  baselines: {
    particulateMassUgM3: number;
    particulateVariance: number;
    gasResponseRaw: number;
    gasVariance: number;
    temperatureC: number;
    temperatureVariance: number;
    humidityPct: number;
    humidityVariance: number;
  };
}

export interface TelemetryReading {
  id: string;
  deviceId: string;
  environmentId: EnvironmentProfileId;
  rtcTimestamp: string; // DS3231 RTC ISO timestamp
  particulateMassUgM3: number; // MPM30-C4 general particulate mass concentration in ug/m3
  gasResponseRaw: number; // MQ-135 12-bit ADC raw reading (0 - 4095)
  gasVoltageMv: number; // MQ-135 raw analog voltage in mV
  gasBaselineRatio: number; // Relative index vs clean-air reference (dimensionless)
  temperatureC: number; // DHT11 temperature in Celsius
  humidityPct: number; // DHT11 relative humidity in %
  sdSynced: boolean; // MicroSD offline sync status
  isDemoData: true;
}

export interface ThresholdConfig {
  particulateWarningUgM3: number;
  particulateCriticalUgM3: number;
  gasRawWarningAdc: number;
  gasRawCriticalAdc: number;
  tempMaxWarningC: number;
  tempMinWarningC: number;
  humidityMaxWarningPct: number;
  humidityMinWarningPct: number;
}

export interface ReadingEvaluation {
  overall: SeverityLevel;
  particulate: SeverityLevel;
  gas: SeverityLevel;
  temperature: SeverityLevel;
  humidity: SeverityLevel;
  reasons: string[];
}

export interface AlertEvent {
  id: string;
  timestamp: string;
  environmentId: EnvironmentProfileId;
  parameter: 'Particulate Mass (MPM30-C4)' | 'Raw Gas Response (MQ-135)' | 'Temperature (DHT11)' | 'Humidity (DHT11)';
  severity: 'warning' | 'critical';
  valueLabel: string;
  thresholdLabel: string;
  message: string;
  isDemoData: true;
}

export interface TestingSession {
  id: string;
  title: string;
  siteName: string;
  environmentId: EnvironmentProfileId;
  operatorName: string;
  deviceId: string;
  status: 'active' | 'completed';
  startedAt: string;
  endedAt: string | null;
  sampleCount: number;
  notes: string;
  readings: TelemetryReading[];
  isDemoData: true;
}

export interface HardwareModuleSpec {
  id: string;
  name: string;
  role: string;
  interfaceBus: string;
  pins: string;
  measurementScope: string;
  accuracyNote: string;
  connectionStatus: 'not_connected_demo';
}

export interface OfflineSyncRecord {
  id: string;
  batchLabel: string;
  createdAt: string;
  recordCount: number;
  fileSizeKb: number;
  status: 'pending_sd' | 'synced_to_server';
  environmentId: EnvironmentProfileId;
}

export interface MetricSummaryStats {
  min: number;
  mean: number;
  median: number;
  p95: number;
  max: number;
  count: number;
}

export interface AppSettings {
  thresholds: ThresholdConfig;
  samplingIntervalMs: number;
  sdAutoSync: boolean;
  rtcTimezone: string;
  deviceApiEndpoint: string;
  deviceId: string;
}
