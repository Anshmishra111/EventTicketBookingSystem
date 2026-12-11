import type { DbClient } from '../../db/database';
import { centsToDollars } from '../events/events.repository';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
  };
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price_cents: number;
  total_price_cents: number;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
}

function mapBookingRow(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPriceCents: row.unit_price_cents,
    totalPriceCents: row.total_price_cents,
    unitPrice: centsToDollars(row.unit_price_cents),
    totalPrice: centsToDollars(row.total_price_cents),
    status: row.status,
    bookedAt: row.booked_at,
    cancelledAt: row.cancelled_at,
  };
}

export function toPublicBooking(booking: BookingRecord) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPrice: booking.unitPrice,
    totalPrice: booking.totalPrice,
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
  };
}

export function toPublicBookingWithEvent(booking: BookingWithEvent) {
  return {
    ...toPublicBooking(booking),
    event: booking.event,
  };
}

export class BookingsRepository {
  constructor(private readonly db: DbClient) {}

  create(input: {
    id: string;
    userId: string;
    eventId: string;
    tickets: number;
    unitPriceCents: number;
    totalPriceCents: number;
    bookedAt: string;
  }): BookingRecord {
    this.db
      .prepare(
        `INSERT INTO bookings (
          id, user_id, event_id, tickets, unit_price_cents,
          total_price_cents, status, booked_at, cancelled_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, NULL)`,
      )
      .run(
        input.id,
        input.userId,
        input.eventId,
        input.tickets,
        input.unitPriceCents,
        input.totalPriceCents,
        input.bookedAt,
      );

    return this.findById(input.id)!;
  }

  findById(id: string): BookingRecord | undefined {
    const row = this.db
      .prepare(
        `SELECT id, user_id, event_id, tickets, unit_price_cents,
                total_price_cents, status, booked_at, cancelled_at
         FROM bookings
         WHERE id = ?`,
      )
      .get(id) as BookingRow | undefined;

    return row ? mapBookingRow(row) : undefined;
  }

  findByUserId(userId: string): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT b.id, b.user_id, b.event_id, b.tickets, b.unit_price_cents,
                b.total_price_cents, b.status, b.booked_at, b.cancelled_at,
                e.event_code, e.name AS event_name, e.venue AS event_venue,
                e.category AS event_category, e.date_time AS event_date_time
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.rowid DESC`,
      )
      .all(userId) as unknown as BookingWithEventRow[];

    return rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
      },
    }));
  }

  markCancelled(id: string, cancelledAt: string): BookingRecord | undefined {
    const result = this.db
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled', cancelled_at = ?
         WHERE id = ? AND status = 'confirmed'`,
      )
      .run(cancelledAt, id);

    if (Number(result.changes) === 0) {
      return undefined;
    }

    return this.findById(id);
  }
}
