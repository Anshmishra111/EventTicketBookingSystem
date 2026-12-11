import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness } from './helpers';

describe('Events API & RBAC', () => {
  let harness: TestHarness;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    harness = createTestHarness(new Date('2026-12-15T12:00:00.000Z'));
    adminToken = (await harness.registerAdmin()).token;
    userToken = (await harness.registerUser()).token;
  });

  afterEach(() => {
    harness.cleanup();
  });

  describe('Authentication and Admin RBAC enforcement', () => {
    it('rejects unauthenticated requests to all protected event endpoints with 401', async () => {
      const checks = await Promise.all([
        request(harness.ctx.app).get('/api/events'),
        request(harness.ctx.app).get('/api/events/search?name=rock'),
        request(harness.ctx.app).post('/api/events').send({}),
        request(harness.ctx.app).put('/api/events/some-id').send({}),
        request(harness.ctx.app).delete('/api/events/some-id'),
        request(harness.ctx.app).post('/api/events/some-id/add-seats').send({ seats: 10 }),
      ]);

      for (const res of checks) {
        expect(res.status).toBe(401);
      }
    });

    it('rejects non-admin users from creating, updating, deleting, or adding seats with 403', async () => {
      const created = await harness.createEvent(adminToken);
      const eventId = String(created.id);

      const postRes = await request(harness.ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-USER-1',
          name: 'Unauthorized Event',
          venue: 'Nowhere',
          category: 'concert',
          dateTime: '2027-06-01T19:00:00.000Z',
          ticketPrice: 20,
          seatsAvailable: 10,
        });
      expect(postRes.status).toBe(403);

      const putRes = await request(harness.ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(putRes.status).toBe(403);

      const delRes = await request(harness.ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(403);

      const seatsRes = await request(harness.ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(seatsRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('creates an event with all required fields', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-2027',
          name: 'Node & TypeScript Conf',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: '2027-03-10T09:30:00.000Z',
          ticketPrice: 129.95,
          seatsAvailable: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(String),
        eventCode: 'CONF-2027',
        name: 'Node & TypeScript Conf',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: '2027-03-10T09:30:00.000Z',
        ticketPrice: 129.95,
        seatsAvailable: 200,
      });
    });

    it('rejects duplicate event codes (case-insensitive) with 409', async () => {
      await harness.createEvent(adminToken, { eventCode: 'EVT-UNIQUE-01' });

      const res = await request(harness.ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-unique-01',
          name: 'Duplicate Event',
          venue: 'Hall B',
          category: 'theatre',
          dateTime: '2027-04-01T18:00:00.000Z',
          ticketPrice: 40,
          seatsAvailable: 50,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    });

    it('rejects invalid event data with 400', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Invalid',
          venue: 'Hall',
          category: 'sports',
          dateTime: 'not-a-date',
          ticketPrice: -10,
          seatsAvailable: 10.5,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events sorted chronologically', async () => {
      await harness.createEvent(adminToken, {
        eventCode: 'PAST-01',
        name: 'Past Concert',
        dateTime: '2026-11-01T19:00:00.000Z',
      });
      await harness.createEvent(adminToken, {
        eventCode: 'FUT-02',
        name: 'Later Event',
        dateTime: '2027-06-01T19:00:00.000Z',
      });
      await harness.createEvent(adminToken, {
        eventCode: 'FUT-01',
        name: 'Sooner Event',
        dateTime: '2027-01-15T19:00:00.000Z',
      });

      const res = await request(harness.ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-01',
        'FUT-02',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await harness.createEvent(adminToken, {
        eventCode: 'S-1',
        name: 'Jazz Nights 100%',
        venue: 'Blue Note Club',
        category: 'concert',
        dateTime: '2027-02-10T20:00:00.000Z',
        ticketPrice: 45,
      });
      await harness.createEvent(adminToken, {
        eventCode: 'S-2',
        name: 'Tech Summit',
        venue: 'Grand Convention Hall',
        category: 'conference',
        dateTime: '2027-03-20T09:00:00.000Z',
        ticketPrice: 150,
      });
      await harness.createEvent(adminToken, {
        eventCode: 'S-3',
        name: 'City Derby',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: '2027-04-05T16:00:00.000Z',
        ticketPrice: 80,
      });
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(harness.ctx.app)
        .get('/api/events/search?name=100%25')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('S-1');

      const byVenue = await request(harness.ctx.app)
        .get('/api/events/search?venue=convention')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['S-2']);

      const byCategory = await request(harness.ctx.app)
        .get('/api/events/search?category=SPORTS')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['S-3']);

      const byDateRange = await request(harness.ctx.app)
        .get('/api/events/search?startDate=2027-02-01&endDate=2027-03-20')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'S-1',
        'S-2',
      ]);

      const byPriceRange = await request(harness.ctx.app)
        .get('/api/events/search?minPrice=50&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'S-3',
      ]);
    });

    it('rejects inverted date or price ranges with 400', async () => {
      const badDates = await request(harness.ctx.app)
        .get('/api/events/search?startDate=2027-05-01&endDate=2027-04-01')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDates.status).toBe(400);

      const badPrices = await request(harness.ctx.app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrices.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, and POST /api/events/:id/add-seats', () => {
    it('updates an event and enforces unique eventCode excluding self', async () => {
      const ev1 = await harness.createEvent(adminToken, { eventCode: 'CODE-1', name: 'First' });
      await harness.createEvent(adminToken, { eventCode: 'CODE-2', name: 'Second' });

      const sameCodeRes = await request(harness.ctx.app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-1', name: 'First Updated', ticketPrice: 75.5 });
      expect(sameCodeRes.status).toBe(200);
      expect(sameCodeRes.body.event).toMatchObject({
        eventCode: 'CODE-1',
        name: 'First Updated',
        ticketPrice: 75.5,
      });

      const conflictRes = await request(harness.ctx.app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'code-2' });
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    });

    it('adds seats to an event and rejects invalid seat counts', async () => {
      const ev = await harness.createEvent(adminToken, { seatsAvailable: 25 });

      const addRes = await request(harness.ctx.app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(addRes.status).toBe(200);
      expect(addRes.body.event.seatsAvailable).toBe(75);

      const badZero = await request(harness.ctx.app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badZero.status).toBe(400);

      const badFloat = await request(harness.ctx.app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5.5 });
      expect(badFloat.status).toBe(400);
    });

    it('deletes an event and returns 404 thereafter', async () => {
      const ev = await harness.createEvent(adminToken);

      const delRes = await request(harness.ctx.app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const getRes = await request(harness.ctx.app)
        .get(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(getRes.status).toBe(404);
    });
  });
});
