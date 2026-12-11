import type { BookingWithEvent, EventItem } from '../types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function isEventPast(eventDateTime: string, now: Date = new Date()): boolean {
  const timestamp = Date.parse(eventDateTime);
  if (Number.isNaN(timestamp)) {
    return true;
  }
  return timestamp <= now.getTime();
}

export function getEventBookability(
  event: Pick<EventItem, 'seatsAvailable' | 'dateTime'>,
  now: Date = new Date(),
): { bookable: boolean; reason?: 'EVENT_STARTED' | 'SOLD_OUT'; label: string } {
  if (isEventPast(event.dateTime, now)) {
    return { bookable: false, reason: 'EVENT_STARTED', label: 'Event Started' };
  }
  if (event.seatsAvailable <= 0) {
    return { bookable: false, reason: 'SOLD_OUT', label: 'Sold Out' };
  }
  return { bookable: true, label: 'Book Tickets' };
}

export function getBookingCancellability(
  booking: Pick<BookingWithEvent, 'status' | 'event'>,
  now: Date = new Date(),
): { cancellable: boolean; label: string } {
  if (booking.status === 'cancelled') {
    return { cancellable: false, label: 'Already Cancelled' };
  }
  if (isEventPast(booking.event.dateTime, now)) {
    return { cancellable: false, label: 'Event Started' };
  }
  return { cancellable: true, label: 'Cancel Booking' };
}

/**
 * Converts an ISO UTC datetime string to a local `YYYY-MM-DDTHH:mm` value
 * compatible with `<input type="datetime-local" />`.
 */
export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
