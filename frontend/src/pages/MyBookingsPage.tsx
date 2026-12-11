import { Calendar, CheckCircle2, MapPin, Ticket, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../api/bookings.api';
import { ApiError } from '../api/client';
import { CategoryBadge } from '../components/CategoryBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import type { BookingWithEvent } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getBookingCancellability,
} from '../utils/eventHelpers';

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<BookingWithEvent | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await bookingsApi.getMyBookings();
      setBookings(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return;
    setCancelBusy(true);
    try {
      const result = await bookingsApi.cancel(cancellingBooking.id);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === cancellingBooking.id
            ? {
                ...b,
                status: result.booking.status,
                cancelledAt: result.booking.cancelledAt,
              }
            : b,
        ),
      );
      showToast(`Booking for "${cancellingBooking.event.name}" cancelled and seats returned.`, 'info');
      setCancellingBooking(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to cancel booking.', 'error');
    } finally {
      setCancelBusy(false);
    }
  };

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const totalTickets = bookings
    .filter((b) => b.status === 'confirmed')
    .reduce((sum, b) => sum + b.tickets, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your ticket confirmations and cancel upcoming reservations before event start.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Ticket className="h-4 w-4" />
          Browse Events
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Bookings
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{bookings.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Confirmed
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{confirmedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Tickets Held
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-700">{totalTickets}</p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No bookings yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Explore upcoming events and reserve your first tickets.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Find Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const { cancellable, label } = getBookingCancellability(booking);
            const isConfirmed = booking.status === 'confirmed';

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isConfirmed
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200'
                      }`}
                    >
                      {isConfirmed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {isConfirmed ? 'Confirmed' : 'Cancelled'}
                    </span>
                    <CategoryBadge category={booking.event.category} />
                    <span className="font-mono text-xs text-slate-500">
                      {booking.event.eventCode}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatEventDateTime(booking.event.dateTime)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Booked on {formatEventDateTime(booking.bookedAt)}
                    {booking.cancelledAt
                      ? ` • Cancelled on ${formatEventDateTime(booking.cancelledAt)}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-row items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium text-slate-500">
                      {booking.tickets} × {formatCurrency(booking.unitPrice)}
                    </p>
                    <p className="text-xl font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {cancellable ? (
                    <button
                      type="button"
                      onClick={() => setCancellingBooking(booking)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      Cancel
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">{label}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancellingBooking)}
        title="Cancel Booking"
        message={`Cancel your ${cancellingBooking?.tickets ?? 0} ticket(s) for "${cancellingBooking?.event.name ?? ''}"? Seats will be returned to availability.`}
        confirmLabel="Cancel Booking"
        isLoading={cancelBusy}
        onCancel={() => setCancellingBooking(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
