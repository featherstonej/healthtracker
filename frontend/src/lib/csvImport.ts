import type { BloodPressureRequest, GlucoseRequest } from '../types/api';

export type ImportKind = 'bp' | 'glucose';

export type BpFieldKey =
  | 'date'
  | 'time'
  | 'systolic'
  | 'diastolic'
  | 'heartRate'
  | 'notes';

export type GlucoseFieldKey =
  | 'date'
  | 'time'
  | 'glucoseLevel'
  | 'beforeMeal'
  | 'tooMuchFood'
  | 'notEnoughFood'
  | 'notes';

export type BpColumnMapping = Record<BpFieldKey, number | null>;
export type GlucoseColumnMapping = Record<GlucoseFieldKey, number | null>;
export type AnyColumnMapping = BpColumnMapping | GlucoseColumnMapping;

export interface ParsedRowError {
  lineNumber: number;
  reason: string;
}

export interface ValidRow<T> {
  lineNumber: number;
  data: T;
}

export interface MappedRowsResult<T> {
  validRows: Array<ValidRow<T>>;
  invalidRows: ParsedRowError[];
  totalDataRows: number;
  skippedBlankRows: number;
  truncatedCount: number;
}

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_NOTES_LENGTH = 500;

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const TRUTHY_TOKENS = new Set([
  'true',
  'yes',
  'y',
  '1',
  'x',
  'checked',
  'fasting',
  'before',
  'before meal',
  'pre-meal',
  'pre meal',
  'premeal',
]);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

function isRowBlank(row: string[]): boolean {
  return row.every((cell) => cell.trim() === '');
}

/**
 * RFC-4180 compliant CSV parser.
 * Handles UTF-8 BOM, quoted fields, escaped quotes (""), embedded commas/newlines,
 * CRLF/LF/CR line endings, and strips trailing blank lines.
 */
export function parseCsv(text: string): string[][] {
  if (!text) return [];

  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && input[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += ch;
        i += 1;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      if (i + 1 < len && input[i + 1] === '\n') {
        i += 2;
      } else {
        i += 1;
      }
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      i += 1;
    } else {
      field += ch;
      i += 1;
    }
  }

  // Push final field/row if any content remains
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Strip trailing blank lines
  while (rows.length > 0 && isRowBlank(rows[rows.length - 1])) {
    rows.pop();
  }

  return rows;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function expandYear(rawYear: number): number {
  if (rawYear >= 100) return rawYear;
  return rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear;
}

interface ParsedTime {
  hour: number;
  minute: number;
  second: number;
}

