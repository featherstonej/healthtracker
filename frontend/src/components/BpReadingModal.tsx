import { useEffect, useState, type FormEvent } from 'react';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import { toDateTimeLocalInput, toIsoLocalDateTime } from '../lib/format';
import type { BloodPressureReading } from '../types/api';
import { ErrorBanner } from './ErrorBanner';
import { Modal } from './Modal';

interface BpReadingModalProps {
  open: boolean;
  reading: BloodPressureReading | null;
  onClose: () => void;
  onSaved: (saved: BloodPressureReading) => void;
}

export function BpReadingModal({ open, reading, onClose, onSaved }: BpReadingModalProps) {
  const [readingAt, setReadingAt] = useState('');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [heartRate, setHeartRate] = useState('');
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
      setSystolic(String(reading.systolic));
      setDiastolic(String(reading.diastolic));
      setHeartRate(String(reading.heartRate));
      setNotes(reading.notes ?? '');
    } else {
      setReadingAt(toDateTimeLocalInput());
      setSystolic('');
      setDiastolic('');
      setHeartRate('');
      setNotes('');
    }
  }, [open, reading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const sysNum = Number(systolic);
    const diaNum = Number(diastolic);
    const hrNum = Number(heartRate);

    const localErrors: Record<string, string> = {};
    if (!readingAt) localErrors.readingAt = 'Date and time is required';
    if (!Number.isFinite(sysNum) || sysNum < 40 || sysNum > 300) {
      localErrors.systolic = 'Enter a valid systolic pressure (40–300 mmHg)';
    }
    if (!Number.isFinite(diaNum) || diaNum < 20 || diaNum > 200) {
      localErrors.diastolic = 'Enter a valid diastolic pressure (20–200 mmHg)';
    }
    if (!Number.isFinite(hrNum) || hrNum < 25 || hrNum > 250) {
      localErrors.heartRate = 'Enter a valid heart rate (25–250 bpm)';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        readingAt: toIsoLocalDateTime(readingAt),
        systolic: Math.round(sysNum),
        diastolic: Math.round(diaNum),
        heartRate: Math.round(hrNum),
        notes: notes.trim() ? notes.trim() : null,
      };

      const saved = reading
        ? await api.updateBpReading(reading.id, payload)
        : await api.createBpReading(payload);

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save blood pressure reading.'));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reading ? 'Edit Blood Pressure Reading' : 'Log Blood Pressure Reading'}
      description="Record your systolic, diastolic, and resting heart rate."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <ErrorBanner message={error} />

        <div>
          <label htmlFor="bp-reading-at" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Date &amp; Time <span className="text-rose-500">*</span>
          </label>
          <input
            id="bp-reading-at"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="bp-systolic" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Systolic (mmHg) <span className="text-rose-500">*</span>
            </label>
            <input
              id="bp-systolic"
              type="number"
              inputMode="numeric"
              min={40}
              max={300}
              required
              placeholder="118"
              value={systolic}
              onChange={(e) => setSystolic(e.target.value)}
              aria-invalid={Boolean(fieldErrors.systolic)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {fieldErrors.systolic && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.systolic}</p>
            )}
          </div>

          <div>
            <label htmlFor="bp-diastolic" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Diastolic (mmHg) <span className="text-rose-500">*</span>
            </label>
            <input
              id="bp-diastolic"
              type="number"
              inputMode="numeric"
              min={20}
              max={200}
              required
              placeholder="76"
              value={diastolic}
              onChange={(e) => setDiastolic(e.target.value)}
              aria-invalid={Boolean(fieldErrors.diastolic)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {fieldErrors.diastolic && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.diastolic}</p>
            )}
          </div>

          <div>
            <label htmlFor="bp-heart-rate" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Heart Rate (bpm) <span className="text-rose-500">*</span>
            </label>
            <input
              id="bp-heart-rate"
              type="number"
              inputMode="numeric"
              min={25}
              max={250}
              required
              placeholder="68"
              value={heartRate}
              onChange={(e) => setHeartRate(e.target.value)}
              aria-invalid={Boolean(fieldErrors.heartRate)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {fieldErrors.heartRate && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.heartRate}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="bp-notes" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="bp-notes"
            rows={3}
            maxLength={500}
            placeholder="e.g., After morning walk, left arm, resting 5 min…"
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
