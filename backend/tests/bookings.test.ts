import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createTestHarness, TEST_ADMIN_SECRET, TEST_JWT_SECRET, type TestHarness } from './helpers';

describe('Bookings API & Business Rules', () => {
  let harness: TestHarness;
  let adminToken: string;
  let user1: { token: string; user: { id: string } };
  let user2: { token: string; user: { id: string } };

  beforeEach(async () => {
    harness = createTestHarness(new Date('2026-12-15T12:00:00.000Z'));
    adminToken = (await harness.registerAdmin()).token;
    user1 = await harness.registerUser({ email: 'buyer1@example.com' });
    user2 = await harness.registerUser({ email: 'buyer2@example.com' });
  });

  afterEach(() => {
    harness.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, computes exact totalPrice, stores confirmed booking, and decrements seatsAvailable', async () => {
      const event = await harness.createEvent(adminToken, {
        ticketPrice: 49.99,
        seatsAvailable: 10,
      });

      const res = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(String),
        userId: user1.user.id,
        eventId: event.id,
        tickets: 3,
        unitPrice: 49.99,
        totalPrice: 149.97,
        status: 'confirmed',
        bookedAt: '2026-12-15T12:00:00.000Z',
        cancelledAt: null,
      });
      expect(res.body.event.seatsAvailable).toBe(7);

      // Updating ticketPrice later does not retroactively change historical booking totalPrice
      await request(harness.ctx.app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99.0 });

      const myBookings = await request(harness.ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1.token}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(149.97);
    });

    it('rejects invalid ticket counts (0, negative, float, non-numeric) without modifying seats', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 10 });

      for (const payload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
        const res = await request(harness.ctx.app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user1.token}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const eventRes = await request(harness.ctx.app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(eventRes.body.event.seatsAvailable).toBe(10);
    });

    it('rejects booking when requested tickets exceed seatsAvailable without modifying seats', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 4 });

      const res = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');

      const eventRes = await request(harness.ctx.app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(eventRes.body.event.seatsAvailable).toBe(4);
    });

    it('rejects booking a past event', async () => {
      const pastEvent = await harness.createEvent(adminToken, {
        eventCode: 'PAST-BOOK-01',
        dateTime: '2026-12-01T18:00:00.000Z',
        seatsAvailable: 20,
      });

      const res = await request(harness.ctx.app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('PAST_EVENT');

      const eventRes = await request(harness.ctx.app)
        .get(`/api/events/${pastEvent.id}`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(eventRes.body.event.seatsAvailable).toBe(20);
    });

    it('prevents overselling under concurrent booking requests', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 4 });

      const [resA, resB] = await Promise.all([
        request(harness.ctx.app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user1.token}`)
          .send({ tickets: 3 }),
        request(harness.ctx.app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user2.token}`)
          .send({ tickets: 3 }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([201, 409]);

      const eventRes = await request(harness.ctx.app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(eventRes.body.event.seatsAvailable).toBe(1);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings with event details', async () => {
      const ev1 = await harness.createEvent(adminToken, { eventCode: 'ME-1', name: 'Event One' });
      const ev2 = await harness.createEvent(adminToken, { eventCode: 'ME-2', name: 'Event Two' });

      await request(harness.ctx.app)
        .post(`/api/events/${ev1.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      harness.advanceSeconds(10);

      await request(harness.ctx.app)
        .post(`/api/events/${ev2.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });

      await request(harness.ctx.app)
        .post(`/api/events/${ev1.id}/book`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ tickets: 4 });

      const res = await request(harness.ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1.token}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(2);
      expect(res.body.bookings[0].event.eventCode).toBe('ME-2');
      expect(res.body.bookings[1].event.eventCode).toBe('ME-1');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels a booking before the event starts and returns tickets to seatsAvailable', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 20 });

      const bookRes = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 6 });

      const bookingId = bookRes.body.booking.id;
      expect(bookRes.body.event.seatsAvailable).toBe(14);

      harness.advanceSeconds(30);

      const cancelRes = await request(harness.ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'cancelled',
        cancelledAt: '2026-12-15T12:00:30.000Z',
      });
      expect(cancelRes.body.event.seatsAvailable).toBe(20);
    });

    it('rejects cancelling another user booking (even by admin) with 403', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 20 });
      const bookRes = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 3 });

      const bookingId = bookRes.body.booking.id;

      const user2Attempt = await request(harness.ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user2.token}`);
      expect(user2Attempt.status).toBe(403);

      const adminAttempt = await request(harness.ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminAttempt.status).toBe(403);
    });

    it('rejects cancelling an already cancelled booking without double-refunding seats', async () => {
      const event = await harness.createEvent(adminToken, { seatsAvailable: 10 });
      const bookRes = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking.id;

      const firstCancel = await request(harness.ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(firstCancel.status).toBe(200);
      expect(firstCancel.body.event.seatsAvailable).toBe(10);

      const secondCancel = await request(harness.ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('ALREADY_CANCELLED');

      const eventRes = await request(harness.ctx.app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user1.token}`);
      expect(eventRes.body.event.seatsAvailable).toBe(10);
    });

    it('rejects cancellation after the event has started', async () => {
      const event = await harness.createEvent(adminToken, {
        dateTime: '2026-12-15T13:00:00.000Z',
        seatsAvailable: 15,
      });

      const bookRes = await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      // Advance clock past event start time
      harness.setNow(new Date('2026-12-15T13:00:00.000Z'));

      const cancelRes = await request(harness.ctx.app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1.token}`);

      expect(cancelRes.status).toBe(409);
      expect(cancelRes.body.error.code).toBe('EVENT_ALREADY_STARTED');
    });
  });

  describe('SQLite File Persistence', () => {
    it('persists users, events, seat counts, and bookings across app restarts', async () => {
      const event = await harness.createEvent(adminToken, {
        eventCode: 'PERSIST-01',
        seatsAvailable: 12,
      });
      await request(harness.ctx.app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 5 });

      // Close first app instance and start a fresh one on the exact same SQLite file
      harness.ctx.close();

      const restarted = createApp({
        nodeEnv: 'test',
        databasePath: harness.dbPath,
        jwtSecret: TEST_JWT_SECRET,
        adminRegistrationSecret: TEST_ADMIN_SECRET,
        bcryptRounds: 4,
        now: () => new Date('2026-12-15T12:05:00.000Z'),
      });

      try {
        const loginRes = await request(restarted.app)
          .post('/api/auth/login')
          .send({ email: 'buyer1@example.com', password: 'Password123!' });
        expect(loginRes.status).toBe(200);

        const freshToken = loginRes.body.token;
        const eventRes = await request(restarted.app)
          .get(`/api/events/${event.id}`)
          .set('Authorization', `Bearer ${freshToken}`);
        expect(eventRes.status).toBe(200);
        expect(eventRes.body.event.seatsAvailable).toBe(7);

        const bookingsRes = await request(restarted.app)
          .get('/api/bookings/me')
          .set('Authorization', `Bearer ${freshToken}`);
        expect(bookingsRes.status).toBe(200);
        expect(bookingsRes.body.bookings).toHaveLength(1);
        expect(bookingsRes.body.bookings[0].tickets).toBe(5);
      } finally {
        restarted.close();
      }
    });
  });
});