function parseTimePart(raw: string): ParsedTime | null {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Matches "8:30", "08:30:15", "8:30:15.123", "8:30 AM", "7:15 p.m.", "14:30:00", "8 AM"
  const match = cleaned.match(
    /^(\d{1,2})(?::(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(a\.?m\.?|p\.?m\.?)?$/i,
  );
  if (!match) return null;

  const hourRaw = Number(match[1]);
  const hasMinutes = match[2] !== undefined;
  const minute = hasMinutes ? Number(match[2]) : 0;
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  const meridiemRaw = match[4]?.replace(/\./g, '').toLowerCase();

  // Bare number without minutes or AM/PM is not a time
  if (!hasMinutes && !meridiemRaw) {
    return null;
  }

  if (minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }

  let hour = hourRaw;
  if (meridiemRaw) {
    if (hourRaw < 1 || hourRaw > 12) return null;
    if (meridiemRaw === 'am') {
      hour = hourRaw === 12 ? 0 : hourRaw;
    } else {
      hour = hourRaw === 12 ? 12 : hourRaw + 12;
    }
  } else if (hourRaw < 0 || hourRaw > 23) {
    return null;
  }

  return { hour, minute, second };
}

function formatIsoLocalDateTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

function resolveFinalTime(
  embeddedTimeRaw: string | undefined,
  separateTimeRaw: string,
): ParsedTime | null {
  const trimmedEmbedded = embeddedTimeRaw?.trim() ?? '';

  if (separateTimeRaw) {
    const parsedSeparate = parseTimePart(separateTimeRaw);
    if (!parsedSeparate) return null;
    return parsedSeparate;
  }

  if (trimmedEmbedded) {
    return parseTimePart(trimmedEmbedded);
  }

  // Date-only defaults to 08:00:00
  return { hour: 8, minute: 0, second: 0 };
}

/**
 * Parses common CSV date and optional time strings into an ISO LocalDateTime
 * string (`YYYY-MM-DDTHH:mm:ss`) compatible with Spring Boot `LocalDateTime`.
 * Validates real calendar dates (rejecting e.g. month 13 or Feb 31).
 */
export function parseFlexibleDateTime(dateRaw: string, timeRaw?: string): string | null {
  const dStr = dateRaw.trim();
  const tStr = (timeRaw ?? '').trim();
  if (!dStr) return null;

  // 1. ISO 8601 with explicit timezone (Z or +/-HH:MM or +/-HHMM), e.g. 2026-12-20T08:30:00Z
  const isoTzMatch = dStr.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})$/i,
  );
  if (isoTzMatch) {
    const year = Number(isoTzMatch[1]);
    const month = Number(isoTzMatch[2]);
    const day = Number(isoTzMatch[3]);
    const hour = Number(isoTzMatch[4]);
    const minute = Number(isoTzMatch[5]);
    const second = isoTzMatch[6] !== undefined ? Number(isoTzMatch[6]) : 0;

    if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59 || second > 59) {
      return null;
    }

    let tz = isoTzMatch[7].toUpperCase();
    if (tz !== 'Z' && !tz.includes(':')) {
      tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
    }
    const normalizedIso = `${formatIsoLocalDateTime(year, month, day, hour, minute, second)}${tz}`;
    const parsedDate = new Date(normalizedIso);
    if (Number.isNaN(parsedDate.getTime())) return null;

    if (tStr) {
      const overrideTime = parseTimePart(tStr);
      if (!overrideTime) return null;
      return formatIsoLocalDateTime(
        parsedDate.getFullYear(),
        parsedDate.getMonth() + 1,
        parsedDate.getDate(),
        overrideTime.hour,
        overrideTime.minute,
        overrideTime.second,
      );
    }

    return formatIsoLocalDateTime(
      parsedDate.getFullYear(),
      parsedDate.getMonth() + 1,
      parsedDate.getDate(),
      parsedDate.getHours(),
      parsedDate.getMinutes(),
      parsedDate.getSeconds(),
    );
  }

  // 2. ISO-like YYYY-MM-DD or YYYY/MM/DD with optional time
  const isoLocalMatch = dStr.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T,\s]+(.+))?$/,
  );
  if (isoLocalMatch) {
    const year = Number(isoLocalMatch[1]);
    const month = Number(isoLocalMatch[2]);
    const day = Number(isoLocalMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;

    const time = resolveFinalTime(isoLocalMatch[4], tStr);
    if (!time) return null;
    return formatIsoLocalDateTime(year, month, day, time.hour, time.minute, time.second);
  }

  // 3. US numeric M/D/YYYY, MM/DD/YYYY, M/D/YY, M-D-YYYY with optional time
  const usMatch = dStr.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})(?:[\s,T]+(.+))?$/,
  );
  if (usMatch) {
    const month = Number(usMatch[1]);
    const day = Number(usMatch[2]);
    const year = expandYear(Number(usMatch[3]));
    if (!isValidCalendarDate(year, month, day)) return null;

    const time = resolveFinalTime(usMatch[4], tStr);
    if (!time) return null;
    return formatIsoLocalDateTime(year, month, day, time.hour, time.minute, time.second);
  }

  // 4. Month-name first: "Dec 20, 2026", "December 20, 2026 8:30 AM", "Dec 20, 2026 • 8:30 AM"
  const mdyTextMatch = dStr.match(
    /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,\s*|\s+)(\d{2}|\d{4})(?:(?:[\s,•·-]+|\s+at\s+)(.+))?$/i,
  );
  if (mdyTextMatch) {
    const month = MONTH_MAP[mdyTextMatch[1].toLowerCase()];
    const day = Number(mdyTextMatch[2]);
    const year = expandYear(Number(mdyTextMatch[3]));
    if (!month || !isValidCalendarDate(year, month, day)) return null;

    const time = resolveFinalTime(mdyTextMatch[4], tStr);
    if (!time) return null;
    return formatIsoLocalDateTime(year, month, day, time.hour, time.minute, time.second);
  }

  // 5. Day first with month name: "20-Dec-2026", "20 Dec 2026 8:30 AM"
  const dmyTextMatch = dStr.match(
    /^(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?[\s-]+(\d{2}|\d{4})(?:(?:[\s,•·-]+|\s+at\s+)(.+))?$/i,
  );
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const month = MONTH_MAP[dmyTextMatch[2].toLowerCase()];
    const year = expandYear(Number(dmyTextMatch[3]));
    if (!month || !isValidCalendarDate(year, month, day)) return null;

    const time = resolveFinalTime(dmyTextMatch[4], tStr);
    if (!time) return null;
    return formatIsoLocalDateTime(year, month, day, time.hour, time.minute, time.second);
  }

  return null;
}

