import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp, type AppContext } from '../src/app';

export const TEST_JWT_SECRET = 'test-jwt-secret-key';
export const TEST_ADMIN_SECRET = 'test-admin-secret-key';

export interface TestHarness {
  ctx: AppContext;
  dbPath: string;
  setNow: (date: Date) => void;
  advanceSeconds: (seconds: number) => void;
  registerUser: (overrides?: {
    name?: string;
    email?: string;
    password?: string;
  }) => Promise<{ token: string; user: { id: string; name: string; email: string; role: string } }>;
  registerAdmin: (overrides?: {
    name?: string;
    email?: string;
    password?: string;
  }) => Promise<{ token: string; user: { id: string; name: string; email: string; role: string } }>;
  createEvent: (
    adminToken: string,
    overrides?: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      dateTime: string;
      ticketPrice: number;
      seatsAvailable: number;
    }>,
  ) => Promise<Record<string, unknown>>;
  cleanup: () => void;
}

export function createTestHarness(initialNow = new Date('2026-12-15T12:00:00.000Z')): TestHarness {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-test-'));
  const dbPath = path.join(tempDir, 'events.test.db');
  let currentNow = new Date(initialNow.getTime());

  const ctx = createApp({
    nodeEnv: 'test',
    databasePath: dbPath,
    jwtSecret: TEST_JWT_SECRET,
    jwtExpiresIn: '1h',
    adminRegistrationSecret: TEST_ADMIN_SECRET,
    bcryptRounds: 4,
    now: () => new Date(currentNow.getTime()),
  });

  let userCounter = 0;
  let eventCounter = 0;

  return {
    ctx,
    dbPath,
    setNow: (date: Date) => {
      currentNow = new Date(date.getTime());
    },
    advanceSeconds: (seconds: number) => {
      currentNow = new Date(currentNow.getTime() + seconds * 1000);
    },
    registerUser: async (overrides = {}) => {
      userCounter += 1;
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({
          name: overrides.name ?? `Test User ${userCounter}`,
          email: overrides.email ?? `user${userCounter}@example.com`,
          password: overrides.password ?? 'Password123!',
        });
      if (res.status !== 201) {
        throw new Error(`Expected 201 registering user, got ${res.status}: ${JSON.stringify(res.body)}`);
      }
      return res.body;
    },
    registerAdmin: async (overrides = {}) => {
      userCounter += 1;
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({
          name: overrides.name ?? `Admin User ${userCounter}`,
          email: overrides.email ?? `admin${userCounter}@example.com`,
          password: overrides.password ?? 'AdminPass123!',
          role: 'ADMIN',
          adminSecret: TEST_ADMIN_SECRET,
        });
      if (res.status !== 201) {
        throw new Error(`Expected 201 registering admin, got ${res.status}: ${JSON.stringify(res.body)}`);
      }
      return res.body;
    },
    createEvent: async (adminToken, overrides = {}) => {
      eventCounter += 1;
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: overrides.eventCode ?? `EVT-2027-${String(eventCounter).padStart(3, '0')}`,
          name: overrides.name ?? `Sample Event ${eventCounter}`,
          venue: overrides.venue ?? 'Grand Arena',
          category: overrides.category ?? 'concert',
          dateTime: overrides.dateTime ?? '2027-05-01T19:00:00.000Z',
          ticketPrice: overrides.ticketPrice ?? 50.0,
          seatsAvailable: overrides.seatsAvailable ?? 100,
        });
      if (res.status !== 201) {
        throw new Error(`Expected 201 creating event, got ${res.status}: ${JSON.stringify(res.body)}`);
      }
      return res.body.event;
    },
    cleanup: () => {
      ctx.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}
