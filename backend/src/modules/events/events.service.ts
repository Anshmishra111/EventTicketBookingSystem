import crypto from 'node:crypto';
import { ConflictError, NotFoundError } from '../../utils/errors';
import {
  dollarsToCents,
  EventsRepository,
  toPublicEvent,
  type PublicEvent,
} from './events.repository';
import {
  normalizeDateTimeInput,
  type AddSeatsInput,
  type CreateEventInput,
  type SearchEventsQuery,
  type UpdateEventInput,
} from './events.schema';

export class EventsService {
  private readonly now: () => Date;

  constructor(
    private readonly repo: EventsRepository,
    now?: () => Date,
  ) {
    this.now = now ?? (() => new Date());
  }

  createEvent(input: CreateEventInput): PublicEvent {
    const existing = this.repo.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(
        `Event code '${input.eventCode}' already exists`,
        'DUPLICATE_EVENT_CODE',
      );
    }

    const normalizedDate = normalizeDateTimeInput(input.dateTime)!;
    const nowIso = this.now().toISOString();

    const created = this.repo.create({
      id: crypto.randomUUID(),
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: normalizedDate,
      ticketPriceCents: dollarsToCents(input.ticketPrice),
      seatsAvailable: input.seatsAvailable,
      nowIso,
    });

    return toPublicEvent(created);
  }

  listUpcomingEvents(): PublicEvent[] {
    const nowIso = this.now().toISOString();
    return this.repo.findUpcoming(nowIso).map(toPublicEvent);
  }

  getEventById(id: string): PublicEvent {
    const event = this.repo.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return toPublicEvent(event);
  }

  searchEvents(query: SearchEventsQuery): PublicEvent[] {
    const events = this.repo.search({
      name: query.name,
      venue: query.venue,
      category: query.category,
      startDateIso: query.startDate
        ? normalizeDateTimeInput(query.startDate, false) ?? undefined
        : undefined,
      endDateIso: query.endDate
        ? normalizeDateTimeInput(query.endDate, true) ?? undefined
        : undefined,
      minPriceCents: query.minPrice !== undefined ? dollarsToCents(query.minPrice) : undefined,
      maxPriceCents: query.maxPrice !== undefined ? dollarsToCents(query.maxPrice) : undefined,
    });

    return events.map(toPublicEvent);
  }

  updateEvent(id: string, input: UpdateEventInput): PublicEvent {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    if (input.eventCode !== undefined) {
      const duplicate = this.repo.findByEventCode(input.eventCode, id);
      if (duplicate) {
        throw new ConflictError(
          `Event code '${input.eventCode}' already exists`,
          'DUPLICATE_EVENT_CODE',
        );
      }
    }

    const updated = this.repo.update(id, {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime:
        input.dateTime !== undefined
          ? normalizeDateTimeInput(input.dateTime) ?? undefined
          : undefined,
      ticketPriceCents:
        input.ticketPrice !== undefined ? dollarsToCents(input.ticketPrice) : undefined,
      seatsAvailable: input.seatsAvailable,
      nowIso: this.now().toISOString(),
    });

    if (!updated) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    return toPublicEvent(updated);
  }

  deleteEvent(id: string): { message: string; id: string } {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    return {
      message: 'Event deleted successfully',
      id,
    };
  }

  addSeats(id: string, input: AddSeatsInput): PublicEvent {
    const updated = this.repo.incrementSeats(id, input.seats, this.now().toISOString());
    if (!updated) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    return toPublicEvent(updated);
  }
}