/**
 * Extracts a clean finite number from strings like "120 mmHg", "98 mg/dL", "72.0", "1,050".
 * Rejects ambiguous compound values such as "120/80".
 */
export function parseFlexibleNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(?:\s*[a-zA-Z%]+(?:\/[a-zA-Z]+)*)?$/,
  );
  if (!match) return null;

  const numericStr = match[1].replace(/,/g, '');
  const value = Number(numericStr);
  return Number.isFinite(value) ? value : null;
}

/**
 * Parses common boolean CSV tokens case-insensitively.
 */
export function parseFlexibleBoolean(raw: string): boolean {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return TRUTHY_TOKENS.has(normalized);
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function stripUnits(normalized: string): string {
  return normalized.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
}

function hasWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`, 'i').test(text);
}

function scoreHeaderForField(header: string, field: BpFieldKey | GlucoseFieldKey): number {
  const norm = normalizeHeader(header);
  if (!norm) return 0;
  const bare = stripUnits(norm);

  switch (field) {
    case 'date': {
      if (
        norm === 'date & time' ||
        norm === 'date and time' ||
        norm === 'date/time' ||
        norm === 'datetime' ||
        norm === 'reading at' ||
        norm === 'readingat' ||
        norm === 'timestamp' ||
        norm === 'device timestamp' ||
        norm === 'recorded at' ||
        norm === 'measured at' ||
        bare === 'timestamp' ||
        bare === 'date & time' ||
        bare === 'date and time'
      ) {
        return 100;
      }
      if (
        bare === 'date' ||
        bare === 'reading date' ||
        bare === 'measurement date' ||
        bare === 'start date' ||
        bare === 'startdate' ||
        bare === 'day'
      ) {
        return 92;
      }
      if (
        norm.includes('timestamp') ||
        norm.includes('datetime') ||
        (hasWord(norm, 'date') && !norm.includes('birth') && !norm.includes('update'))
      ) {
        return 75;
      }
      return 0;
    }

    case 'time': {
      // Never steal a combined Date & Time / Timestamp column
      if (norm.includes('date') || norm.includes('timestamp') || norm.includes('datetime')) {
        return 0;
      }
      if (
        bare === 'time' ||
        bare === 'reading time' ||
        bare === 'measurement time' ||
        bare === 'time of day' ||
        bare === 'clock'
      ) {
        return 100;
      }
      if (hasWord(norm, 'time')) {
        return 70;
      }
      return 0;
    }

    case 'systolic': {
      if (
        norm === 'systolic (mmhg)' ||
        bare === 'systolic' ||
        bare === 'sys' ||
        bare === 'sbp' ||
        bare === 'systolic bp' ||
        bare === 'systolic pressure' ||
        bare === 'systolic blood pressure'
      ) {
        return 100;
      }
      if (norm.includes('systolic') || hasWord(bare, 'sys') || hasWord(bare, 'sbp')) {
        return 80;
      }
      return 0;
    }

    case 'diastolic': {
      if (
        norm === 'diastolic (mmhg)' ||
        bare === 'diastolic' ||
        bare === 'dia' ||
        bare === 'dbp' ||
        bare === 'diastolic bp' ||
        bare === 'diastolic pressure' ||
        bare === 'diastolic blood pressure'
      ) {
        return 100;
      }
      if (norm.includes('diastolic') || hasWord(bare, 'dia') || hasWord(bare, 'dbp')) {
        return 80;
      }
      return 0;
    }

    case 'heartRate': {
      if (
        norm === 'heart rate (bpm)' ||
        bare === 'heart rate' ||
        bare === 'heartrate' ||
        bare === 'pulse' ||
        bare === 'pulse rate' ||
        bare === 'hr' ||
        bare === 'bpm'
      ) {
        return 100;
      }
      if (
        norm.includes('heart rate') ||
        norm.includes('heartrate') ||
        norm.includes('pulse') ||
        hasWord(bare, 'hr') ||
        hasWord(bare, 'bpm')
      ) {
        return 80;
      }
      return 0;
    }

    case 'glucoseLevel': {
      if (
        norm === 'glucose (mg/dl)' ||
        norm === 'glucose level (mg/dl)' ||
        norm === 'glucose value (mg/dl)' ||
        norm === 'historic glucose mg/dl' ||
        norm === 'scan glucose mg/dl' ||
        bare === 'glucose' ||
        bare === 'glucose level' ||
        bare === 'glucose value' ||
        bare === 'blood glucose' ||
        bare === 'blood sugar' ||
        bare === 'glucoselevel' ||
        bare === 'bg' ||
        bare === 'sugar'
      ) {
        return 100;
      }
      if (
        norm.includes('glucose') ||
        norm.includes('blood sugar') ||
        norm.includes('glycemia') ||
        (norm.includes('mg/dl') && norm.includes('value'))
      ) {
        return 85;
      }
      if (hasWord(bare, 'bg') || hasWord(bare, 'sugar')) {
        return 65;
      }
      return 0;
    }

    case 'beforeMeal': {
      if (
        bare === 'before meal' ||
        bare === 'beforemeal' ||
        bare === 'pre meal' ||
        bare === 'premeal' ||
        bare === 'fasting' ||
        bare === 'is fasting' ||
        bare === 'meal marker'
      ) {
        return 100;
      }
      if (
        norm.includes('before meal') ||
        norm.includes('pre meal') ||
        norm.includes('premeal') ||
        norm.includes('fasting')
      ) {
        return 80;
      }
      return 0;
    }

    case 'tooMuchFood': {
      if (
        bare === 'too much food' ||
        bare === 'toomuchfood' ||
        bare === 'too much' ||
        bare === 'overeat' ||
        bare === 'overeating' ||
        bare === 'heavy meal'
      ) {
        return 100;
      }
      if (norm.includes('too much') || norm.includes('overeat')) {
        return 80;
      }
      return 0;
    }

    case 'notEnoughFood': {
      if (
        bare === 'not enough food' ||
        bare === 'notenoughfood' ||
        bare === 'not enough' ||
        bare === 'undereat' ||
        bare === 'undereating' ||
        bare === 'skipped meal'
      ) {
        return 100;
      }
      if (norm.includes('not enough') || norm.includes('undereat')) {
        return 80;
      }
      return 0;
    }

    case 'notes': {
      if (
        bare === 'notes' ||
        bare === 'note' ||
        bare === 'comments' ||
        bare === 'comment' ||
        bare === 'memo' ||
        bare === 'remarks' ||
        bare === 'remark'
      ) {
        return 100;
      }
      if (
        norm.includes('note') ||
        norm.includes('comment') ||
        norm.includes('memo') ||
        norm.includes('remark')
      ) {
        return 75;
      }
      return 0;
    }
  }
}

function assignBestColumns<K extends BpFieldKey | GlucoseFieldKey>(
  headers: string[],
  fields: readonly K[],
): Record<K, number | null> {
  const result = {} as Record<K, number | null>;
  for (const field of fields) {
    result[field] = null;
  }

  const candidates: Array<{ field: K; colIndex: number; score: number }> = [];
  for (const field of fields) {
    headers.forEach((header, colIndex) => {
      const score = scoreHeaderForField(header, field);
      if (score > 0) {
        candidates.push({ field, colIndex, score });
      }
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.colIndex - b.colIndex;
  });

  const usedCols = new Set<number>();
  for (const candidate of candidates) {
    if (result[candidate.field] === null && !usedCols.has(candidate.colIndex)) {
      result[candidate.field] = candidate.colIndex;
      usedCols.add(candidate.colIndex);
    }
  }

  return result;
}

const BP_FIELDS: readonly BpFieldKey[] = [
  'date',
  'time',
  'systolic',
  'diastolic',
  'heartRate',
  'notes',
];

const GLUCOSE_FIELDS: readonly GlucoseFieldKey[] = [
  'date',
  'time',
  'glucoseLevel',
  'beforeMeal',
  'tooMuchFood',
  'notEnoughFood',
  'notes',
];

export function autoDetectMapping(headers: string[], kind: 'bp'): BpColumnMapping;
export function autoDetectMapping(headers: string[], kind: 'glucose'): GlucoseColumnMapping;
export function autoDetectMapping(
  headers: string[],
  kind: ImportKind,
): BpColumnMapping | GlucoseColumnMapping;
export function autoDetectMapping(
  headers: string[],
  kind: ImportKind,
): BpColumnMapping | GlucoseColumnMapping {
  if (kind === 'bp') {
    return assignBestColumns(headers, BP_FIELDS);
  }
  return assignBestColumns(headers, GLUCOSE_FIELDS);
}

/**
 * Computes column display headers and first non-empty sample values for each column.
 */
export function buildColumnMetadata(
  rows: string[][],
  hasHeader: boolean,
): {
  headers: string[];
  dataRows: string[][];
  samples: string[];
  nonBlankDataRowCount: number;
} {
  if (rows.length === 0) {
    return { headers: [], dataRows: [], samples: [], nonBlankDataRowCount: 0 };
  }

  const columnCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const headerRow = hasHeader ? rows[0] : [];
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const headers = Array.from({ length: columnCount }, (_, idx) => {
    if (hasHeader) {
      const raw = (headerRow[idx] ?? '').trim();
      return raw || `Column ${idx + 1}`;
    }
    return `Column ${idx + 1}`;
  });

  const samples = Array.from({ length: columnCount }, (_, idx) => {
    const scanLimit = Math.min(dataRows.length, 100);
    for (let r = 0; r < scanLimit; r += 1) {
      const val = (dataRows[r][idx] ?? '').trim();
      if (val) return val;
    }
    return '';
  });

  let nonBlankDataRowCount = 0;
  for (const r of dataRows) {
    if (!isRowBlank(r)) {
      nonBlankDataRowCount += 1;
    }
  }

  return { headers, dataRows, samples, nonBlankDataRowCount };
}

function getCell(row: string[], colIndex: number | null): string {
  if (colIndex === null || colIndex < 0 || colIndex >= row.length) {
    return '';
  }
  return row[colIndex] ?? '';
}

function validateAndCleanNotes(raw: string): { notes: string | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { notes: null, error: null };
  if (trimmed.length > MAX_NOTES_LENGTH) {
    return {
      notes: null,
      error: `Notes exceed ${MAX_NOTES_LENGTH} characters (${trimmed.length} chars)`,
    };
  }
  return { notes: trimmed, error: null };
}

/**
 * Maps and validates CSV data rows into `BloodPressureRequest` records.
 */
export function mapBpRows(
  dataRows: string[][],
  mapping: BpColumnMapping,
  hasHeader: boolean,
): MappedRowsResult<BloodPressureRequest> {
  const validRows: Array<ValidRow<BloodPressureRequest>> = [];
  const invalidRows: ParsedRowError[] = [];
  let totalDataRows = 0;
  let skippedBlankRows = 0;
  let truncatedCount = 0;

  for (let i = 0; i < dataRows.length; i += 1) {
    const row = dataRows[i];
    if (isRowBlank(row)) {
      skippedBlankRows += 1;
      continue;
    }

    totalDataRows += 1;
    if (totalDataRows > MAX_IMPORT_ROWS) {
      truncatedCount += 1;
      continue;
    }

    const lineNumber = hasHeader ? i + 2 : i + 1;
    const reasons: string[] = [];

    const dateRaw = getCell(row, mapping.date);
    const timeRaw = getCell(row, mapping.time);
    const readingAt = parseFlexibleDateTime(dateRaw, timeRaw);
    if (!readingAt) {
      const combined = timeRaw.trim() ? `${dateRaw.trim()} ${timeRaw.trim()}` : dateRaw.trim();
      reasons.push(
        combined
          ? `Could not parse date/time "${combined}"`
          : 'Missing date/time',
      );
    }

    const sysRaw = getCell(row, mapping.systolic);
    const sysNum = parseFlexibleNumber(sysRaw);
    const systolic = sysNum !== null ? Math.round(sysNum) : null;
    if (systolic === null || systolic < 40 || systolic > 300) {
      reasons.push(
        sysRaw.trim()
          ? `Invalid systolic "${sysRaw.trim()}" (must be 40–300 mmHg)`
          : 'Missing systolic value',
      );
    }

    const diaRaw = getCell(row, mapping.diastolic);
    const diaNum = parseFlexibleNumber(diaRaw);
    const diastolic = diaNum !== null ? Math.round(diaNum) : null;
    if (diastolic === null || diastolic < 20 || diastolic > 200) {
      reasons.push(
        diaRaw.trim()
          ? `Invalid diastolic "${diaRaw.trim()}" (must be 20–200 mmHg)`
          : 'Missing diastolic value',
      );
    }

    const hrRaw = getCell(row, mapping.heartRate);
    const hrNum = parseFlexibleNumber(hrRaw);
    const heartRate = hrNum !== null ? Math.round(hrNum) : null;
    if (heartRate === null || heartRate < 20 || heartRate > 250) {
      reasons.push(
        hrRaw.trim()
          ? `Invalid heart rate "${hrRaw.trim()}" (must be 20–250 bpm)`
          : 'Missing heart rate value',
      );
    }

    const notesResult = validateAndCleanNotes(getCell(row, mapping.notes));
    if (notesResult.error) {
      reasons.push(notesResult.error);
    }

    if (
      reasons.length > 0 ||
      !readingAt ||
      systolic === null ||
      diastolic === null ||
      heartRate === null
    ) {
      invalidRows.push({ lineNumber, reason: reasons.join('; ') });
    } else {
      validRows.push({
        lineNumber,
        data: {
          readingAt,
          systolic,
          diastolic,
          heartRate,
          notes: notesResult.notes,
        },
      });
    }
  }

  return { validRows, invalidRows, totalDataRows, skippedBlankRows, truncatedCount };
}

/**
 * Maps and validates CSV data rows into `GlucoseRequest` records.
 */
export function mapGlucoseRows(
  dataRows: string[][],
  mapping: GlucoseColumnMapping,
  hasHeader: boolean,
): MappedRowsResult<GlucoseRequest> {
  const validRows: Array<ValidRow<GlucoseRequest>> = [];
  const invalidRows: ParsedRowError[] = [];
  let totalDataRows = 0;
  let skippedBlankRows = 0;
  let truncatedCount = 0;

  for (let i = 0; i < dataRows.length; i += 1) {
    const row = dataRows[i];
    if (isRowBlank(row)) {
      skippedBlankRows += 1;
      continue;
    }

    totalDataRows += 1;
    if (totalDataRows > MAX_IMPORT_ROWS) {
      truncatedCount += 1;
      continue;
    }

    const lineNumber = hasHeader ? i + 2 : i + 1;
    const reasons: string[] = [];

    const dateRaw = getCell(row, mapping.date);
    const timeRaw = getCell(row, mapping.time);
    const readingAt = parseFlexibleDateTime(dateRaw, timeRaw);
    if (!readingAt) {
      const combined = timeRaw.trim() ? `${dateRaw.trim()} ${timeRaw.trim()}` : dateRaw.trim();
      reasons.push(
        combined
          ? `Could not parse date/time "${combined}"`
          : 'Missing date/time',
      );
    }

    const glRaw = getCell(row, mapping.glucoseLevel);
    const glNum = parseFlexibleNumber(glRaw);
    const glucoseLevel = glNum !== null ? Math.round(glNum) : null;
    if (glucoseLevel === null || glucoseLevel < 20 || glucoseLevel > 1000) {
      reasons.push(
        glRaw.trim()
          ? `Invalid glucose level "${glRaw.trim()}" (must be 20–1000 mg/dL)`
          : 'Missing glucose level',
      );
    }

    const beforeMeal =
      mapping.beforeMeal !== null
        ? parseFlexibleBoolean(getCell(row, mapping.beforeMeal))
        : false;
    const tooMuchFood =
      mapping.tooMuchFood !== null
        ? parseFlexibleBoolean(getCell(row, mapping.tooMuchFood))
        : false;
    const notEnoughFood =
      mapping.notEnoughFood !== null
        ? parseFlexibleBoolean(getCell(row, mapping.notEnoughFood))
        : false;

    const notesResult = validateAndCleanNotes(getCell(row, mapping.notes));
    if (notesResult.error) {
      reasons.push(notesResult.error);
    }

    if (reasons.length > 0 || !readingAt || glucoseLevel === null) {
      invalidRows.push({ lineNumber, reason: reasons.join('; ') });
    } else {
      validRows.push({
        lineNumber,
        data: {
          readingAt,
          glucoseLevel,
          beforeMeal,
          tooMuchFood,
          notEnoughFood,
          notes: notesResult.notes,
        },
      });
    }
  }

  return { validRows, invalidRows, totalDataRows, skippedBlankRows, truncatedCount };
}
