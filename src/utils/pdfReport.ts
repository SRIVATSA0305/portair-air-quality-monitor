import type { TestingSession, ThresholdConfig } from '../types/portair.ts';
import {
  computeMetricStats,
  ENVIRONMENT_PROFILES,
  evaluateReading,
  extractAlertsFromReadings,
  formatDateTimeReadable,
  formatTimestampShort,
} from './telemetry.ts';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 42;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2; // 511.28 pt
const TOP_START_Y = 786;
const BOTTOM_SAFE_Y = 62;

export interface GeneratedPdfReport {
  bytes: Uint8Array;
  reportId: string;
  generatedAtIso: string;
  generatedAtIst: string;
  pageCount: number;
  filename: string;
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/µ/g, 'u')
    .replace(/°/g, ' deg ')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function sanitizePreserveSpaces(input: string): string {
  return input
    .replace(/µ/g, 'u')
    .replace(/°/g, ' deg ')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxWidthPt: number, fontSize: number, bold = false): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  const avgCharFactor = bold ? 0.56 : 0.51;
  const maxChars = Math.max(16, Math.floor(maxWidthPt / (fontSize * avgCharFactor)));
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fmtNum(n: number): string {
  return n.toFixed(2);
}

type Rgb = [number, number, number];

const NAVY: Rgb = [0.043, 0.086, 0.173]; // #0B162C
const SLATE_900: Rgb = [0.059, 0.09, 0.165];
const SLATE_700: Rgb = [0.2, 0.255, 0.333];
const SLATE_500: Rgb = [0.392, 0.455, 0.545];
const BORDER: Rgb = [0.82, 0.855, 0.9];
const BG_LIGHT: Rgb = [0.965, 0.975, 0.985];
const GREEN_ACCENT: Rgb = [0.086, 0.639, 0.29]; // #16A34A
const AMBER_TEXT: Rgb = [0.573, 0.251, 0.055];
const AMBER_BG: Rgb = [0.996, 0.969, 0.914];
const AMBER_LINE: Rgb = [0.851, 0.467, 0.024];
const RED_LINE: Rgb = [0.863, 0.149, 0.149];
const RED_BG: Rgb = [0.996, 0.945, 0.945];
const RED_TEXT: Rgb = [0.6, 0.106, 0.106];
const BLUE_LINE: Rgb = [0.145, 0.388, 0.922];
const TEAL_LINE: Rgb = [0.051, 0.58, 0.533];
const WHITE: Rgb = [1, 1, 1];

