import { CalendarDays, Plus, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { bookingsApi } from '../api/bookings.api';
import { ApiError } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { CreateEventPayload, EventItem, EventSearchParams } from '../types';

export function EventsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);

  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsFiltered(false);
    try {
      const list = await eventsApi.listUpcoming();
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load upcoming events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (filters: EventSearchParams) => {
    const hasAny = Object.values(filters).some((v) => v !== undefined && v.trim() !== '');
    if (!hasAny) {
      await loadUpcoming();
      return;
    }

    setLoading(true);
    setError(null);
    setIsFiltered(true);
    try {
      const list = await eventsApi.search(filters);
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleBookConfirm = async (eventId: string, tickets: number) => {
    const result = await bookingsApi.book(eventId, tickets);
    setEvents((prev) => prev.map((ev) => (ev.id === eventId ? result.event : ev)));
    showToast(
      `Booked ${tickets} ticket${tickets === 1 ? '' : 's'} for ${result.event.name}!`,
    );
  };

  const handleEventFormSubmit = async (payload: CreateEventPayload, eventId?: string) => {
    if (eventId) {
      const updated = await eventsApi.update(eventId, payload);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      showToast(`Updated "${updated.name}".`);
    } else {
      const created = await eventsApi.create(payload);
      setEvents((prev) =>
        [...prev, created].sort((a, b) => a.dateTime.localeCompare(b.dateTime)),
      );
      showToast(`Created "${created.name}".`);
    }
  };

  const handleAddSeatsConfirm = async (eventId: string, seats: number) => {
    const updated = await eventsApi.addSeats(eventId, seats);
    setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
    showToast(`Added ${seats} seats to "${updated.name}".`);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingEvent) return;
    setDeletingBusy(true);
    try {
      await eventsApi.remove(deletingEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deletingEvent.id));
      showToast(`Deleted "${deletingEvent.name}".`, 'info');
      setDeletingEvent(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete event.', 'error');
    } finally {
      setDeletingBusy(false);
    }
  };

  const totalSeats = events.reduce((acc, ev) => acc + ev.seatsAvailable, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Live Ticket Marketplace
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {isFiltered ? 'Search Results' : 'Upcoming Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {events.length} event{events.length === 1 ? '' : 's'} shown •{' '}
            {totalSeats.toLocaleString()} seats available
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Event
          </button>
        )}
      </div>

      <EventFilters onSearch={handleSearch} onReset={loadUpcoming} isLoading={loading} />

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-5 w-24 rounded-full bg-slate-200" />
              <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mt-4 space-y-2">
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No events found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {isFiltered
              ? 'Try adjusting or clearing your search filters.'
              : 'No upcoming events are currently scheduled.'}
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={() => void loadUpcoming()}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View All Upcoming Events
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isAdmin={isAdmin}
              onBook={(ev) => setBookingEvent(ev)}
              onEdit={(ev) => {
                setEditingEvent(ev);
                setFormOpen(true);
              }}
              onAddSeats={(ev) => setSeatsEvent(ev)}
              onDelete={(ev) => setDeletingEvent(ev)}
            />
          ))}
        </div>
      )}

      <BookingModal
        event={bookingEvent}
        onClose={() => setBookingEvent(null)}
        onConfirm={handleBookConfirm}
      />

      <EventFormModal
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleEventFormSubmit}
      />

      <AddSeatsModal
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onConfirm={handleAddSeatsConfirm}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEvent)}
        title="Delete Event"
        message={`Are you sure you want to delete "${deletingEvent?.name}"? Any associated bookings will also be removed.`}
        confirmLabel="Delete Event"
        isLoading={deletingBusy}
        onCancel={() => setDeletingEvent(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
