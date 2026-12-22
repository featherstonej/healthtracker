import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  HeartPulse,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BpChart } from '../components/BpChart';
import { BpReadingModal } from '../components/BpReadingModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CsvImportModal } from '../components/CsvImportModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { StatusBadge } from '../components/StatusBadge';
import { api, getErrorMessage } from '../lib/api';
import { classifyBloodPressure } from '../lib/clinical';
import { downloadCsv } from '../lib/csv';
import { formatReadingDateTime, parseLocalDateTime } from '../lib/format';
import type { BloodPressureMonthlyAvg, BloodPressureReading } from '../types/api';

type SortField = 'readingAt' | 'systolic' | 'diastolic' | 'heartRate';
type SortDir = 'asc' | 'desc';
type YearFilter = 'all' | number;

const PAGE_SIZES = [5, 10, 25] as const;

export function BloodPressurePage() {
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<YearFilter>(currentYear);
  const [availableYears, setAvailableYears] = useState<number[]>([currentYear]);

  const [readings, setReadings] = useState<BloodPressureReading[]>([]);
  const [averages, setAverages] = useState<BloodPressureMonthlyAvg[]>([]);
  const [loadingReadings, setLoadingReadings] = useState(true);
  const [loadingChart, setLoadingChart] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sortField, setSortField] = useState<SortField>('readingAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<BloodPressureReading | null>(null);
  const [deletingReading, setDeletingReading] = useState<BloodPressureReading | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadYears = useCallback(async () => {
    try {
      const years = await api.getBpYears();
      const merged = Array.from(new Set([currentYear, ...years])).sort((a, b) => b - a);
      setAvailableYears(merged);
    } catch {
      // Keep default currentYear if years list fails
    }
  }, [currentYear]);

  const loadReadings = useCallback(async (yearFilter: YearFilter) => {
    setLoadingReadings(true);
    setError(null);
    try {
      const data = await api.getBpReadings(yearFilter === 'all' ? undefined : yearFilter);
      setReadings(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load blood pressure readings.'));
    } finally {
      setLoadingReadings(false);
    }
  }, []);

  const loadAverages = useCallback(async (year: number) => {
    setLoadingChart(true);
    try {
      const data = await api.getBpAverages(year);
      setAverages(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load monthly blood pressure averages.'));
    } finally {
      setLoadingChart(false);
    }
  }, []);

  useEffect(() => {
    void loadYears();
  }, [loadYears]);

  useEffect(() => {
    void loadReadings(selectedYear);
  }, [selectedYear, loadReadings]);

  useEffect(() => {
    if (selectedYear === 'all') {
      setLoadingChart(false);
      return;
    }
    void loadAverages(selectedYear);
  }, [selectedYear, loadAverages]);

  const handleYearChange = (value: string) => {
    setPage(1);
    if (value === 'all') {
      setSelectedYear('all');
    } else {
      setSelectedYear(Number(value));
    }
  };

  const handleRefreshAll = useCallback(async () => {
    if (selectedYear === 'all') {
      await Promise.all([loadYears(), loadReadings('all')]);
    } else {
      await Promise.all([loadYears(), loadReadings(selectedYear), loadAverages(selectedYear)]);
    }
  }, [loadYears, loadReadings, loadAverages, selectedYear]);

  const handleSort = (field: SortField) => {
    setPage(1);
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const sortedReadings = useMemo(() => {
    const copy = [...readings];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortField === 'readingAt') {
        diff = parseLocalDateTime(a.readingAt).getTime() - parseLocalDateTime(b.readingAt).getTime();
      } else {
        diff = a[sortField] - b[sortField];
      }
      return sortDir === 'asc' ? diff : -diff;
    });
    return copy;
  }, [readings, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedReadings.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedReadings = sortedReadings.slice(startIdx, startIdx + pageSize);

  const yearRangeLabel = useMemo(() => {
    if (selectedYear !== 'all' || readings.length === 0) return undefined;
    let minYear = Infinity;
    let maxYear = -Infinity;
    for (const r of readings) {
      const y = parseLocalDateTime(r.readingAt).getFullYear();
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
    }
    if (!Number.isFinite(minYear) || !Number.isFinite(maxYear)) return undefined;
    return minYear === maxYear ? String(minYear) : `${minYear}–${maxYear}`;
  }, [selectedYear, readings]);

  const scopeLabel =
    selectedYear === 'all'
      ? yearRangeLabel
        ? `All Years (${yearRangeLabel})`
        : 'All Years'
      : String(selectedYear);

  const summary = useMemo(() => {
    if (readings.length === 0) return null;
    const n = readings.length;
    const avgSys = readings.reduce((sum, r) => sum + r.systolic, 0) / n;
    const avgDia = readings.reduce((sum, r) => sum + r.diastolic, 0) / n;
    const avgHr = readings.reduce((sum, r) => sum + r.heartRate, 0) / n;
    return { count: n, avgSys, avgDia, avgHr };
  }, [readings]);

  const handleExportCsv = () => {
    const label = selectedYear === 'all' ? 'all-years' : String(selectedYear);
    downloadCsv(
      `blood-pressure-${label}.csv`,
      ['Date & Time', 'Systolic (mmHg)', 'Diastolic (mmHg)', 'Heart Rate (bpm)', 'Category', 'Notes'],
      sortedReadings.map((r) => [
        r.readingAt,
        r.systolic,
        r.diastolic,
        r.heartRate,
        classifyBloodPressure(r.systolic, r.diastolic).label,
        r.notes ?? '',
      ]),
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingReading) return;
    setDeleteBusy(true);
    setError(null);
    try {
      await api.deleteBpReading(deletingReading.id);
      setDeletingReading(null);
      await handleRefreshAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete blood pressure reading.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      );
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-xs">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Blood Pressure
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Track systolic, diastolic, and heart rate trends over time.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="bp-year-filter"
              className="text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Year
            </label>
            <select
              id="bp-year-filter"
              value={String(selectedYear)}
              onChange={(e) => handleYearChange(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-2xs focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sortedReadings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingReading(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Reading
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Readings ({scopeLabel})
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary?.count ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Systolic</p>
          <p className="mt-1 text-2xl font-bold text-teal-700 dark:text-teal-400">
            {summary ? `${summary.avgSys.toFixed(1)}` : '—'}
            <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
              mmHg
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Diastolic</p>
          <p className="mt-1 text-2xl font-bold text-sky-700 dark:text-sky-400">
            {summary ? `${summary.avgDia.toFixed(1)}` : '—'}
            <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
              mmHg
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Heart Rate</p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {summary ? `${summary.avgHr.toFixed(1)}` : '—'}
            <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
              bpm
            </span>
          </p>
        </div>
      </div>

      {/* Monthly Averages Chart */}
      <BpChart
        data={averages}
        year={selectedYear}
        readings={readings}
        yearRangeLabel={yearRangeLabel}
        loading={selectedYear === 'all' ? loadingReadings : loadingChart}
      />

      {/* Readings Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recorded Readings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedYear === 'all'
                ? yearRangeLabel
                  ? `Showing readings across all years (${yearRangeLabel})`
                  : 'Showing readings across all years'
                : `Showing readings from ${selectedYear}`}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <label htmlFor="bp-page-size" className="font-medium">
              Rows per page:
            </label>
            <select
              id="bp-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadingReadings ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading blood pressure readings…
          </div>
        ) : sortedReadings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No readings found
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {selectedYear === 'all'
                ? 'Log your first blood pressure reading to get started.'
                : `No readings recorded in ${selectedYear}. Try another year or log a new reading.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingReading(null);
                setModalOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Log Blood Pressure
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                    <th
                      scope="col"
                      aria-sort={
                        sortField === 'readingAt'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-5 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('readingAt')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Date &amp; Time
                        {renderSortIcon('readingAt')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortField === 'systolic'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('systolic')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Systolic
                        {renderSortIcon('systolic')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortField === 'diastolic'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('diastolic')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Diastolic
                        {renderSortIcon('diastolic')}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortField === 'heartRate'
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className="px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort('heartRate')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                      >
                        Heart Rate
                        {renderSortIcon('heartRate')}
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Notes
                    </th>
                    <th scope="col" className="px-5 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedReadings.map((reading) => {
                    const category = classifyBloodPressure(reading.systolic, reading.diastolic);
                    return (
                      <tr
                        key={reading.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-5 py-3.5 font-medium whitespace-nowrap text-slate-900 dark:text-slate-100">
                          {formatReadingDateTime(reading.readingAt)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {reading.systolic}
                          </span>
                          <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">
                            mmHg
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {reading.diastolic}
                          </span>
                          <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">
                            mmHg
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {reading.heartRate}
                          </span>
                          <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">
                            bpm
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge
                            label={category.label}
                            tone={category.tone}
                            title={category.description}
                          />
                        </td>
                        <td className="max-w-[220px] px-4 py-3.5 text-slate-600 dark:text-slate-300">
                          {reading.notes ? (
                            <span className="block truncate" title={reading.notes}>
                              {reading.notes}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReading(reading);
                                setModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:text-slate-400 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
                              aria-label={`Edit reading from ${formatReadingDateTime(reading.readingAt)}`}
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingReading(reading)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                              aria-label={`Delete reading from ${formatReadingDateTime(reading.readingAt)}`}
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-600 sm:flex-row dark:border-slate-800 dark:text-slate-400">
              <p>
                Showing{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {startIdx + 1}
                </span>
                –
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {Math.min(startIdx + pageSize, sortedReadings.length)}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {sortedReadings.length}
                </span>{' '}
                readings
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </button>
                <span className="px-1 font-medium text-slate-700 dark:text-slate-300">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <BpReadingModal
        open={modalOpen}
        reading={editingReading}
        onClose={() => {
          setModalOpen(false);
          setEditingReading(null);
        }}
        onSaved={() => void handleRefreshAll()}
      />

      <CsvImportModal
        open={importOpen}
        kind="bp"
        onClose={() => setImportOpen(false)}
        onImported={() => void handleRefreshAll()}
      />

      <ConfirmDialog
        open={Boolean(deletingReading)}
        title="Delete Blood Pressure Reading"
        message={
          deletingReading
            ? `Are you sure you want to delete the reading (${deletingReading.systolic}/${deletingReading.diastolic} mmHg) from ${formatReadingDateTime(deletingReading.readingAt)}? This action cannot be undone.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingReading(null)}
      />
    </div>
  );
}
