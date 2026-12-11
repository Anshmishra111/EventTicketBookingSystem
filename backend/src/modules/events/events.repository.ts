import type { DbClient } from '../../db/database';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPriceCents: number;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export type PublicEvent = Omit<EventRecord, 'ticketPriceCents'>;

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price_cents: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDateIso?: string;
  endDateIso?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
}

function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function centsToDollars(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

function mapRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPriceCents: row.ticket_price_cents,
    ticketPrice: centsToDollars(row.ticket_price_cents),
    seatsAvailable: row.seats_available,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicEvent(event: EventRecord): PublicEvent {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export class EventsRepository {
  constructor(private readonly db: DbClient) {}

  create(event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPriceCents: number;
    seatsAvailable: number;
    nowIso: string;
  }): EventRecord {
    this.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, date_time,
          ticket_price_cents, seats_available, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        event.id,
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.dateTime,
        event.ticketPriceCents,
        event.seatsAvailable,
        event.nowIso,
        event.nowIso,
      );

    return this.findById(event.id)!;
  }

  findById(id: string): EventRecord | undefined {
    const row = this.db
      .prepare(
        `SELECT id, event_code, name, venue, category, date_time,
                ticket_price_cents, seats_available, created_at, updated_at
         FROM events
         WHERE id = ?`,
      )
      .get(id) as EventRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  findByEventCode(eventCode: string, excludeId?: string): EventRecord | undefined {
    const row = (
      excludeId
        ? this.db
            .prepare(
              `SELECT id, event_code, name, venue, category, date_time,
                      ticket_price_cents, seats_available, created_at, updated_at
               FROM events
               WHERE event_code = ? COLLATE NOCASE AND id != ?`,
            )
            .get(eventCode, excludeId)
        : this.db
            .prepare(
              `SELECT id, event_code, name, venue, category, date_time,
                      ticket_price_cents, seats_available, created_at, updated_at
               FROM events
               WHERE event_code = ? COLLATE NOCASE`,
            )
            .get(eventCode)
    ) as EventRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  findUpcoming(nowIso: string): EventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, event_code, name, venue, category, date_time,
                ticket_price_cents, seats_available, created_at, updated_at
         FROM events
         WHERE date_time > ?
         ORDER BY date_time ASC`,
      )
      .all(nowIso) as unknown as EventRow[];

    return rows.map(mapRow);
  }

  search(filters: EventSearchFilters): EventRecord[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (filters.name) {
      clauses.push("LOWER(name) LIKE LOWER(?) ESCAPE '\\'");
      params.push(`%${escapeLikePattern(filters.name)}%`);
    }

    if (filters.venue) {
      clauses.push("LOWER(venue) LIKE LOWER(?) ESCAPE '\\'");
      params.push(`%${escapeLikePattern(filters.venue)}%`);
    }

    if (filters.category) {
      clauses.push('LOWER(category) = LOWER(?)');
      params.push(filters.category);
    }

    if (filters.startDateIso) {
      clauses.push('date_time >= ?');
      params.push(filters.startDateIso);
    }

    if (filters.endDateIso) {
      clauses.push('date_time <= ?');
      params.push(filters.endDateIso);
    }

    if (filters.minPriceCents !== undefined) {
      clauses.push('ticket_price_cents >= ?');
      params.push(filters.minPriceCents);
    }

    if (filters.maxPriceCents !== undefined) {
      clauses.push('ticket_price_cents <= ?');
      params.push(filters.maxPriceCents);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(
        `SELECT id, event_code, name, venue, category, date_time,
                ticket_price_cents, seats_available, created_at, updated_at
         FROM events
         ${whereSql}
         ORDER BY date_time ASC`,
      )
      .all(...params) as unknown as EventRow[];

    return rows.map(mapRow);
  }

  update(
    id: string,
    patch: {
      eventCode?: string;
      name?: string;
      venue?: string;
      category?: string;
      dateTime?: string;
      ticketPriceCents?: number;
      seatsAvailable?: number;
      nowIso: string;
    },
  ): EventRecord | undefined {
    const fields: string[] = [];
    const params: (string | number)[] = [];

    if (patch.eventCode !== undefined) {
      fields.push('event_code = ?');
      params.push(patch.eventCode);
    }
    if (patch.name !== undefined) {
      fields.push('name = ?');
      params.push(patch.name);
    }
    if (patch.venue !== undefined) {
      fields.push('venue = ?');
      params.push(patch.venue);
    }
    if (patch.category !== undefined) {
      fields.push('category = ?');
      params.push(patch.category);
    }
    if (patch.dateTime !== undefined) {
      fields.push('date_time = ?');
      params.push(patch.dateTime);
    }
    if (patch.ticketPriceCents !== undefined) {
      fields.push('ticket_price_cents = ?');
      params.push(patch.ticketPriceCents);
    }
    if (patch.seatsAvailable !== undefined) {
      fields.push('seats_available = ?');
      params.push(patch.seatsAvailable);
    }

    fields.push('updated_at = ?');
    params.push(patch.nowIso);
    params.push(id);

    const result = this.db
      .prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ?`)
      .run(...params);

    if (result.changes === 0) {
      return undefined;
    }

    return this.findById(id);
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  incrementSeats(id: string, seatsToAdd: number, nowIso: string): EventRecord | undefined {
    const result = this.db
      .prepare(
        `UPDATE events
         SET seats_available = seats_available + ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(seatsToAdd, nowIso, id);

    if (Number(result.changes) === 0) {
      return undefined;
    }

    return this.findById(id);
  }

  decrementSeatsIfAvailable(id: string, tickets: number, nowIso: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE events
         SET seats_available = seats_available - ?, updated_at = ?
         WHERE id = ? AND seats_available >= ?`,
      )
      .run(tickets, nowIso, id, tickets);

    return Number(result.changes) === 1;
  }
}
