import { PlusCircle, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import type { EventItem } from '../types';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onConfirm: (eventId: string, seats: number) => Promise<void>;
}

export function AddSeatsModal({ event, onClose, onConfirm }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeatsInput('50');
    setError(null);
  }, [event]);

  if (!event) {
    return null;
  }

  const parsedSeats = Number(seatsInput);
  const isValid = seatsInput.trim() !== '' && Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      setError('Enter a whole number of at least 1 seat.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(event.id, parsedSeats);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add seats.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
              Add Seats
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs font-medium text-slate-500">
          Current seats available: <strong className="text-slate-900">{event.seatsAvailable}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="flex gap-2">
            {[10, 25, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setSeatsInput(String(preset));
                  setError(null);
                }}
                className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold transition ${
                  seatsInput === String(preset)
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                +{preset}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="add-seats-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Seats to Add
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                setError(null);
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !isValid}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
