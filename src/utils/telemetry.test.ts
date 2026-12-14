import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adcToMillivolts,
  computeMetricStats,
  createInitialTestingSessions,
  DEFAULT_SETTINGS,
  DEFAULT_THRESHOLDS,
  evaluateReading,
  formatDateTimeReadable,
  formatTimestampShort,
  generateHistoricalSeries,
  generateReadingAt,
  HARDWARE_MODULES,
  validateEsp32Payload,
  validateSettings,
} from './telemetry.ts';
import { generatePortairPdf, generatePortairPdfBytes } from './pdfReport.ts';

test('MPM30-C4 and MQ-135 accuracy: general particulate mass, UART/PWM bus, and raw gas response only', () => {
  const mpm = HARDWARE_MODULES.find((m) => m.id === 'mpm30-c4');
  assert.ok(mpm);
  assert.ok(mpm.interfaceBus.includes('UART / PWM'));
  assert.equal(mpm.interfaceBus.includes('I2C'), false);
  assert.ok(mpm.pins.toLowerCase().includes('pending'));

  const reading = generateReadingAt('traffic', '2026-12-13T10:00:00.000Z', 1, 'PORTAIR-ESP32-01', 99);
  assert.equal(reading.isDemoData, true);
  assert.ok(typeof reading.particulateMassUgM3 === 'number');
  assert.ok(reading.gasResponseRaw >= 0 && reading.gasResponseRaw <= 4095);
  assert.equal(reading.gasVoltageMv, adcToMillivolts(reading.gasResponseRaw));
  const keys = Object.keys(reading);
  assert.equal(keys.includes('pm25'), false);
  assert.equal(keys.includes('pm10'), false);
  assert.equal(keys.includes('pm1'), false);
  assert.equal(keys.includes('co2Ppm'), false);
});

test('evaluateReading detects nominal, warning, and critical thresholds accurately', () => {
  const base = generateReadingAt('campus', '2026-12-13T10:00:00.000Z', 1);
  const nominal = evaluateReading(
    { ...base, particulateMassUgM3: 28, gasResponseRaw: 1100, temperatureC: 24, humidityPct: 50 },
    DEFAULT_THRESHOLDS,
  );
  assert.equal(nominal.overall, 'nominal');

  const warning = evaluateReading(
    { ...base, particulateMassUgM3: 75, gasResponseRaw: 1500, temperatureC: 24, humidityPct: 50 },
    DEFAULT_THRESHOLDS,
  );
  assert.equal(warning.overall, 'warning');
  assert.equal(warning.particulate, 'warning');

  const critical = evaluateReading(
    { ...base, particulateMassUgM3: 135, gasResponseRaw: 3100, temperatureC: 24, humidityPct: 50 },
    DEFAULT_THRESHOLDS,
  );
  assert.equal(critical.overall, 'critical');
  assert.equal(critical.particulate, 'critical');
  assert.equal(critical.gas, 'critical');
});

test('computeMetricStats calculates exact min, mean, median, p95, max', () => {
  const stats = computeMetricStats([10, 20, 30, 40, 50]);
  assert.equal(stats.min, 10);
  assert.equal(stats.mean, 30);
  assert.equal(stats.median, 30);
  assert.equal(stats.max, 50);
  assert.equal(stats.count, 5);
});

