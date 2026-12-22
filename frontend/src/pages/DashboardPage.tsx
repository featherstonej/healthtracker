import {
  ArrowRight,
  Droplets,
  HeartPulse,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BpReadingModal } from '../components/BpReadingModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { GlucoseReadingModal } from '../components/GlucoseReadingModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/useAuth';
import { api, getErrorMessage } from '../lib/api';
import { classifyBloodPressure, classifyGlucose } from '../lib/clinical';
import { formatDateOnly, formatReadingDateTime, parseLocalDateTime } from '../lib/format';
import type { BloodPressureReading, GlucoseReading } from '../types/api';

function sortDescByReadingAt<T extends { readingAt: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => parseLocalDateTime(b.readingAt).getTime() - parseLocalDateTime(a.readingAt).getTime(),
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [bpReadings, setBpReadings] = useState<BloodPressureReading[]>([]);
  const [glucoseReadings, setGlucoseReadings] = useState<GlucoseReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bpModalOpen, setBpModalOpen] = useState(false);
  const [glucoseModalOpen, setGlucoseModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [bp, glucose] = await Promise.all([
        api.getBpReadings(),
        api.getGlucoseReadings(),
      ]);
      setBpReadings(sortDescByReadingAt(bp));
      setGlucoseReadings(sortDescByReadingAt(glucose));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your dashboard overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const latestBp = bpReadings[0] ?? null;
  const latestGlucose = glucoseReadings[0] ?? null;
  const latestBpCategory = latestBp
    ? classifyBloodPressure(latestBp.systolic, latestBp.diastolic)
    : null;
  const latestGlucoseCategory = latestGlucose
    ? classifyGlucose(latestGlucose.glucoseLevel, latestGlucose.beforeMeal)
    : null;

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Welcome back, {user?.firstName ?? 'there'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Here is your latest health snapshot and recent activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setBpModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log Blood Pressure
          </button>
          <button
            type="button"
            onClick={() => setGlucoseModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log Blood Sugar
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Latest Blood Pressure */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Latest Blood Pressure
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {latestBp ? formatReadingDateTime(latestBp.readingAt) : 'No readings yet'}
                </p>
              </div>
            </div>
            {latestBpCategory && (
              <StatusBadge
                label={latestBpCategory.label}
                tone={latestBpCategory.tone}
                title={latestBpCategory.description}
              />
            )}
          </div>

          <div className="mt-5">
            {loading ? (
              <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            ) : latestBp ? (
              <div className="flex items-baseline gap-3">
                <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {latestBp.systolic}
                  <span className="text-slate-400 dark:text-slate-600">/</span>
                  {latestBp.diastolic}
                  <span className="ml-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                    mmHg
                  </span>
                </p>
                <span className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  ♥ {latestBp.heartRate} bpm
                </span>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Record your first reading to see your AHA blood pressure status.
              </p>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to="/bp"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              View blood pressure log
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Latest Blood Glucose */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Latest Blood Sugar
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {latestGlucose ? formatReadingDateTime(latestGlucose.readingAt) : 'No readings yet'}
                </p>
              </div>
            </div>
            {latestGlucoseCategory && (
              <StatusBadge
                label={latestGlucoseCategory.label}
                tone={latestGlucoseCategory.tone}
                title={latestGlucoseCategory.description}
              />
            )}
          </div>

          <div className="mt-5">
            {loading ? (
              <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            ) : latestGlucose ? (
              <div className="flex flex-wrap items-baseline gap-2.5">
                <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {latestGlucose.glucoseLevel}
                  <span className="ml-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                    mg/dL
                  </span>
                </p>
                {latestGlucose.beforeMeal && (
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    Before Meal
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Record your first glucose check to track trends over time.
              </p>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to="/glucose"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              View blood sugar log
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Health Profile Summary */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Medical Profile
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
              </div>
            </div>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {bpReadings.length + glucoseReadings.length} total logs
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Blood Type</dt>
              <dd className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                {user?.bloodType?.type ?? 'Not set'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Date of Birth</dt>
              <dd className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatDateOnly(user?.dateOfBirth ?? null)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to="/profile"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              Manage profile &amp; security
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>

      {/* Recent Activity Previews */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Blood Pressure */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Blood Pressure
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest 5 recorded readings
              </p>
            </div>
            <Link
              to="/bp"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline dark:text-teal-400 dark:hover:text-teal-300"
            >
              See all ({bpReadings.length})
            </Link>
          </div>

          {loading ? (
            <div className="p-5 text-sm text-slate-500 dark:text-slate-400">
              Loading recent readings…
            </div>
          ) : bpReadings.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No blood pressure readings yet
              </p>
              <button
                type="button"
                onClick={() => setBpModalOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add your first reading
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {bpReadings.slice(0, 5).map((r) => {
                const cat = classifyBloodPressure(r.systolic, r.diastolic);
                return (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {r.systolic}/{r.diastolic}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">mmHg</span>
                        <span className="mx-2 text-slate-300 dark:text-slate-600">•</span>
                        <span className="text-slate-700 dark:text-slate-300">{r.heartRate} bpm</span>
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatReadingDateTime(r.readingAt)}
                        {r.notes ? ` — ${r.notes}` : ''}
                      </p>
                    </div>
                    <StatusBadge label={cat.label} tone={cat.tone} title={cat.description} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Glucose */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Blood Sugar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest 5 recorded readings
              </p>
            </div>
            <Link
              to="/glucose"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline dark:text-teal-400 dark:hover:text-teal-300"
            >
              See all ({glucoseReadings.length})
            </Link>
          </div>

          {loading ? (
            <div className="p-5 text-sm text-slate-500 dark:text-slate-400">
              Loading recent readings…
            </div>
          ) : glucoseReadings.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No blood sugar readings yet
              </p>
              <button
                type="button"
                onClick={() => setGlucoseModalOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add your first reading
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {glucoseReadings.slice(0, 5).map((r) => {
                const cat = classifyGlucose(r.glucoseLevel, r.beforeMeal);
                return (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {r.glucoseLevel}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            mg/dL
                          </span>
                        </p>
                        {r.beforeMeal && (
                          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                            Before Meal
                          </span>
                        )}
                        {r.tooMuchFood && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Too Much Food
                          </span>
                        )}
                        {r.notEnoughFood && (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                            Not Enough Food
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatReadingDateTime(r.readingAt)}
                        {r.notes ? ` — ${r.notes}` : ''}
                      </p>
                    </div>
                    <StatusBadge label={cat.label} tone={cat.tone} title={cat.description} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <BpReadingModal
        open={bpModalOpen}
        reading={null}
        onClose={() => setBpModalOpen(false)}
        onSaved={() => void loadData()}
      />

      <GlucoseReadingModal
        open={glucoseModalOpen}
        reading={null}
        onClose={() => setGlucoseModalOpen(false)}
        onSaved={() => void loadData()}
      />
    </div>
  );
}
