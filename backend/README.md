# Event Ticket Booking System — Backend API

A RESTful backend built with **Node.js**, **TypeScript**, **Express**, **SQLite (`node:sqlite`)**, **Zod**, and **Vitest + Supertest**.

---

## Table of Contents

1. [Architecture & Design Decisions](#architecture--design-decisions)
2. [Database Schema](#database-schema)
3. [Business Rules & Invariants](#business-rules--invariants)
4. [Quick Start & Seeded Accounts](#quick-start--seeded-accounts)
5. [API Reference](#api-reference)
6. [Testing with Postman](#testing-with-postman)
7. [Test Suite & Coverage](#test-suite--coverage)

---

## Architecture & Design Decisions

Each domain (`auth`, `events`, `bookings`) follows a strict layered boundary:

```text
HTTP Request
   │
   ▼
Routes (auth + RBAC + Zod validation middleware)
   │
   ▼
Controller (HTTP status codes & response serialization)
   │
   ▼
Service (business rules, clock checks, SQLite transactions)
   │
   ▼
Repository (parameterized SQL queries & row mapping)
   │
   ▼
SQLite (file-backed WAL database with foreign keys & CHECK constraints)
```

### Engineering Choices
- **Atomic Concurrency Control (`BEGIN IMMEDIATE`)**: `BookingsService.bookTickets` and `BookingsService.cancelBooking` execute inside `runInTransaction` (`BEGIN IMMEDIATE` ... `COMMIT`/`ROLLBACK`), paired with conditional SQL updates (`WHERE seats_available >= ?` and `WHERE status = 'confirmed'`). Concurrent requests for the last seats are serialized cleanly with zero overselling.
- **Integer-Cent Monetary Storage**: Event prices and booking totals are stored in integer cents (`ticket_price_cents`, `unit_price_cents`, `total_price_cents`) and converted to 2-decimal numbers on read—preventing floating-point errors such as `49.99 * 3 = 149.97000000000003`.
- **Immutable Booking Price Snapshot**: Each booking records `unit_price_cents` and `total_price_cents` at the moment of purchase; subsequent event price edits do not mutate historical bookings.
- **Privilege-Escalation Protection**: Public `POST /api/auth/register` defaults all accounts to `USER`. Requesting `role: "ADMIN"` requires a matching `ADMIN_REGISTRATION_SECRET` (`403 INVALID_ADMIN_SECRET` otherwise).
- **Safe Search Querying**: Multi-filter search (`GET /api/events/search`) validates inverted date/price ranges (`400`), treats date-only `endDate` (`YYYY-MM-DD`) inclusively through `23:59:59.999Z`, and escapes SQLite `LIKE` wildcards (`%`, `_`, `\`).
- **Deterministic Time & Storage Isolation**: `createApp(options)` accepts `databasePath`, `bcryptRounds`, and an injectable `now` clock so tests verify past-event booking blocks, post-start cancellation blocks, and restart persistence against real SQLite files without mocking away the database.

---

## Database Schema

Initialized automatically on startup in [src/db/database.ts](src/db/database.ts) with `PRAGMA foreign_keys = ON` and `WAL` mode:

- **`users`**: `id` (PK), `name`, `email` (`UNIQUE COLLATE NOCASE`), `password_hash`, `role` (`'USER' | 'ADMIN'`), `created_at`, `updated_at`
- **`events`**: `id` (PK), `event_code` (`UNIQUE COLLATE NOCASE`), `name`, `venue`, `category`, `date_time` (ISO-8601 UTC), `ticket_price_cents` (`>= 0`), `seats_available` (`>= 0`), `created_at`, `updated_at`
- **`bookings`**: `id` (PK), `user_id` (FK → `users.id` `ON DELETE CASCADE`), `event_id` (FK → `events.id` `ON DELETE CASCADE`), `tickets` (`>= 1`), `unit_price_cents`, `total_price_cents`, `status` (`'confirmed' | 'cancelled'`), `booked_at`, `cancelled_at`

---

## Business Rules & Invariants

| Rule | Enforcement | Status Code & Error Code |
| --- | --- | --- |
| Unique event code | Case-insensitive check on create & update (excluding self on update) | `409 DUPLICATE_EVENT_CODE` |
| Valid ticket count | Whole integer `>= 1` validated by Zod before touching DB | `400 VALIDATION_ERROR` |
| Capacity check | `tickets <= seatsAvailable` enforced atomically inside `BEGIN IMMEDIATE` | `409 INSUFFICIENT_SEATS` |
| No past-event booking | Rejects booking if `event.dateTime <= now` | `409 PAST_EVENT` |
| Owner-only cancellation | Only `booking.userId === req.user.id` may cancel (even admins are blocked for others' bookings) | `403 FORBIDDEN` |
| Pre-event cancellation | Rejects cancellation if `event.dateTime <= now` | `409 EVENT_ALREADY_STARTED` |
| No double cancellation | Rejects cancelling an already cancelled booking; seats are never double-refunded | `409 ALREADY_CANCELLED` |

All error responses share a consistent JSON envelope:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Not enough seats available: requested 5, available 4"
  }
}
```

---

## Quick Start & Seeded Accounts

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

The server starts on `http://localhost:4000` (`GET /` returns API metadata; `GET /health` verifies SQLite connectivity).

### Seeded Accounts (`npm run seed`)
| Role | Email | Password |
| --- | --- | --- |
| `ADMIN` | `admin@eventbooker.local` | `Admin@12345` |
| `USER` | `user@eventbooker.local` | `User@12345` |

*(Override via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`.)*

### Available Scripts
- `npm run dev` — Start development server with hot reload (`tsx watch`)
- `npm test` — Run all Vitest integration suites
- `npm run test:coverage` — Run tests with V8 coverage report
- `npm run typecheck` — Run strict TypeScript type-checking (`tsc --noEmit`)
- `npm run build` — Compile TypeScript into `dist/`
- `npm start` — Run compiled production server (`node dist/server.js`)
- `npm run seed` — Seed demo users and sample upcoming events

---

## API Reference

> All `/api/events/*` and `/api/bookings/*` routes require `Authorization: Bearer <token>`.

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new `USER` (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticate and obtain JWT (`200`) |
| `GET` | `/api/auth/me` | Protected | Get authenticated user profile (`200`) |

### Events
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Protected | List all upcoming events sorted chronologically (`200`) |
| `GET` | `/api/events/search` | Protected | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` (`200`) |
| `GET` | `/api/events/:id` | Protected | Retrieve a single event by ID (`200`) |
| `POST` | `/api/events` | Admin only | Create a new event (`201`) |
| `PUT` | `/api/events/:id` | Admin only | Update event details (`200`) |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event (`200`) |
| `POST` | `/api/events/:id/add-seats` | Admin only | Increment `seatsAvailable` by `{ "seats": 50 }` (`200`) |

### Bookings
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Protected | Book `{ "tickets": 2 }` for an upcoming event (`201`) |
| `GET` | `/api/bookings/me` | Protected | List logged-in user's bookings with event summaries (`200`) |
| `POST` | `/api/bookings/:id/cancel` | Owner only | Cancel booking before event start & restore seats (`200`) |

---

## Testing with Postman

Import [postman_collection.json](postman_collection.json) directly into Postman (**Import → File**).
Running **Login Admin (Seeded)** or **Create Event (Admin)** automatically populates `{{token}}`, `{{eventId}}`, and `{{bookingId}}` collection variables for all remaining endpoints.

---

## Test Suite & Coverage

Executed with `npm run test:coverage`:

- **3 test files, 33/33 tests passing**:
  - [tests/auth.test.ts](tests/auth.test.ts) (`11` tests)
  - [tests/events.test.ts](tests/events.test.ts) (`11` tests)
  - [tests/bookings.test.ts](tests/bookings.test.ts) (`11` tests)
- **V8 Coverage (`src/`)**: **92.18% statements/lines**, **98.96% functions**, **79.00% branches** (`100%` line coverage on `auth` module and `utils`).