export function createUniqueReportId(session: TestingSession, now = new Date()): string {
  const istDate = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).replace(/-/g, '');
  const slug = session.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-6) || 'DEMO';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PORTAIR-${istDate}-${slug}-${rand}`;
}

class A4PdfBuilder {
  pages: string[][] = [];
  currentOps: string[] = [];
  y = TOP_START_Y;

  constructor() {
    this.startFirstPage();
  }

  private startFirstPage() {
    this.currentOps = [];
    this.pages.push(this.currentOps);
    this.y = TOP_START_Y;
  }

  newPage(continuationTitle: string, reportId: string) {
    this.currentOps = [];
    this.pages.push(this.currentOps);
    // Compact continuation header at top of subsequent pages
    this.fillRect(0, A4_HEIGHT - 36, A4_WIDTH, 36, NAVY);
    this.text(MARGIN_X, A4_HEIGHT - 23, continuationTitle, 10, true, WHITE);
    this.textRight(A4_WIDTH - MARGIN_X, A4_HEIGHT - 23, `DEMO DATA | ${reportId}`, 8.5, false, [0.82, 0.88, 0.96], '/F3');
    this.y = A4_HEIGHT - 54;
  }

  ensureSpace(heightPt: number, continuationTitle: string, reportId: string): boolean {
    if (this.y - heightPt < BOTTOM_SAFE_Y) {
      this.newPage(continuationTitle, reportId);
      return true;
    }
    return false;
  }

  fillRect(x: number, y: number, w: number, h: number, color: Rgb) {
    this.currentOps.push(
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg`,
      `${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f`,
    );
  }

  strokeRect(x: number, y: number, w: number, h: number, color: Rgb, lineWidth = 0.75) {
    this.currentOps.push(
      `${lineWidth.toFixed(2)} w`,
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG`,
      `${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S`,
    );
  }

  line(x1: number, y1: number, x2: number, y2: number, color: Rgb, lineWidth = 0.75, dashed = false) {
    this.currentOps.push(
      `${lineWidth.toFixed(2)} w`,
      dashed ? '[3 3] 0 d' : '[] 0 d',
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG`,
      `${fmtNum(x1)} ${fmtNum(y1)} m ${fmtNum(x2)} ${fmtNum(y2)} l S`,
      '[] 0 d',
    );
  }

  polyline(points: Array<{ x: number; y: number }>, color: Rgb, lineWidth = 1.5) {
    if (points.length === 0) return;
    if (points.length === 1) {
      this.fillRect(points[0].x - 1.5, points[0].y - 1.5, 3, 3, color);
      return;
    }
    const cmds = [
      `${lineWidth.toFixed(2)} w`,
      '1 J 1 j',
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} RG`,
      `${fmtNum(points[0].x)} ${fmtNum(points[0].y)} m`,
    ];
    for (let i = 1; i < points.length; i++) {
      cmds.push(`${fmtNum(points[i].x)} ${fmtNum(points[i].y)} l`);
    }
    cmds.push('S');
    this.currentOps.push(...cmds);

    for (const pt of points) {
      this.fillRect(pt.x - 1.3, pt.y - 1.3, 2.6, 2.6, color);
    }
  }

  text(
    x: number,
    y: number,
    content: string,
    size: number,
    bold = false,
    color: Rgb = SLATE_900,
    fontOverride?: '/F1' | '/F2' | '/F3' | '/F4',
    preserveSpacing = false,
  ) {
    const font = fontOverride ?? (bold ? '/F2' : '/F1');
    const clean = preserveSpacing ? sanitizePreserveSpaces(content) : sanitizePdfText(content);
    this.currentOps.push(
      'BT',
      `${font} ${size} Tf`,
      `${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg`,
      `1 0 0 1 ${fmtNum(x)} ${fmtNum(y)} Tm`,
      `(${clean}) Tj`,
      'ET',
    );
  }

  textRight(
    rightX: number,
    y: number,
    content: string,
    size: number,
    bold = false,
    color: Rgb = SLATE_900,
    fontOverride?: '/F1' | '/F2' | '/F3' | '/F4',
  ) {
    const clean = sanitizePdfText(content);
    const factor = fontOverride === '/F3' || fontOverride === '/F4' ? 0.6 : bold ? 0.54 : 0.5;
    const estWidth = clean.length * size * factor;
    this.text(Math.max(MARGIN_X, rightX - estWidth), y, clean, size, bold, color, fontOverride);
  }

  sectionHeading(title: string, continuationTitle: string, reportId: string) {
    this.ensureSpace(32, continuationTitle, reportId);
    this.fillRect(MARGIN_X, this.y - 16, 3, 14, GREEN_ACCENT);
    this.text(MARGIN_X + 9, this.y - 12, title, 11.5, true, NAVY);
    this.line(MARGIN_X, this.y - 20, A4_WIDTH - MARGIN_X, this.y - 20, BORDER, 0.6);
    this.y -= 30;
  }

  drawVectorChart(opts: {
    x: number;
    yTop: number;
    w: number;
    h: number;
    title: string;
    subtitle: string;
    values: number[];
    timestamps: string[];
    lineColor: Rgb;
    yMin: number;
    yMax: number;
    unit: string;
    thresholds?: Array<{ value: number; label: string; color: Rgb }>;
  }) {
    const { x, yTop, w, h, title, subtitle, values, timestamps, lineColor, yMin, yMax, unit, thresholds } = opts;
    const yBottom = yTop - h;

    this.fillRect(x, yBottom, w, h, WHITE);
    this.strokeRect(x, yBottom, w, h, BORDER, 0.8);

    // Header band inside chart box
    this.fillRect(x, yTop - 28, w, 28, BG_LIGHT);
    this.line(x, yTop - 28, x + w, yTop - 28, BORDER, 0.6);
    this.text(x + 10, yTop - 12, title, 9.5, true, NAVY);
    this.text(x + 10, yTop - 23, subtitle, 7.5, false, SLATE_500);

    const padLeft = 42;
    const padRight = 14;
    const padTop = 36;
    const padBottom = 22;
    const plotX = x + padLeft;
    const plotY = yBottom + padBottom;
    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBottom;

    const span = Math.max(0.0001, yMax - yMin);
    const valueToY = (val: number) => {
      const clamped = Math.max(yMin, Math.min(yMax, val));
      return plotY + ((clamped - yMin) / span) * plotH;
    };

    // Gridlines + Y-axis labels (4 levels)
    for (let i = 0; i <= 3; i++) {
      const frac = i / 3;
      const gy = plotY + frac * plotH;
      const gVal = yMin + frac * span;
      this.line(plotX, gy, plotX + plotW, gy, [0.91, 0.93, 0.95], 0.5);
      const label = Math.abs(gVal) >= 100 ? String(Math.round(gVal)) : gVal.toFixed(1);
      this.textRight(plotX - 5, gy - 2.5, label, 7, false, SLATE_500, '/F3');
    }

    // Plot border axes
    this.line(plotX, plotY, plotX, plotY + plotH, BORDER, 0.75);
    this.line(plotX, plotY, plotX + plotW, plotY, BORDER, 0.75);

    // Provisional threshold lines
    if (thresholds) {
      for (const th of thresholds) {
        if (th.value >= yMin && th.value <= yMax) {
          const ty = valueToY(th.value);
          this.line(plotX, ty, plotX + plotW, ty, th.color, 0.9, true);
          this.textRight(plotX + plotW - 2, ty + 2.5, `${th.label} ${th.value} ${unit}`, 6.5, true, th.color);
        }
      }
    }

    // Data polyline
    const count = values.length;
    const pts = values.map((val, idx) => {
      const px = count <= 1 ? plotX + plotW / 2 : plotX + (idx / (count - 1)) * plotW;
      return { x: px, y: valueToY(val) };
    });
    this.polyline(pts, lineColor, 1.5);

    // X-axis IST labels (start, middle, end)
    if (timestamps.length > 0) {
      const firstLbl = `${formatTimestampShort(timestamps[0])} IST`;
      this.text(plotX, yBottom + 7, firstLbl, 7, false, SLATE_500, '/F3');
      if (timestamps.length >= 3) {
        const midIdx = Math.floor((timestamps.length - 1) / 2);
        const midLbl = `${formatTimestampShort(timestamps[midIdx])} IST`;
        this.text(plotX + plotW / 2 - 22, yBottom + 7, midLbl, 7, false, SLATE_500, '/F3');
      }
      if (timestamps.length >= 2) {
        const endLbl = `${formatTimestampShort(timestamps[timestamps.length - 1])} IST`;
        this.textRight(plotX + plotW, yBottom + 7, endLbl, 7, false, SLATE_500, '/F3');
      }
    }
  }

  finalizeBytes(footerLeft: string, reportId: string): Uint8Array {
    const totalPages = this.pages.length;
    const finalizedStreams = this.pages.map((ops, index) => {
      const pageNum = index + 1;
      const footerOps = [
        '0.60 w',
        '[] 0 d',
        `${BORDER[0].toFixed(3)} ${BORDER[1].toFixed(3)} ${BORDER[2].toFixed(3)} RG`,
        `${MARGIN_X} 44 m ${(A4_WIDTH - MARGIN_X).toFixed(2)} 44 l S`,
        'BT',
        '/F1 7.5 Tf',
        `${SLATE_500[0].toFixed(3)} ${SLATE_500[1].toFixed(3)} ${SLATE_500[2].toFixed(3)} rg`,
        `1 0 0 1 ${MARGIN_X} 31 Tm`,
        `(${sanitizePdfText(footerLeft)}) Tj`,
        'ET',
        'BT',
        '/F2 7.5 Tf',
        `${NAVY[0].toFixed(3)} ${NAVY[1].toFixed(3)} ${NAVY[2].toFixed(3)} rg`,
        `1 0 0 1 ${(A4_WIDTH - MARGIN_X - (`${reportId} | Page ${pageNum} of ${totalPages}`).length * 4.2).toFixed(2)} 31 Tm`,
        `(${sanitizePdfText(`${reportId} | Page ${pageNum} of ${totalPages}`)}) Tj`,
        'ET',
      ];
      return [...ops, ...footerOps].join('\n') + '\n';
    });

    // Objects:
    // 1 = Catalog
    // 2 = Pages
    // 3..6 = Fonts (/F1 Helvetica, /F2 Helvetica-Bold, /F3 Courier, /F4 Courier-Bold)
    // 7..(7 + 2*N - 1) = Page & Content objects
    const objects: string[] = [];
    const pageObjIds: number[] = [];
    const firstPageObjId = 7;

    for (let i = 0; i < totalPages; i++) {
      pageObjIds.push(firstPageObjId + i * 2);
    }

    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`,
    );
    objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
    objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');
    objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n');
    objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n');

    for (let i = 0; i < totalPages; i++) {
      const pageId = firstPageObjId + i * 2;
      const contentId = pageId + 1;
      const stream = finalizedStreams[i];
      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH} ${A4_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
      );
      objects.push(
        `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
      );
    }

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj;
    }
    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    return new TextEncoder().encode(pdf);
  }
}

export function generatePortairPdf(
  session: TestingSession,
  thresholds: ThresholdConfig,
  options?: { reportId?: string; generatedAt?: Date },
): GeneratedPdfReport {
  const now = options?.generatedAt ?? new Date();
  const reportId = options?.reportId ?? createUniqueReportId(session, now);
  const generatedAtIso = now.toISOString();
  const generatedAtIst = formatDateTimeReadable(generatedAtIso);
  const continuationTitle = `PORTAIR Demo Report - ${session.title.slice(0, 44)}`;

  const envName = ENVIRONMENT_PROFILES[session.environmentId]?.name ?? session.environmentId;
  const startIso = session.startedAt || session.readings[0]?.rtcTimestamp || generatedAtIso;
  const endIso =
    session.endedAt ||
    session.readings[session.readings.length - 1]?.rtcTimestamp ||
    session.startedAt;

  const pmStats = computeMetricStats(session.readings.map((r) => r.particulateMassUgM3));
  const gasStats = computeMetricStats(session.readings.map((r) => r.gasResponseRaw));
  const gasMvStats = computeMetricStats(session.readings.map((r) => r.gasVoltageMv));
  const tempStats = computeMetricStats(session.readings.map((r) => r.temperatureC));
  const humStats = computeMetricStats(session.readings.map((r) => r.humidityPct));

  const alerts = extractAlertsFromReadings(session.readings, thresholds);
  const criticalCount = session.readings.filter(
    (r) => evaluateReading(r, thresholds).overall === 'critical',
  ).length;
  const warningCount = session.readings.filter(
    (r) => evaluateReading(r, thresholds).overall === 'warning',
  ).length;
  const nominalCount = Math.max(0, session.readings.length - criticalCount - warningCount);

  const doc = new A4PdfBuilder();

  // ================= PAGE 1 HEADER BANNER =================
  doc.fillRect(0, A4_HEIGHT - 84, A4_WIDTH, 84, NAVY);
  doc.fillRect(0, A4_HEIGHT - 87, A4_WIDTH, 3, GREEN_ACCENT);
  doc.text(MARGIN_X, A4_HEIGHT - 32, 'PORTAIR', 18, true, WHITE);
  doc.text(
    MARGIN_X,
    A4_HEIGHT - 49,
    'IoT-Based Portable Multi-Parameter Air Quality Monitoring & Alert System',
    10,
    false,
    [0.82, 0.88, 0.96],
  );
  doc.text(
    MARGIN_X,
    A4_HEIGHT - 66,
    'Testing Session Environmental Summary Report (A4 Portrait)',
    9.5,
    true,
    [0.52, 0.94, 0.68],
  );
  doc.textRight(A4_WIDTH - MARGIN_X, A4_HEIGHT - 32, `Report ID: ${reportId}`, 9, true, WHITE, '/F4');
  doc.textRight(
    A4_WIDTH - MARGIN_X,
    A4_HEIGHT - 49,
    `Generated: ${generatedAtIst}`,
    8,
    false,
    [0.82, 0.88, 0.96],
    '/F3',
  );
  doc.textRight(
    A4_WIDTH - MARGIN_X,
    A4_HEIGHT - 66,
    'Status: DEMO DATA | Hardware Offline',
    8,
    true,
    [0.99, 0.82, 0.45],
  );

  doc.y = A4_HEIGHT - 102;

  // DEMO DATA Banner
  doc.fillRect(MARGIN_X, doc.y - 34, CONTENT_WIDTH, 34, AMBER_BG);
  doc.strokeRect(MARGIN_X, doc.y - 34, CONTENT_WIDTH, 34, [0.96, 0.78, 0.42], 0.8);
  doc.text(
    MARGIN_X + 10,
    doc.y - 13,
    'DEMO DATA NOTICE - SIMULATED READINGS & EXAMPLE METADATA (HARDWARE OFFLINE)',
    8.5,
    true,
    AMBER_TEXT,
  );
  doc.text(
    MARGIN_X + 10,
    doc.y - 25,
    'ESP32 hardware is not connected. Sites, operators, readings, and RTC timestamps are simulated demo examples.',
    8,
    false,
    AMBER_TEXT,
  );
  doc.y -= 48;

  // ================= SECTION 1: SESSION METADATA =================
  doc.sectionHeading('1. Testing Session & Device Metadata', continuationTitle, reportId);
  const metaRows: Array<[string, string, string, string]> = [
    ['Testing Session', session.title, 'Unique Report ID', reportId],
    ['Environment Type', envName, 'Deployment Site', session.siteName],
    ['Example Operator', session.operatorName, 'Node Identifier', session.deviceId],
    ['Start Time (IST)', formatDateTimeReadable(startIso), 'End Time (IST)', formatDateTimeReadable(endIso)],
    [
      'Device Connection',
      'OFFLINE - Hardware Not Connected',
      'Sample Count',
      `${session.readings.length} simulated samples`,
    ],
  ];

  const metaBoxH = metaRows.length * 24 + 8;
  doc.fillRect(MARGIN_X, doc.y - metaBoxH, CONTENT_WIDTH, metaBoxH, BG_LIGHT);
  doc.strokeRect(MARGIN_X, doc.y - metaBoxH, CONTENT_WIDTH, metaBoxH, BORDER, 0.8);

  let my = doc.y - 13;
  for (let i = 0; i < metaRows.length; i++) {
    const [k1, v1, k2, v2] = metaRows[i];
    if (i > 0) {
      doc.line(MARGIN_X + 8, my + 10, MARGIN_X + CONTENT_WIDTH - 8, my + 10, [0.9, 0.92, 0.95], 0.5);
    }
    doc.text(MARGIN_X + 10, my, k1.toUpperCase(), 6.8, true, SLATE_500);
    doc.text(MARGIN_X + 10, my - 9.5, v1.slice(0, 44), 8.2, i === 4, i === 4 ? RED_TEXT : SLATE_900);

    doc.text(MARGIN_X + 265, my, k2.toUpperCase(), 6.8, true, SLATE_500);
    doc.text(MARGIN_X + 265, my - 9.5, v2.slice(0, 44), 8.2, false, SLATE_900);
    my -= 24;
  }
  doc.y -= metaBoxH + 16;

  // ================= SECTION 2: SENSOR SUMMARY STATISTICS =================
  doc.sectionHeading('2. Sensor Summary Statistics (Simulated Demo Data)', continuationTitle, reportId);
  doc.ensureSpace(120, continuationTitle, reportId);

  const sumCols = [165, 58, 56, 56, 56, 56, 64]; // total = 511
  const sumHeaders = ['Sensor & Parameter', 'Min', 'Mean', 'Median', 'P95', 'Max', 'Samples'];
  const sumTableRows = [
    [
      'MPM30-C4 Particulate Mass (ug/m3)',
      pmStats.min.toFixed(1),
      pmStats.mean.toFixed(1),
      pmStats.median.toFixed(1),
      pmStats.p95.toFixed(1),
      pmStats.max.toFixed(1),
      String(pmStats.count),
    ],
    [
      'MQ-135 Raw Gas Response (12-bit ADC)',
      String(Math.round(gasStats.min)),
      String(Math.round(gasStats.mean)),
      String(Math.round(gasStats.median)),
      String(Math.round(gasStats.p95)),
      String(Math.round(gasStats.max)),
      String(gasStats.count),
    ],
    [
      'MQ-135 Analog Voltage (mV)',
      String(Math.round(gasMvStats.min)),
      String(Math.round(gasMvStats.mean)),
      String(Math.round(gasMvStats.median)),
      String(Math.round(gasMvStats.p95)),
      String(Math.round(gasMvStats.max)),
      String(gasMvStats.count),
    ],
    [
      'DHT11 Temperature (deg C)',
      tempStats.min.toFixed(1),
      tempStats.mean.toFixed(1),
      tempStats.median.toFixed(1),
      tempStats.p95.toFixed(1),
      tempStats.max.toFixed(1),
      String(tempStats.count),
    ],
    [
      'DHT11 Relative Humidity (% RH)',
      humStats.min.toFixed(1),
      humStats.mean.toFixed(1),
      humStats.median.toFixed(1),
      humStats.p95.toFixed(1),
      humStats.max.toFixed(1),
      String(humStats.count),
    ],
  ];

  // Table header
  doc.fillRect(MARGIN_X, doc.y - 20, CONTENT_WIDTH, 20, NAVY);
  let cx = MARGIN_X + 8;
  for (let c = 0; c < sumHeaders.length; c++) {
    if (c === 0) {
      doc.text(cx, doc.y - 13, sumHeaders[c], 8, true, WHITE);
    } else {
      doc.textRight(cx + sumCols[c] - 8, doc.y - 13, sumHeaders[c], 8, true, WHITE);
    }
    cx += sumCols[c];
  }
  doc.y -= 20;

  for (let rIdx = 0; rIdx < sumTableRows.length; rIdx++) {
    const row = sumTableRows[rIdx];
    const rowH = 19;
    if (rIdx % 2 === 1) {
      doc.fillRect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, BG_LIGHT);
    } else {
      doc.fillRect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, WHITE);
    }
    doc.strokeRect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, BORDER, 0.5);

    let rx = MARGIN_X + 8;
    for (let c = 0; c < row.length; c++) {
      if (c === 0) {
        doc.text(rx, doc.y - 12.5, row[c], 8, true, SLATE_900);
      } else {
        doc.textRight(rx + sumCols[c] - 8, doc.y - 12.5, row[c], 8, false, SLATE_700, '/F3');
      }
      rx += sumCols[c];
    }
    doc.y -= rowH;
  }
  doc.y -= 16;

  // ================= SECTION 3: WARNING & CRITICAL OBSERVATIONS =================
  doc.sectionHeading(
    '3. Warning & Critical Observations (Provisional Demo Thresholds)',
    continuationTitle,
    reportId,
  );
  doc.ensureSpace(54, continuationTitle, reportId);

  const summaryBadgeColor: Rgb = criticalCount > 0 ? RED_BG : warningCount > 0 ? AMBER_BG : BG_LIGHT;
  const summaryBadgeBorder: Rgb = criticalCount > 0 ? [0.95, 0.72, 0.72] : warningCount > 0 ? [0.96, 0.78, 0.42] : BORDER;
  const summaryBadgeText: Rgb = criticalCount > 0 ? RED_TEXT : warningCount > 0 ? AMBER_TEXT : SLATE_700;

  doc.fillRect(MARGIN_X, doc.y - 34, CONTENT_WIDTH, 34, summaryBadgeColor);
  doc.strokeRect(MARGIN_X, doc.y - 34, CONTENT_WIDTH, 34, summaryBadgeBorder, 0.8);
  doc.text(
    MARGIN_X + 10,
    doc.y - 13,
    `Evaluation Summary: ${criticalCount} Critical | ${warningCount} Warning | ${nominalCount} Nominal samples (of ${session.readings.length})`,
    8.5,
    true,
    summaryBadgeText,
  );
  doc.text(
    MARGIN_X + 10,
    doc.y - 25,
    `Active Provisional Limits: MPM30-C4 >= ${thresholds.particulateWarningUgM3}/${thresholds.particulateCriticalUgM3} ug/m3 | MQ-135 >= ${thresholds.gasRawWarningAdc}/${thresholds.gasRawCriticalAdc} ADC | Temp ${thresholds.tempMinWarningC}-${thresholds.tempMaxWarningC} C | RH ${thresholds.humidityMinWarningPct}-${thresholds.humidityMaxWarningPct}%`,
    7.5,
    false,
    SLATE_700,
  );
  doc.y -= 42;

  if (alerts.length === 0) {
    doc.ensureSpace(24, continuationTitle, reportId);
    doc.text(
      MARGIN_X + 4,
      doc.y - 10,
      'No provisional warning or critical threshold exceedances were triggered during this demo session.',
      8.5,
      false,
      SLATE_700,
    );
    doc.y -= 20;
  } else {
    const sortedAlerts = [...alerts].sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
      return b.timestamp.localeCompare(a.timestamp);
    });
    const shownAlerts = sortedAlerts.slice(0, 8);
    for (const al of shownAlerts) {
      const obsText = `[${al.severity.toUpperCase()}] ${formatTimestampShort(al.timestamp)} IST - ${al.parameter}: ${al.valueLabel} (provisional limit: ${al.thresholdLabel})`;
      const wrapped = wrapText(obsText, CONTENT_WIDTH - 16, 8);
      const itemH = wrapped.length * 11 + 6;
      doc.ensureSpace(itemH, continuationTitle, reportId);
      const isCrit = al.severity === 'critical';
      doc.fillRect(MARGIN_X, doc.y - itemH + 2, 3, itemH - 4, isCrit ? RED_LINE : AMBER_LINE);
      let oy = doc.y - 9;
      for (const ln of wrapped) {
        doc.text(MARGIN_X + 10, oy, ln, 8, false, isCrit ? RED_TEXT : SLATE_900);
        oy -= 11;
      }
      doc.y -= itemH;
    }
    if (sortedAlerts.length > shownAlerts.length) {
      doc.ensureSpace(16, continuationTitle, reportId);
      doc.text(
        MARGIN_X + 10,
        doc.y - 8,
        `+ ${sortedAlerts.length - shownAlerts.length} additional provisional threshold events occurred in this session.`,
        7.5,
        false,
        SLATE_500,
      );
      doc.y -= 16;
    }
  }
  doc.y -= 8;

  // ================= SECTION 4: HISTORICAL SENSOR GRAPHS =================
  doc.sectionHeading('4. Historical Sensor Graphs (Simulated Demo Series · IST)', continuationTitle, reportId);

  const timestamps = session.readings.map((r) => r.rtcTimestamp);
  const pmValues = session.readings.map((r) => r.particulateMassUgM3);
  const gasValues = session.readings.map((r) => r.gasResponseRaw);
  const tempValues = session.readings.map((r) => r.temperatureC);
  const humValues = session.readings.map((r) => r.humidityPct);

  const pmMaxDomain = Math.max(
    pmStats.max * 1.15,
    thresholds.particulateCriticalUgM3 * 1.1,
    thresholds.particulateWarningUgM3 * 1.2,
    25,
  );
  doc.ensureSpace(166, continuationTitle, reportId);
  doc.drawVectorChart({
    x: MARGIN_X,
    yTop: doc.y,
    w: CONTENT_WIDTH,
    h: 152,
    title: 'MPM30-C4 General Particulate Mass Concentration (ug/m3)',
    subtitle: `General mass concentration only (no individual size-fraction breakdown) | Mean: ${pmStats.mean.toFixed(1)} ug/m3 | Peak: ${pmStats.max.toFixed(1)} ug/m3`,
    values: pmValues,
    timestamps,
    lineColor: NAVY,
    yMin: 0,
    yMax: pmMaxDomain,
    unit: 'ug/m3',
    thresholds: [
      { value: thresholds.particulateWarningUgM3, label: 'Demo Warn', color: AMBER_LINE },
      { value: thresholds.particulateCriticalUgM3, label: 'Demo Crit', color: RED_LINE },
    ],
  });
  doc.y -= 164;

  const gasMaxDomain = Math.min(
    4095,
    Math.max(gasStats.max * 1.12, thresholds.gasRawCriticalAdc * 1.08, 1200),
  );
  doc.ensureSpace(166, continuationTitle, reportId);
  doc.drawVectorChart({
    x: MARGIN_X,
    yTop: doc.y,
    w: CONTENT_WIDTH,
    h: 152,
    title: 'MQ-135 Raw Gas-Response Signal (12-bit ADC, 0-4095)',
    subtitle: `Raw analog ADC readings (uncalibrated; no CO2/gas ppm claims) | Mean: ${Math.round(gasStats.mean)} ADC | Peak: ${Math.round(gasStats.max)} ADC`,
    values: gasValues,
    timestamps,
    lineColor: GREEN_ACCENT,
    yMin: 0,
    yMax: gasMaxDomain,
    unit: 'ADC',
    thresholds: [
      { value: thresholds.gasRawWarningAdc, label: 'Demo Warn', color: AMBER_LINE },
      { value: thresholds.gasRawCriticalAdc, label: 'Demo Crit', color: RED_LINE },
    ],
  });
  doc.y -= 164;

  // Side-by-side DHT11 Temperature & Humidity graphs
  const halfW = (CONTENT_WIDTH - 12) / 2;
  doc.ensureSpace(154, continuationTitle, reportId);
  const tMin = Math.min(tempStats.min, thresholds.tempMinWarningC) - 3;
  const tMax = Math.max(tempStats.max, thresholds.tempMaxWarningC) + 3;
  doc.drawVectorChart({
    x: MARGIN_X,
    yTop: doc.y,
    w: halfW,
    h: 140,
    title: 'DHT11 Ambient Temperature (deg C)',
    subtitle: `Range: ${tempStats.min.toFixed(1)}-${tempStats.max.toFixed(1)} deg C | Mean: ${tempStats.mean.toFixed(1)} deg C`,
    values: tempValues,
    timestamps,
    lineColor: BLUE_LINE,
    yMin: Math.floor(tMin),
    yMax: Math.ceil(tMax),
    unit: 'C',
    thresholds: [
      { value: thresholds.tempMaxWarningC, label: 'Max', color: AMBER_LINE },
    ],
  });

  const hMin = Math.max(0, Math.min(humStats.min, thresholds.humidityMinWarningPct) - 5);
  const hMax = Math.min(100, Math.max(humStats.max, thresholds.humidityMaxWarningPct) + 5);
  doc.drawVectorChart({
    x: MARGIN_X + halfW + 12,
    yTop: doc.y,
    w: halfW,
    h: 140,
    title: 'DHT11 Relative Humidity (% RH)',
    subtitle: `Range: ${humStats.min.toFixed(1)}-${humStats.max.toFixed(1)}% | Mean: ${humStats.mean.toFixed(1)}%`,
    values: humValues,
    timestamps,
    lineColor: TEAL_LINE,
    yMin: Math.floor(hMin),
    yMax: Math.ceil(hMax),
    unit: '%',
    thresholds: [
      { value: thresholds.humidityMaxWarningPct, label: 'Max', color: AMBER_LINE },
    ],
  });
  doc.y -= 154;

  // ================= SECTION 5: METHODOLOGY & LIMITATIONS =================
  doc.sectionHeading('5. Sensor Methodology & Measurement Limitations', continuationTitle, reportId);
  const methodBullets = [
    'MPM30-C4 Particulate Sensor (UART/PWM): Communicates over UART/PWM (not I2C; ESP32 UART pins and 5V level-shifting remain pending hardware verification). Reports general particulate mass concentration in ug/m3 only and does not claim separate size-fraction values.',
    'MQ-135 Gas-Response Sensor (12-bit ADC): Reports raw analog ADC readings (0-4095) and millivolts (mV) relative to clean-air reference. Does not claim calibrated CO2 or specific individual gas ppm measurements without chamber calibration.',
    'DHT11 Climate, DS3231 RTC & MicroSD Storage: Ambient temperature and humidity, DS3231 timestamps in IST (Asia/Kolkata), and MicroSD ring-buffer logs are simulated in demo mode while ESP32 hardware remains offline.',
    'Provisional Thresholds & Demo Scope: Alert limits applied in this report are provisional demo settings for software demonstration only and are not scientifically validated.',
  ];
  for (const bullet of methodBullets) {
    const wrapped = wrapText(`- ${bullet}`, CONTENT_WIDTH - 12, 8.2);
    const blockH = wrapped.length * 11 + 5;
    doc.ensureSpace(blockH, continuationTitle, reportId);
    let by = doc.y - 9;
    for (const ln of wrapped) {
      doc.text(MARGIN_X + 4, by, ln, 8.2, false, SLATE_700);
      by -= 11;
    }
    doc.y -= blockH;
  }
  if (session.notes.trim()) {
    const noteLines = wrapText(`Session Notes: ${session.notes.trim()}`, CONTENT_WIDTH - 12, 8.2);
    const noteH = noteLines.length * 11 + 6;
    doc.ensureSpace(noteH, continuationTitle, reportId);
    let ny = doc.y - 9;
    for (const ln of noteLines) {
      doc.text(MARGIN_X + 4, ny, ln, 8.2, true, SLATE_900);
      ny -= 11;
    }
    doc.y -= noteH;
  }
  doc.y -= 8;

  // ================= SECTION 6: SIMULATED READINGS LOG (PAGINATED WITHOUT SPLITTING ROWS) =================
  doc.sectionHeading(
    `6. Simulated Sample Readings Log (${session.readings.length} Samples · IST)`,
    continuationTitle,
    reportId,
  );

  const logCols = [96, 80, 78, 72, 68, 65, 52]; // total = 511
  const logHeaders = ['RTC Time (IST)', 'Mass (ug/m3)', 'MQ-135 (ADC)', 'MQ-135 (mV)', 'Temp (C)', 'Hum (%)', 'Status'];

  const drawLogTableHeader = () => {
    doc.fillRect(MARGIN_X, doc.y - 19, CONTENT_WIDTH, 19, NAVY);
    let hx = MARGIN_X + 6;
    for (let c = 0; c < logHeaders.length; c++) {
      if (c === 0 || c === logHeaders.length - 1) {
        doc.text(hx, doc.y - 12.5, logHeaders[c], 7.5, true, WHITE);
      } else {
        doc.textRight(hx + logCols[c] - 6, doc.y - 12.5, logHeaders[c], 7.5, true, WHITE);
      }
      hx += logCols[c];
    }
    doc.y -= 19;
  };

  // Ensure table header + at least first row stay together
  doc.ensureSpace(38, continuationTitle, reportId);
  drawLogTableHeader();

  const rowH = 16;
  for (let i = 0; i < session.readings.length; i++) {
    const jumped = doc.ensureSpace(rowH, continuationTitle, reportId);
    if (jumped) {
      drawLogTableHeader();
    }
    const r = session.readings[i];
    const evalRes = evaluateReading(r, thresholds);
    const statusLabel =
      evalRes.overall === 'critical' ? 'CRIT' : evalRes.overall === 'warning' ? 'WARN' : 'OK';
    const statusColor: Rgb =
      evalRes.overall === 'critical' ? RED_TEXT : evalRes.overall === 'warning' ? AMBER_TEXT : GREEN_ACCENT;

    doc.fillRect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, i % 2 === 1 ? BG_LIGHT : WHITE);
    doc.strokeRect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, [0.89, 0.91, 0.94], 0.4);

    const cells = [
      `${formatTimestampShort(r.rtcTimestamp)} IST`,
      r.particulateMassUgM3.toFixed(1),
      String(r.gasResponseRaw),
      String(r.gasVoltageMv),
      r.temperatureC.toFixed(1),
      r.humidityPct.toFixed(1),
      statusLabel,
    ];

    let rx = MARGIN_X + 6;
    for (let c = 0; c < cells.length; c++) {
      if (c === 0) {
        doc.text(rx, doc.y - 11, cells[c], 7.5, false, SLATE_700, '/F3');
      } else if (c === cells.length - 1) {
        doc.text(rx, doc.y - 11, cells[c], 7.5, true, statusColor);
      } else {
        doc.textRight(rx + logCols[c] - 6, doc.y - 11, cells[c], 7.5, false, SLATE_900, '/F3');
      }
      rx += logCols[c];
    }
    doc.y -= rowH;
  }

  const footerLeft = `DEMO DATA (Hardware Offline) | Generated: ${generatedAtIst}`;
  const bytes = doc.finalizeBytes(footerLeft, reportId);
  const filename = `PORTAIR_Report_${reportId}.pdf`;

  return {
    bytes,
    reportId,
    generatedAtIso,
    generatedAtIst,
    pageCount: doc.pages.length,
    filename,
  };
}

export function generatePortairPdfBytes(
  session: TestingSession,
  thresholds: ThresholdConfig,
): Uint8Array {
  return generatePortairPdf(session, thresholds).bytes;
}
