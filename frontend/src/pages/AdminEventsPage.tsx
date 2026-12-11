import { Edit3, Plus, PlusCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { CategoryBadge } from '../components/CategoryBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventFormModal } from '../components/EventFormModal';
import { useToast } from '../context/ToastContext';
import type { CreateEventPayload, EventItem } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/eventHelpers';

export function AdminEventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Search with empty params returns all events (including past ones) for full admin visibility
      const list = await eventsApi.search({});
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleSaveEvent = async (payload: CreateEventPayload, eventId?: string) => {
    if (eventId) {
      const updated = await eventsApi.update(eventId, payload);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      showToast(`Updated event "${updated.name}".`);
    } else {
      const created = await eventsApi.create(payload);
      setEvents((prev) =>
        [...prev, created].sort((a, b) => a.dateTime.localeCompare(b.dateTime)),
      );
      showToast(`Created event "${created.name}".`);
    }
  };

  const handleAddSeats = async (eventId: string, seats: number) => {
    const updated = await eventsApi.addSeats(eventId, seats);
    setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
    showToast(`Added ${seats} seats to "${updated.name}".`);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingEvent) return;
    setDeleteBusy(true);
    try {
      await eventsApi.remove(deletingEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deletingEvent.id));
      showToast(`Deleted "${deletingEvent.name}".`, 'info');
      setDeletingEvent(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete event.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Administrator Console
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Manage Events & Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and replenish ticket capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Event
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading events...</div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-slate-500">No events exist yet. Create your first event.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Date & Venue</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="font-mono text-xs text-slate-500">{ev.eventCode}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <CategoryBadge category={ev.category} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <p>{formatEventDateTime(ev.dateTime)}</p>
                      <p className="text-xs text-slate-500">{ev.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(ev.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-semibold ${
                          ev.seatsAvailable === 0 ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {ev.seatsAvailable}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(ev)}
                          aria-label={`Add seats to ${ev.name}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          + Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(ev);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${ev.name}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEvent(ev)}
                          aria-label={`Delete ${ev.name}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EventFormModal
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleSaveEvent}
      />

      <AddSeatsModal
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onConfirm={handleAddSeats}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEvent)}
        title="Delete Event"
        message={`Delete "${deletingEvent?.name ?? ''}" permanently? Associated bookings will also be removed.`}
        confirmLabel="Delete Event"
        isLoading={deleteBusy}
        onCancel={() => setDeletingEvent(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
