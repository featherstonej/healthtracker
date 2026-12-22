import { useEffect, useState, type FormEvent } from 'react';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import { toDateTimeLocalInput, toIsoLocalDateTime } from '../lib/format';
import type { GlucoseReading } from '../types/api';
import { ErrorBanner } from './ErrorBanner';
import { Modal } from './Modal';

interface GlucoseReadingModalProps {
  open: boolean;
  reading: GlucoseReading | null;
  onClose: () => void;
  onSaved: (saved: GlucoseReading) => void;
}

export function GlucoseReadingModal({
  open,
  reading,
  onClose,
  onSaved,
}: GlucoseReadingModalProps) {
  const [readingAt, setReadingAt] = useState('');
  const [glucoseLevel, setGlucoseLevel] = useState('');
  const [beforeMeal, setBeforeMeal] = useState(false);
  const [tooMuchFood, setTooMuchFood] = useState(false);
  const [notEnoughFood, setNotEnoughFood] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFieldErrors({});
    if (reading) {
      setReadingAt(toDateTimeLocalInput(reading.readingAt));
      setGlucoseLevel(String(reading.glucoseLevel));
      setBeforeMeal(reading.beforeMeal);
      setTooMuchFood(reading.tooMuchFood);
      setNotEnoughFood(reading.notEnoughFood);
      setNotes(reading.notes ?? '');
    } else {
      setReadingAt(toDateTimeLocalInput());
      setGlucoseLevel('');
      setBeforeMeal(false);
      setTooMuchFood(false);
      setNotEnoughFood(false);
      setNotes('');
    }
  }, [open, reading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const glucoseNum = Number(glucoseLevel);
    const localErrors: Record<string, string> = {};
    if (!readingAt) localErrors.readingAt = 'Date and time is required';
    if (!Number.isFinite(glucoseNum) || glucoseNum < 20 || glucoseNum > 800) {
      localErrors.glucoseLevel = 'Enter a valid glucose level (20–800 mg/dL)';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        readingAt: toIsoLocalDateTime(readingAt),
        glucoseLevel: Math.round(glucoseNum),
        beforeMeal,
        tooMuchFood,
        notEnoughFood,
        notes: notes.trim() ? notes.trim() : null,
      };

      const saved = reading
        ? await api.updateGlucoseReading(reading.id, payload)
        : await api.createGlucoseReading(payload);

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save blood sugar reading.'));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reading ? 'Edit Blood Sugar Reading' : 'Log Blood Sugar Reading'}
      description="Track your blood glucose level and meal context."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gl-reading-at" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Date &amp; Time <span className="text-rose-500">*</span>
            </label>
            <input
              id="gl-reading-at"
              type="datetime-local"
              required
              value={readingAt}
              onChange={(e) => setReadingAt(e.target.value)}
              aria-invalid={Boolean(fieldErrors.readingAt)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {fieldErrors.readingAt && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.readingAt}</p>
            )}
          </div>

          <div>
            <label htmlFor="gl-level" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Glucose Level (mg/dL) <span className="text-rose-500">*</span>
            </label>
            <input
              id="gl-level"
              type="number"
              inputMode="numeric"
              min={20}
              max={800}
              required
              placeholder="98"
              value={glucoseLevel}
              onChange={(e) => setGlucoseLevel(e.target.value)}
              aria-invalid={Boolean(fieldErrors.glucoseLevel)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {fieldErrors.glucoseLevel && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.glucoseLevel}</p>
            )}
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <legend className="px-1 text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400">
            Meal Context
          </legend>
          <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-teal-300 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50/60 has-[:checked]:text-teal-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-600 dark:has-[:checked]:border-teal-500 dark:has-[:checked]:bg-teal-950/60 dark:has-[:checked]:text-teal-200">
              <input
                type="checkbox"
                checked={beforeMeal}
                onChange={(e) => setBeforeMeal(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600"
              />
              Before Meal
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-amber-300 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-50/60 has-[:checked]:text-amber-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-amber-500 dark:has-[:checked]:border-amber-500 dark:has-[:checked]:bg-amber-950/60 dark:has-[:checked]:text-amber-200">
              <input
                type="checkbox"
                checked={tooMuchFood}
                onChange={(e) => setTooMuchFood(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-amber-600"
              />
              Too Much Food
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 has-[:checked]:border-sky-500 has-[:checked]:bg-sky-50/60 has-[:checked]:text-sky-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:has-[:checked]:border-sky-500 dark:has-[:checked]:bg-sky-950/60 dark:has-[:checked]:text-sky-200">
              <input
                type="checkbox"
                checked={notEnoughFood}
                onChange={(e) => setNotEnoughFood(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-sky-600"
              />
              Not Enough Food
            </label>
          </div>
        </fieldset>

        <div>
          <label htmlFor="gl-notes" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="gl-notes"
            rows={3}
            maxLength={500}
            placeholder="e.g., Morning fasting check, 2 hours after lunch…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
          />
          {fieldErrors.notes && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.notes}</p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50"
          >
            {submitting ? 'Saving…' : reading ? 'Save Changes' : 'Save Reading'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
