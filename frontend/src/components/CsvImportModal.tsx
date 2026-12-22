import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  Info,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { api, getErrorMessage } from '../lib/api';
import { classifyBloodPressure, classifyGlucose } from '../lib/clinical';
import {
  autoDetectMapping,
  buildColumnMetadata,
  mapBpRows,
  mapGlucoseRows,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  parseCsv,
  type BpColumnMapping,
  type BpFieldKey,
  type GlucoseColumnMapping,
  type GlucoseFieldKey,
  type ImportKind,
  type MappedRowsResult,
} from '../lib/csvImport';
import { formatReadingDateTime } from '../lib/format';
import type {
  BloodPressureRequest,
  BulkImportResponse,
  GlucoseRequest,
} from '../types/api';
import { ErrorBanner } from './ErrorBanner';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

export interface CsvImportModalProps {
  open: boolean;
  kind: ImportKind;
  onClose: () => void;
  onImported: () => void;
}

type WizardStep = 1 | 2 | 3 | 4;

interface FieldConfig<K extends string> {
  key: K;
  label: string;
  required: boolean;
  hint?: string;
}

const BP_FIELD_CONFIGS: ReadonlyArray<FieldConfig<BpFieldKey>> = [
  {
    key: 'date',
    label: 'Date (or Date & Time)',
    required: true,
    hint: 'Supports ISO, US dates (MM/DD/YYYY), or month names',
  },
  {
    key: 'time',
    label: 'Time',
    required: false,
    hint: 'Optional — only if Date and Time are in separate columns',
  },
  { key: 'systolic', label: 'Systolic (mmHg)', required: true },
  { key: 'diastolic', label: 'Diastolic (mmHg)', required: true },
  { key: 'heartRate', label: 'Heart Rate (bpm)', required: true },
  { key: 'notes', label: 'Notes', required: false },
];

const GLUCOSE_FIELD_CONFIGS: ReadonlyArray<FieldConfig<GlucoseFieldKey>> = [
  {
    key: 'date',
    label: 'Date (or Date & Time)',
    required: true,
    hint: 'Supports ISO, US dates (MM/DD/YYYY), or month names',
  },
  {
    key: 'time',
    label: 'Time',
    required: false,
    hint: 'Optional — only if Date and Time are in separate columns',
  },
  { key: 'glucoseLevel', label: 'Glucose Level (mg/dL)', required: true },
  { key: 'beforeMeal', label: 'Before Meal', required: false },
  { key: 'tooMuchFood', label: 'Too Much Food', required: false },
  { key: 'notEnoughFood', label: 'Not Enough Food', required: false },
  { key: 'notes', label: 'Notes', required: false },
];

const STEPS: ReadonlyArray<{ num: WizardStep; label: string }> = [
  { num: 1, label: 'Upload CSV' },
  { num: 2, label: 'Map Columns' },
  { num: 3, label: 'Preview' },
  { num: 4, label: 'Summary' },
];

const PREVIEW_LIMIT = 10;

function createEmptyMapping(kind: ImportKind): Record<string, number | null> {
  if (kind === 'bp') {
    return {
      date: null,
      time: null,
      systolic: null,
      diastolic: null,
      heartRate: null,
      notes: null,
    } satisfies BpColumnMapping;
  }
  return {
    date: null,
    time: null,
    glucoseLevel: null,
    beforeMeal: null,
    tooMuchFood: null,
    notEnoughFood: null,
    notes: null,
  } satisfies GlucoseColumnMapping;
}

