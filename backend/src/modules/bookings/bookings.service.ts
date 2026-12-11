import crypto from 'node:crypto';
import { runInTransaction, type DbClient } from '../../db/database';
import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { EventsRepository, toPublicEvent, type PublicEvent } from '../events/events.repository';
import {
  BookingsRepository,
  toPublicBooking,
  toPublicBookingWithEvent,
} from './bookings.repository';
import type { BookTicketsInput } from './bookings.schema';

export interface BookingActionResult {
  booking: ReturnType<typeof toPublicBooking>;
  event: PublicEvent;
}

export class BookingsService {
  private readonly now: () => Date;

  constructor(
    private readonly db: DbClient,
    private readonly bookingsRepo: BookingsRepository,
    private readonly eventsRepo: EventsRepository,
    now?: () => Date,
  ) {
    this.now = now ?? (() => new Date());
  }

  bookTickets(userId: string, eventId: string, input: BookTicketsInput): BookingActionResult {
    return runInTransaction(this.db, () => {
      const event = this.eventsRepo.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      const nowDate = this.now();
      const nowIso = nowDate.toISOString();

      if (Date.parse(event.dateTime) <= nowDate.getTime()) {
        throw new ConflictError('Cannot book tickets for a past event', 'PAST_EVENT');
      }

      if (event.seatsAvailable < input.tickets) {
        throw new ConflictError(
          `Not enough seats available: requested ${input.tickets}, available ${event.seatsAvailable}`,
          'INSUFFICIENT_SEATS',
        );
      }

      const decremented = this.eventsRepo.decrementSeatsIfAvailable(eventId, input.tickets, nowIso);
      if (!decremented) {
        throw new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS');
      }

      const unitPriceCents = event.ticketPriceCents;
      const totalPriceCents = unitPriceCents * input.tickets;

      const booking = this.bookingsRepo.create({
        id: crypto.randomUUID(),
        userId,
        eventId,
        tickets: input.tickets,
        unitPriceCents,
        totalPriceCents,
        bookedAt: nowIso,
      });

      const updatedEvent = this.eventsRepo.findById(eventId)!;

      return {
        booking: toPublicBooking(booking),
        event: toPublicEvent(updatedEvent),
      };
    });
  }

  getMyBookings(userId: string) {
    return this.bookingsRepo.findByUserId(userId).map(toPublicBookingWithEvent);
  }

  cancelBooking(userId: string, bookingId: string): BookingActionResult {
    return runInTransaction(this.db, () => {
      const booking = this.bookingsRepo.findById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings', 'FORBIDDEN');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking is already cancelled', 'ALREADY_CANCELLED');
      }

      const event = this.eventsRepo.findById(booking.eventId);
      if (!event) {
        throw new NotFoundError('Associated event not found', 'EVENT_NOT_FOUND');
      }

      const nowDate = this.now();
      const nowIso = nowDate.toISOString();

      if (Date.parse(event.dateTime) <= nowDate.getTime()) {
        throw new ConflictError(
          'Cannot cancel a booking after the event has started',
          'EVENT_ALREADY_STARTED',
        );
      }

      const cancelledBooking = this.bookingsRepo.markCancelled(booking.id, nowIso);
      if (!cancelledBooking) {
        throw new ConflictError('Booking is already cancelled', 'ALREADY_CANCELLED');
      }

      const updatedEvent = this.eventsRepo.incrementSeats(event.id, booking.tickets, nowIso)!;

      return {
        booking: toPublicBooking(cancelledBooking),
        event: toPublicEvent(updatedEvent),
      };
    });
  }
}