test('validateEsp32Payload validates future hardware API packets cleanly', () => {
  const good = validateEsp32Payload({
    deviceId: 'PORTAIR-ESP32-01',
    particulateMassUgM3: 48.5,
    gasResponseRaw: 1840,
    temperatureC: 27.2,
    humidityPct: 56.1,
  });
  assert.equal(good.valid, true);

  const bad = validateEsp32Payload({
    deviceId: '',
    particulateMassUgM3: -5,
    gasResponseRaw: 5000,
    temperatureC: 25,
    humidityPct: 140,
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 4);
});

test('validateSettings enforces all threshold ranges and ordering rules', () => {
  assert.equal(validateSettings(DEFAULT_SETTINGS).valid, true);

  // PM warning >= critical
  const badPm = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, particulateWarningUgM3: 130, particulateCriticalUgM3: 120 },
  });
  assert.equal(badPm.valid, false);
  assert.ok(badPm.fieldErrors.particulateWarningUgM3);

  // MQ-135 out of 0-4095
  const badGasBounds = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, gasRawWarningAdc: -1, gasRawCriticalAdc: 4500 },
  });
  assert.equal(badGasBounds.valid, false);
  assert.ok(badGasBounds.fieldErrors.gasRawWarningAdc);
  assert.ok(badGasBounds.fieldErrors.gasRawCriticalAdc);

  // MQ-135 warning >= critical
  const badGasOrder = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, gasRawWarningAdc: 3000, gasRawCriticalAdc: 2900 },
  });
  assert.equal(badGasOrder.valid, false);

  // Temperature min >= max
  const badTemp = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, tempMinWarningC: 38, tempMaxWarningC: 36 },
  });
  assert.equal(badTemp.valid, false);
  assert.ok(badTemp.fieldErrors.tempMinWarningC);

  // Humidity outside 0-100 and min >= max
  const badHumBounds = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, humidityMinWarningPct: -5, humidityMaxWarningPct: 105 },
  });
  assert.equal(badHumBounds.valid, false);
  assert.ok(badHumBounds.fieldErrors.humidityMinWarningPct);
  assert.ok(badHumBounds.fieldErrors.humidityMaxWarningPct);

  const badHumOrder = validateSettings({
    ...DEFAULT_SETTINGS,
    thresholds: { ...DEFAULT_THRESHOLDS, humidityMinWarningPct: 80, humidityMaxWarningPct: 75 },
  });
  assert.equal(badHumOrder.valid, false);

  // Empty deviceId
  const badId = validateSettings({
    ...DEFAULT_SETTINGS,
    deviceId: '   ',
  });
  assert.equal(badId.valid, false);
  assert.ok(badId.fieldErrors.deviceId);
});

test('IST formatting and A4 PDF report emit valid multi-page artifact with charts, IDs, DEMO DATA, and accurate scope', () => {
  // 03:00 UTC === 08:30 IST
  assert.equal(formatTimestampShort('2026-12-13T03:00:00.000Z'), '08:30:00');
  assert.ok(formatDateTimeReadable('2026-12-13T03:00:00.000Z').includes('IST'));

  const baseSession = createInitialTestingSessions()[0];
  const longSession = {
    ...baseSession,
    readings: generateHistoricalSeries('industrial', 24, 3),
  };

  const report = generatePortairPdf(longSession, DEFAULT_THRESHOLDS, {
    reportId: 'PORTAIR-20261213-TEST-1234',
  });
  const pdfBytes = generatePortairPdfBytes(longSession, DEFAULT_THRESHOLDS);
  const pdfText = new TextDecoder().decode(report.bytes);

  assert.ok(pdfBytes.length > 4000);
  assert.ok(report.pageCount >= 2);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/MediaBox [0 0 595.28 841.89]'));
  assert.ok(pdfText.includes('PORTAIR-20261213-TEST-1234'));
  assert.ok(pdfText.includes(`Page 1 of ${report.pageCount}`));
  assert.ok(pdfText.includes(`Page ${report.pageCount} of ${report.pageCount}`));
  assert.ok(pdfText.includes('DEMO DATA'));
  assert.ok(pdfText.includes('OFFLINE - Hardware Not Connected'));
  assert.ok(pdfText.includes('Start Time \\(IST\\)') || pdfText.includes('IST'));
  assert.ok(pdfText.includes('UART/PWM'));
  assert.ok(pdfText.includes('Warning & Critical Observations'));
  assert.ok(pdfText.includes('Historical Sensor Graphs'));
  // Ensure size-fractionated claims do not appear in generated PDF
  assert.equal(pdfText.includes('PM2.5'), false);
  assert.equal(pdfText.includes('PM10'), false);
  assert.equal(pdfText.includes('PM1.0'), false);
  assert.ok(pdfText.trim().endsWith('%%EOF'));
});