function truncateText(text: string, maxLen = 28): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1)}…`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CsvImportModal({
  open,
  kind,
  onClose,
  onImported,
}: CsvImportModalProps) {
  const idPrefix = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<WizardStep>(1);
  const [hasHeader, setHasHeader] = useState(true);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, number | null>>(() =>
    createEmptyMapping(kind),
  );
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResponse | null>(null);

  // Reset all wizard state when modal closes or opens fresh
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setHasHeader(true);
    setFileName('');
    setFileSize(0);
    setRawRows([]);
    setMapping(createEmptyMapping(kind));
    setIsDragging(false);
    setUploadError(null);
    setSubmitError(null);
    setSubmitting(false);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open, kind]);

  const fieldConfigs: ReadonlyArray<FieldConfig<string>> =
    kind === 'bp' ? BP_FIELD_CONFIGS : GLUCOSE_FIELD_CONFIGS;

  const { headers, dataRows, samples, nonBlankDataRowCount } = useMemo(
    () => buildColumnMetadata(rawRows, hasHeader),
    [rawRows, hasHeader],
  );

  const unmappedColumns = useMemo(() => {
    const mappedSet = new Set<number>();
    for (const colIdx of Object.values(mapping)) {
      if (colIdx !== null) mappedSet.add(colIdx);
    }
    return headers
      .map((header, index) => ({ index, header }))
      .filter(({ index }) => !mappedSet.has(index));
  }, [headers, mapping]);

  const allRequiredMapped = useMemo(
    () =>
      fieldConfigs.every(
        (field) => !field.required || mapping[field.key] !== null,
      ),
    [fieldConfigs, mapping],
  );

  // Compute mapped/validated rows whenever in Step 3 or 4
  const bpMappedResult = useMemo<MappedRowsResult<BloodPressureRequest> | null>(() => {
    if (kind !== 'bp' || (step !== 3 && step !== 4)) return null;
    return mapBpRows(dataRows, mapping as BpColumnMapping, hasHeader);
  }, [kind, step, dataRows, mapping, hasHeader]);

  const glucoseMappedResult = useMemo<MappedRowsResult<GlucoseRequest> | null>(() => {
    if (kind !== 'glucose' || (step !== 3 && step !== 4)) return null;
    return mapGlucoseRows(dataRows, mapping as GlucoseColumnMapping, hasHeader);
  }, [kind, step, dataRows, mapping, hasHeader]);

  const activeResult = kind === 'bp' ? bpMappedResult : glucoseMappedResult;

  const handleSafeClose = () => {
    if (submitting) return;
    onClose();
  };

  const applyParsedFile = (file: File, text: string, headerFlag: boolean) => {
    const parsed = parseCsv(text);
    if (parsed.length === 0) {
      setUploadError(
        'The selected CSV file is empty or contains no readable rows.',
      );
      return;
    }

    const meta = buildColumnMetadata(parsed, headerFlag);
    const detected = headerFlag
      ? autoDetectMapping(meta.headers, kind)
      : createEmptyMapping(kind);

    setFileName(file.name);
    setFileSize(file.size);
    setRawRows(parsed);
    setMapping({ ...detected });
    setUploadError(null);
    setSubmitError(null);
    setStep(2);
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);

    const lowerName = file.name.toLowerCase();
    const validExtension =
      lowerName.endsWith('.csv') || lowerName.endsWith('.txt');
    const validMime =
      file.type === '' ||
      file.type === 'text/csv' ||
      file.type === 'text/plain' ||
      file.type === 'application/csv' ||
      file.type === 'application/vnd.ms-excel';

    if (!validExtension && !validMime) {
      setUploadError('Please select a valid .csv or .txt file.');
      return;
    }

    if (file.size === 0) {
      setUploadError('The selected file is empty (0 bytes).');
      return;
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setUploadError(
        `File is too large (${formatFileSize(file.size)}). Maximum allowed size is 5 MB.`,
      );
      return;
    }

    try {
      const text = await file.text();
      applyParsedFile(file, text, hasHeader);
    } catch {
      setUploadError('Unable to read the selected file. Please try again.');
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFileSelected(file);
    // Allow re-selecting the same file later
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFileSelected(file);
  };

  const handleToggleHasHeader = (nextHasHeader: boolean) => {
    setHasHeader(nextHasHeader);
    if (rawRows.length > 0) {
      const meta = buildColumnMetadata(rawRows, nextHasHeader);
      const detected = nextHasHeader
        ? autoDetectMapping(meta.headers, kind)
        : createEmptyMapping(kind);
      setMapping({ ...detected });
    }
  };

  const handleChooseDifferentFile = () => {
    setStep(1);
    setFileName('');
    setFileSize(0);
    setRawRows([]);
    setMapping(createEmptyMapping(kind));
    setUploadError(null);
    setSubmitError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleMappingChange = (fieldKey: string, value: string) => {
    setMapping((prev) => ({
      ...prev,
      [fieldKey]: value === '' ? null : Number(value),
    }));
  };

  const handleRunImport = async () => {
    if (!activeResult || activeResult.validRows.length === 0 || submitting) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      let response: BulkImportResponse;
      if (kind === 'bp' && bpMappedResult) {
        response = await api.importBpReadings(
          bpMappedResult.validRows.map((row) => row.data),
        );
      } else if (kind === 'glucose' && glucoseMappedResult) {
        response = await api.importGlucoseReadings(
          glucoseMappedResult.validRows.map((row) => row.data),
        );
      } else {
        return;
      }

      setImportResult(response);
      onImported();
      setStep(4);
    } catch (err) {
      setSubmitError(
        getErrorMessage(err, 'Failed to import readings. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    kind === 'bp' ? 'Import Blood Pressure CSV' : 'Import Blood Sugar CSV';
  const modalDescription =
    kind === 'bp'
      ? 'Import readings from HealthTracker, Omron, Withings, Apple Health, or any spreadsheet.'
      : 'Import readings from HealthTracker, Contour, Dexcom, FreeStyle Libre, or any spreadsheet.';

  const validCount = activeResult?.validRows.length ?? 0;
  const clientInvalidCount = activeResult?.invalidRows.length ?? 0;
  const totalInvalidSkipped =
    clientInvalidCount + (importResult?.invalidCount ?? 0);

  return (
    <Modal
      open={open}
      onClose={handleSafeClose}
      title={modalTitle}
      description={modalDescription}
      size="xl"
    >
      <div className="space-y-5">
        {/* Step Indicator */}
        <nav aria-label="Import progress">
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((s) => {
              const isCurrent = step === s.num;
              const isCompleted = step > s.num;
              return (
                <li
                  key={s.num}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    isCurrent
                      ? 'border-teal-600 bg-teal-50/70 text-teal-900 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                      : isCompleted
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50/60 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-teal-600 text-white'
                        : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      s.num
                    )}
                  </span>
                  <span className="truncate">{s.label}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* STEP 1: UPLOAD CSV */}
        {step === 1 && (
          <div className="space-y-4">
            <ErrorBanner message={uploadError} />

            <div
              onDragOver={handleDragOver}
              onDragEnter={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/40'
                  : 'border-slate-300 bg-slate-50/60 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-teal-600'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Drag and drop your CSV file here
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Accepts <span className="font-medium">.csv</span> or{' '}
                <span className="font-medium">.txt</span> files up to 5 MB (max{' '}
                {MAX_IMPORT_ROWS.toLocaleString()} rows per import)
              </p>

              <input
                ref={fileInputRef}
                id={`${idPrefix}-file`}
                type="file"
                accept=".csv,.txt,text/csv"
                onChange={handleFileInputChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Choose CSV File
              </button>
            </div>

            <label
              htmlFor={`${idPrefix}-step1-header`}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
            >
              <input
                id={`${idPrefix}-step1-header`}
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => setHasHeader(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600"
              />
              <span>
                <span className="font-medium">
                  First row contains column headers
                </span>
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                  (recommended for automatic column detection)
                </span>
              </span>
            </label>

            <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
              <p>
                Columns can be in any order — you&apos;ll map them in the next
                step, and extra columns are safely ignored.
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSafeClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: MAP COLUMNS */}
        {step === 2 && (
          <div className="space-y-4">
            {/* File summary & controls bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {fileName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {nonBlankDataRowCount.toLocaleString()} data{' '}
                    {nonBlankDataRowCount === 1 ? 'row' : 'rows'} •{' '}
                    {headers.length}{' '}
                    {headers.length === 1 ? 'column' : 'columns'} •{' '}
                    {formatFileSize(fileSize)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor={`${idPrefix}-step2-header`}
                  className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <input
                    id={`${idPrefix}-step2-header`}
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => handleToggleHasHeader(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-teal-600"
                  />
                  First row contains headers
                </label>

                <button
                  type="button"
                  onClick={handleChooseDifferentFile}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Choose Different File
                </button>
              </div>
            </div>

            {nonBlankDataRowCount === 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <p>
                  No data rows were found below the header row. If your file
                  does not include headers, uncheck{' '}
                  <strong>First row contains headers</strong> above.
                </p>
              </div>
            )}

            {nonBlankDataRowCount > MAX_IMPORT_ROWS && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <p>
                  This file contains{' '}
                  <strong>{nonBlankDataRowCount.toLocaleString()}</strong> data
                  rows, which exceeds the{' '}
                  <strong>{MAX_IMPORT_ROWS.toLocaleString()}-row</strong> limit
                  per batch. Only the first{' '}
                  <strong>{MAX_IMPORT_ROWS.toLocaleString()}</strong> rows will
                  be processed in this import.
                </p>
              </div>
            )}

            {/* Column Mapping Form */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {fieldConfigs.map((field) => {
                const selectId = `${idPrefix}-map-${field.key}`;
                const selectedCol = mapping[field.key];
                const isMissingRequired =
                  field.required && selectedCol === null;

                return (
                  <div
                    key={field.key}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isMissingRequired
                        ? 'border-amber-300 bg-amber-50/40 dark:border-amber-800/70 dark:bg-amber-950/20'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <label
                      htmlFor={selectId}
                      className="flex items-center justify-between gap-2 text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      <span>
                        {field.label}{' '}
                        {field.required ? (
                          <span className="text-rose-500" aria-hidden="true">
                            *
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                            (optional)
                          </span>
                        )}
                      </span>
                      {selectedCol !== null && (
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                          Col {selectedCol + 1}
                        </span>
                      )}
                    </label>
                    {field.hint && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {field.hint}
                      </p>
                    )}
                    <select
                      id={selectId}
                      value={selectedCol === null ? '' : String(selectedCol)}
                      onChange={(e) =>
                        handleMappingChange(field.key, e.target.value)
                      }
                      required={field.required}
                      className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-teal-500"
                    >
                      <option value="">
                        {field.required
                          ? '— Select column —'
                          : '— Do not import —'}
                      </option>
                      {headers.map((header, idx) => {
                        const sample = samples[idx];
                        const sampleText = sample
                          ? ` — e.g. ${truncateText(sample)}`
                          : ' — (empty)';
                        return (
                          <option key={idx} value={String(idx)}>
                            {`Col ${idx + 1}: "${truncateText(header, 24)}"${sampleText}`}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                );
              })}
            </div>

            {/* Unmapped / Ignored columns badges */}
            {unmappedColumns.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/30">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Unmapped columns (safely ignored):
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {unmappedColumns.map(({ index, header }) => (
                    <span
                      key={index}
                      className="inline-flex items-center rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Col {index + 1}: {truncateText(header, 26)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={handleSafeClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!allRequiredMapped || nonBlankDataRowCount === 0}
                onClick={() => {
                  setSubmitError(null);
                  setStep(3);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-45"
              >
                Next: Preview
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PREVIEW & IMPORT */}
        {step === 3 && activeResult && (
          <div className="space-y-4">
            <ErrorBanner message={submitError} />

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/35">
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  Ready to Import
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {activeResult.validRows.length.toLocaleString()}
                  <span className="ml-1.5 text-xs font-normal text-emerald-700/80 dark:text-emerald-300/80">
                    valid {activeResult.validRows.length === 1 ? 'row' : 'rows'}
                  </span>
                </p>
              </div>

              <div
                className={`rounded-2xl border p-4 ${
                  activeResult.invalidRows.length > 0
                    ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/35'
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <p
                  className={`text-xs font-medium ${
                    activeResult.invalidRows.length > 0
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Invalid Rows to Skip
                </p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    activeResult.invalidRows.length > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {activeResult.invalidRows.length.toLocaleString()}
                  <span
                    className={`ml-1.5 text-xs font-normal ${
                      activeResult.invalidRows.length > 0
                        ? 'text-amber-700/80 dark:text-amber-300/80'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {activeResult.invalidRows.length === 1 ? 'row' : 'rows'}
                  </span>
                </p>
              </div>
            </div>

            {/* Duplicate Handling Info Callout */}
            <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
                aria-hidden="true"
              />
              <p>
                Exact duplicates already in your log (or repeated within this
                file) will be skipped automatically by the server.
                {activeResult.truncatedCount > 0 && (
                  <>
                    {' '}
                    Note:{' '}
                    <strong>
                      {activeResult.truncatedCount.toLocaleString()}
                    </strong>{' '}
                    additional{' '}
                    {activeResult.truncatedCount === 1 ? 'row' : 'rows'} beyond
                    the {MAX_IMPORT_ROWS.toLocaleString()}-row batch limit were
                    excluded.
                  </>
                )}
              </p>
            </div>

            {/* Collapsible Invalid Rows Details */}
            {activeResult.invalidRows.length > 0 && (
              <details className="group rounded-xl border border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/25">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-amber-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-amber-200">
                  <span className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    View {activeResult.invalidRows.length.toLocaleString()}{' '}
                    invalid{' '}
                    {activeResult.invalidRows.length === 1 ? 'row' : 'rows'}{' '}
                    that will be skipped
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-amber-700 transition-transform group-open:rotate-90 dark:text-amber-300"
                    aria-hidden="true"
                  />
                </summary>
                <div className="max-h-44 overflow-y-auto border-t border-amber-200/80 px-4 py-2.5 dark:border-amber-900/50">
                  <ul className="space-y-1.5 text-xs text-amber-950 dark:text-amber-200">
                    {activeResult.invalidRows.map((err, idx) => (
                      <li
                        key={`${err.lineNumber}-${idx}`}
                        className="flex items-baseline gap-2"
                      >
                        <span className="shrink-0 rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                          Line {err.lineNumber}
                        </span>
                        <span>{err.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}

            {/* Preview Table */}
            {activeResult.validRows.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-8 text-center dark:border-slate-800 dark:bg-slate-800/30">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No valid readings ready to import
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Go back to column mapping to verify your selected columns or
                  check the invalid row details above.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {activeResult.validRows.length > PREVIEW_LIMIT
                      ? `Previewing first ${PREVIEW_LIMIT} of ${activeResult.validRows.length.toLocaleString()} valid readings`
                      : `Previewing all ${activeResult.validRows.length.toLocaleString()} valid ${
                          activeResult.validRows.length === 1
                            ? 'reading'
                            : 'readings'
                        }`}
                  </span>
                  <span>Parsed values</span>
                </div>

                <div className="overflow-x-auto">
                  {kind === 'bp' && bpMappedResult ? (
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50 font-semibold tracking-wide text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                          <th scope="col" className="px-3.5 py-2.5">
                            Line
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Date &amp; Time
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Systolic
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Diastolic
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Heart Rate
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Status
                          </th>
                          <th scope="col" className="px-3.5 py-2.5">
                            Notes
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {bpMappedResult.validRows
                          .slice(0, PREVIEW_LIMIT)
                          .map(({ lineNumber, data }) => {
                            const category = classifyBloodPressure(
                              data.systolic,
                              data.diastolic,
                            );
                            return (
                              <tr
                                key={lineNumber}
                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                              >
                                <td className="px-3.5 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                  {lineNumber}
                                </td>
                                <td className="px-3.5 py-2.5 font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                                  {formatReadingDateTime(data.readingAt)}
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                                  {data.systolic}{' '}
                                  <span className="font-normal text-slate-500 dark:text-slate-400">
                                    mmHg
                                  </span>
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                                  {data.diastolic}{' '}
                                  <span className="font-normal text-slate-500 dark:text-slate-400">
                                    mmHg
                                  </span>
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                                  {data.heartRate}{' '}
                                  <span className="font-normal text-slate-500 dark:text-slate-400">
                                    bpm
                                  </span>
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap">
                                  <StatusBadge
                                    label={category.label}
                                    tone={category.tone}
                                    title={category.description}
                                  />
                                </td>
                                <td className="max-w-[180px] px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                                  {data.notes ? (
                                    <span
                                      className="block truncate"
                                      title={data.notes}
                                    >
                                      {data.notes}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 dark:text-slate-600">
                                      —
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  ) : (
                    glucoseMappedResult && (
                      <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/50 font-semibold tracking-wide text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                            <th scope="col" className="px-3.5 py-2.5">
                              Line
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Date &amp; Time
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Glucose
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Status
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Meal Context
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                              Notes
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {glucoseMappedResult.validRows
                            .slice(0, PREVIEW_LIMIT)
                            .map(({ lineNumber, data }) => {
                              const category = classifyGlucose(
                                data.glucoseLevel,
                                data.beforeMeal,
                              );
                              const hasContext =
                                data.beforeMeal ||
                                data.tooMuchFood ||
                                data.notEnoughFood;
                              return (
                                <tr
                                  key={lineNumber}
                                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                                >
                                  <td className="px-3.5 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                                    {lineNumber}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                                    {formatReadingDateTime(data.readingAt)}
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                                    {data.glucoseLevel}{' '}
                                    <span className="font-normal text-slate-500 dark:text-slate-400">
                                      mg/dL
                                    </span>
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                                    <StatusBadge
                                      label={category.label}
                                      tone={category.tone}
                                      title={category.description}
                                    />
                                  </td>
                                  <td className="px-3.5 py-2.5">
                                    {hasContext ? (
                                      <div className="flex flex-wrap gap-1">
                                        {data.beforeMeal && (
                                          <span className="inline-flex items-center rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 ring-1 ring-teal-600/20 ring-inset dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-400/25">
                                            Before Meal
                                          </span>
                                        )}
                                        {data.tooMuchFood && (
                                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-600/20 ring-inset dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/25">
                                            Too Much Food
                                          </span>
                                        )}
                                        {data.notEnoughFood && (
                                          <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-600/20 ring-inset dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-400/25">
                                            Not Enough Food
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-slate-400 dark:text-slate-600">
                                        —
                                      </span>
                                    )}
                                  </td>
                                  <td className="max-w-[180px] px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                                    {data.notes ? (
                                      <span
                                        className="block truncate"
                                        title={data.notes}
                                      >
                                        {data.notes}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400 dark:text-slate-600">
                                        —
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setSubmitError(null);
                  setStep(2);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Mapping
              </button>

              <button
                type="button"
                disabled={validCount === 0 || submitting}
                onClick={() => void handleRunImport()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-45"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Importing…
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Import {validCount.toLocaleString()}{' '}
                    {validCount === 1 ? 'Reading' : 'Readings'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: IMPORT COMPLETE SUMMARY */}
        {step === 4 && importResult && (
          <div className="space-y-5">
            <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 px-6 py-6 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                Import Complete
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Finished processing <span className="font-medium">{fileName}</span>.
                Your readings and charts have been refreshed.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-slate-800/50">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Imported
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {importResult.importedCount.toLocaleString()}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Duplicates Skipped
                </p>
                <p className="mt-1 text-2xl font-bold text-sky-700 dark:text-sky-400">
                  {importResult.duplicateCount.toLocaleString()}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Invalid Skipped
                </p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    totalInvalidSkipped > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {totalInvalidSkipped.toLocaleString()}
                </p>
              </div>
            </div>

            {importResult.errors.length > 0 && (
              <details
                open
                className="group rounded-xl border border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/25"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-amber-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-amber-200">
                  <span className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    Server rejected {importResult.errors.length}{' '}
                    {importResult.errors.length === 1 ? 'row' : 'rows'}
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-amber-700 transition-transform group-open:rotate-90 dark:text-amber-300"
                    aria-hidden="true"
                  />
                </summary>
                <div className="max-h-40 overflow-y-auto border-t border-amber-200/80 px-4 py-2.5 dark:border-amber-900/50">
                  <ul className="space-y-1.5 text-xs text-amber-950 dark:text-amber-200">
                    {importResult.errors.map((err, idx) => {
                      const csvLine = activeResult?.validRows[err.rowIndex]?.lineNumber;
                      return (
                        <li
                          key={`${err.rowIndex}-${idx}`}
                          className="flex items-baseline gap-2"
                        >
                          <span className="shrink-0 rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                            {csvLine !== undefined
                              ? `Line ${csvLine}`
                              : `Row ${err.rowIndex + 1}`}
                          </span>
                          <span>{err.message}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </details>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleSafeClose}
                className="rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
