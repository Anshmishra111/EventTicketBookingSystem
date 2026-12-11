import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestHarness, TEST_ADMIN_SECRET, TEST_JWT_SECRET, type TestHarness } from './helpers';

describe('Authentication & Health API', () => {
  let harness: TestHarness;

  beforeEach(() => {
    harness = createTestHarness();
  });

  afterEach(() => {
    harness.cleanup();
  });

  it('GET / returns API metadata and GET /health verifies SQLite connectivity', async () => {
    const rootRes = await request(harness.ctx.app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.body).toMatchObject({
      name: 'Event Ticket Booking System API',
      status: 'running',
      health: '/health',
    });

    const healthRes = await request(harness.ctx.app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toEqual({ status: 'ok', database: 'connected' });
  });

  describe('POST /api/auth/register', () => {
    it('registers a new standard user and returns a JWT without exposing passwordHash', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'SecurePassword123',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects duplicate email registration case-insensitively with 409', async () => {
      await harness.registerUser({ email: 'alice@example.com' });

      const res = await request(harness.ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Clone',
          email: 'ALICE@example.com',
          password: 'AnotherPassword123',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('prevents privilege escalation when role=ADMIN is requested without valid adminSecret', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'Attacker',
          email: 'attacker@example.com',
          password: 'Password123',
          role: 'ADMIN',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('INVALID_ADMIN_SECRET');
    });

    it('registers an ADMIN user when valid adminSecret is supplied', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'Admin User',
          email: 'boss@example.com',
          password: 'Password123',
          role: 'ADMIN',
          adminSecret: TEST_ADMIN_SECRET,
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('ADMIN');
    });

    it('validates registration fields and returns 400 with field details', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'A',
          email: 'not-an-email',
          password: '123',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with case-insensitive email and returns a JWT', async () => {
      await harness.registerUser({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'MySecretPassword',
      });

      const res = await request(harness.ctx.app)
        .post('/api/auth/login')
        .send({
          email: 'BOB@Example.com',
          password: 'MySecretPassword',
        });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'USER',
      });
    });

    it('rejects incorrect password with 401', async () => {
      await harness.registerUser({
        email: 'bob@example.com',
        password: 'CorrectPassword',
      });

      const res = await request(harness.ctx.app)
        .post('/api/auth/login')
        .send({
          email: 'bob@example.com',
          password: 'WrongPassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(harness.ctx.app)
        .post('/api/auth/login')
        .send({
          email: 'nobody@example.com',
          password: 'AnyPassword',
        });

      expect(res.status).toBe(401);
    });
  });

  describe('Token authentication middleware', () => {
    it('returns current profile for GET /api/auth/me with valid Bearer token', async () => {
      const { token, user } = await harness.registerUser({ email: 'me@example.com' });

      const res = await request(harness.ctx.app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        id: user.id,
        email: 'me@example.com',
        role: 'USER',
      });
    });

    it('rejects missing, malformed, or expired tokens with 401', async () => {
      const missingRes = await request(harness.ctx.app).get('/api/auth/me');
      expect(missingRes.status).toBe(401);

      const badRes = await request(harness.ctx.app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.jwt');
      expect(badRes.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: 'fake-id', email: 'x@example.com', role: 'USER' },
        TEST_JWT_SECRET,
        { expiresIn: -10 },
      );
      const expiredRes = await request(harness.ctx.app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });
  });
});
