import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  getBookingCancellability,
  getEventBookability,
} from '../utils/eventHelpers';

describe('eventHelpers', () => {
  const now = new Date('2026-12-15T12:00:00.000Z');

  it('formats USD currency cleanly', () => {
    expect(formatCurrency(79.99)).toBe('$79.99');
    expect(formatCurrency(1200)).toBe('$1,200.00');
  });

  describe('getEventBookability', () => {
    it('allows booking future events with available seats', () => {
      const result = getEventBookability(
        { seatsAvailable: 12, dateTime: '2027-01-10T18:00:00.000Z' },
        now,
      );
      expect(result).toEqual({ bookable: true, label: 'Book Tickets' });
    });

    it('disables booking when sold out', () => {
      const result = getEventBookability(
        { seatsAvailable: 0, dateTime: '2027-01-10T18:00:00.000Z' },
        now,
      );
      expect(result).toEqual({ bookable: false, reason: 'SOLD_OUT', label: 'Sold Out' });
    });

    it('disables booking when event has already started', () => {
      const result = getEventBookability(
        { seatsAvailable: 50, dateTime: '2026-12-15T12:00:00.000Z' },
        now,
      );
      expect(result).toEqual({
        bookable: false,
        reason: 'EVENT_STARTED',
        label: 'Event Started',
      });
    });
  });

  describe('getBookingCancellability', () => {
    it('allows cancelling confirmed future bookings', () => {
      const result = getBookingCancellability(
        {
          status: 'confirmed',
          event: {
            id: 'e1',
            eventCode: 'EVT-1',
            name: 'Concert',
            venue: 'Arena',
            category: 'concert',
            dateTime: '2027-02-01T18:00:00.000Z',
          },
        },
        now,
      );
      expect(result).toEqual({ cancellable: true, label: 'Cancel Booking' });
    });

    it('disables cancelling already cancelled or started bookings', () => {
      expect(
        getBookingCancellability(
          {
            status: 'cancelled',
            event: {
              id: 'e1',
              eventCode: 'EVT-1',
              name: 'Concert',
              venue: 'Arena',
              category: 'concert',
              dateTime: '2027-02-01T18:00:00.000Z',
            },
          },
          now,
        ),
      ).toEqual({ cancellable: false, label: 'Already Cancelled' });

      expect(
        getBookingCancellability(
          {
            status: 'confirmed',
            event: {
              id: 'e1',
              eventCode: 'EVT-1',
              name: 'Concert',
              venue: 'Arena',
              category: 'concert',
              dateTime: '2026-12-01T18:00:00.000Z',
            },
          },
          now,
        ),
      ).toEqual({ cancellable: false, label: 'Event Started' });
    });
  });
});
