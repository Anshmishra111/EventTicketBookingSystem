# Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with a **TypeScript + Express + file-backed SQLite** REST API (`backend/`) and a **React + TypeScript + Tailwind CSS** single-page application (`frontend/`).

The system enables users to register, authenticate with JWTs, browse and search upcoming events, book tickets with atomic seat-reservation guarantees, and cancel eligible bookings, while providing administrators with full event lifecycle and seat-inventory management.

---

## Live Local Links

| Service / Resource | URL / Path |
| --- | --- |
| **Frontend SPA** | `http://localhost:5173` ([frontend/](frontend/README.md)) |
| **Backend REST API** | `http://localhost:4000` ([backend/](backend/README.md)) |
| **API Metadata** | `GET http://localhost:4000/` |
| **Health & DB Check** | `GET http://localhost:4000/health` |
| **Postman Collection** | [backend/postman_collection.json](backend/postman_collection.json) |

### Frontend App Routes (`http://localhost:5173`)
| Page | Route | Access | Source |
| --- | --- | --- | --- |
| **Login** | `/login` | Public | [LoginPage.tsx](frontend/src/pages/LoginPage.tsx) |
| **Register** | `/register` | Public | [RegisterPage.tsx](frontend/src/pages/RegisterPage.tsx) |
| **Upcoming Events & Search** | `/` | Authenticated (`USER` / `ADMIN`) | [EventsPage.tsx](frontend/src/pages/EventsPage.tsx) |
| **My Bookings** | `/bookings` | Authenticated (`USER` / `ADMIN`) | [MyBookingsPage.tsx](frontend/src/pages/MyBookingsPage.tsx) |
| **Admin Console** | `/admin` | Admin only (`ADMIN`) | [AdminEventsPage.tsx](frontend/src/pages/AdminEventsPage.tsx) |

---

## Full Workflow & System Architecture

### End-to-End Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Client Layer (Browser / Postman)                  │
│   React 19 + Tailwind SPA (http://localhost:5173)  |  Postman Collection  │
└───────────────────────────────┬───────────────────────────────┬───────────┘
                                │ /api/* & /health              │ Direct HTTP
                                ▼                               │
┌───────────────────────────────────────────────┐               │
│   Vite Dev Server + Proxy (vite.config.ts)    │               │
│   • Serves React SPA on :5173                 │               │
│   • Auto-starts backend if :4000 is idle      │               │
│   • Proxies /api & /health → localhost:4000   │               │
└───────────────────────────────┬───────────────┘               │
                                │                               │
                                ▼                               ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                  Backend REST API (http://localhost:4000)                 │
│                                                                           │
│  Express Middleware: Helmet ─▶ CORS ─▶ JSON Parser ─▶ JWT Auth & RBAC     │
│                                                    └─▶ Zod Validation     │
│                                                                           │
│  Layered Modules (auth / events / bookings):                              │
│    Routes ─▶ Controller ─▶ Service (Business Rules + Transactions)        │
│                              └─▶ Repository (Parameterized SQL)           │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                SQLite Database (backend/data/events.db)                   │
│  • node:sqlite DatabaseSync (WAL mode + PRAGMA foreign_keys = ON)         │
│  • Tables: users, events, bookings                                        │
│  • BEGIN IMMEDIATE transactions + integer-cent monetary columns           │
└───────────────────────────────────────────────────────────────────────────┘
```

### Core Functional Workflows

1. **Authentication & Role Protection**:
   - Users register via `POST /api/auth/register` (`USER` role by default; `ADMIN` requires `ADMIN_REGISTRATION_SECRET`) and sign in via `POST /api/auth/login` to receive a signed JWT.
   - The frontend stores the token in `localStorage`, validates active sessions via `GET /api/auth/me`, and attaches `Authorization: Bearer <token>` to every protected request.
2. **Event Discovery & Multi-Criteria Search**:
   - `GET /api/events` returns upcoming events (`dateTime > now`) sorted chronologically.
   - `GET /api/events/search` filters events by `name`, `venue`, `category`, `startDate`–`endDate`, and `minPrice`–`maxPrice` with range validation and escaped `LIKE` patterns.
3. **Atomic Ticket Booking**:
   - On the frontend, the **Book** button is automatically disabled (`Sold Out` when `seatsAvailable === 0`, or `Event Started` when `dateTime <= now`).
   - Submitting `POST /api/events/:id/book` opens a SQLite `BEGIN IMMEDIATE` transaction, verifies the event is upcoming and has sufficient seats, atomically decrements `seats_available`, snapshots `unit_price_cents` & `total_price_cents`, and creates a `confirmed` booking record.
4. **My Bookings & Eligible Cancellation**:
   - `GET /api/bookings/me` lists the authenticated user's bookings newest-first with event details.
   - The **Cancel** action is enabled only on `confirmed` bookings before the event starts. `POST /api/bookings/:id/cancel` verifies ownership (`403` for any other user), rejects duplicate cancellations (`409`) or post-start cancellations (`409`), marks the booking `cancelled`, and atomically restores tickets to `seats_available`.
5. **Admin Inventory & Event Management**:
   - Admins can create (`POST /api/events`), update (`PUT /api/events/:id`), delete (`DELETE /api/events/:id`), and add seats (`POST /api/events/:id/add-seats`) from the Admin Console (`/admin`) or directly from event cards, with case-insensitive unique `eventCode` enforcement (`409`).

---

## Backend API & All Request Check Reference

Base URL: **`http://localhost:4000`** (or via Vite proxy at **`http://localhost:5173`**).  
For protected routes, set header: `Authorization: Bearer <token>`.

### 1. Health & Discovery
| Method | Full URL | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `http://localhost:4000/` | Public | API metadata & endpoint index (`200`) |
| `GET` | `http://localhost:4000/health` | Public | Server & SQLite connectivity check (`200`) |

### 2. Authentication
| Method | Full URL | Auth | Sample JSON Body |
| --- | --- | --- | --- |
| `POST` | `http://localhost:4000/api/auth/register` | Public | `{"name":"John Doe","email":"john@example.com","password":"Password123!"}` |
| `POST` | `http://localhost:4000/api/auth/login` | Public | `{"email":"admin@eventbooker.local","password":"Admin@12345"}` |
| `GET` | `http://localhost:4000/api/auth/me` | Bearer | — |

### 3. Events
| Method | Full URL | Auth | Sample JSON Body / Query Params |
| --- | --- | --- | --- |
| `GET` | `http://localhost:4000/api/events` | Bearer | Lists all upcoming events (`200`) |
| `GET` | `http://localhost:4000/api/events/search` | Bearer | `?name=...&venue=...&category=concert&startDate=2027-01-01&endDate=2027-12-31&minPrice=40&maxPrice=120` |
| `GET` | `http://localhost:4000/api/events/:id` | Bearer | Replace `:id` with event UUID |
| `POST` | `http://localhost:4000/api/events` | Admin | `{"eventCode":"EVT-2027-099","name":"Indie Rock Night","venue":"O2 Arena, London","category":"concert","dateTime":"2027-07-15T19:30:00.000Z","ticketPrice":79.99,"seatsAvailable":150}` |
| `PUT` | `http://localhost:4000/api/events/:id` | Admin | `{"ticketPrice":89.99,"venue":"Wembley Arena, London"}` |
| `POST` | `http://localhost:4000/api/events/:id/add-seats` | Admin | `{"seats":50}` |
| `DELETE` | `http://localhost:4000/api/events/:id` | Admin | Deletes event (`200`) |

### 4. Bookings
| Method | Full URL | Auth | Sample JSON Body |
| --- | --- | --- | --- |
| `POST` | `http://localhost:4000/api/events/:id/book` | Bearer | `{"tickets":2}` |
| `GET` | `http://localhost:4000/api/bookings/me` | Bearer | Lists logged-in user's bookings (`200`) |
| `POST` | `http://localhost:4000/api/bookings/:id/cancel` | Owner | Cancels booking & restores seats (`200`) |

### Postman Verification Checklist
1. Import [backend/postman_collection.json](backend/postman_collection.json) into Postman (**Import → File**).
2. Run **Health → Health Check** (`GET /health`) → expects `200 {"status":"ok","database":"connected"}`.
3. Run **Auth → Login Admin (Seeded)** (`POST /api/auth/login`) → saves `{{token}}` automatically.
4. Run **Events → Create Event (Admin)** (`POST /api/events`) → saves `{{eventId}}` and verifies `201`.
5. Run **Events → List Upcoming Events**, **Search Events**, **Update Event**, and **Add Seats** → verifies `200`.
6. Run **Bookings → Book Tickets** (`POST /api/events/{{eventId}}/book`) → saves `{{bookingId}}`, verifies `201`, and confirms `seatsAvailable` decreased.
7. Run **Bookings → My Bookings** and **Cancel Booking** (`POST /api/bookings/{{bookingId}}/cancel`) → verifies `status: "cancelled"` and restored `seatsAvailable`.

---

## Business Rules & Database Schema

### SQLite Schema ([backend/src/db/database.ts](backend/src/db/database.ts))
- **`users`**: `id`, `name`, `email` (`UNIQUE COLLATE NOCASE`), `password_hash`, `role` (`USER` / `ADMIN`), `created_at`, `updated_at`
- **`events`**: `id`, `event_code` (`UNIQUE COLLATE NOCASE`), `name`, `venue`, `category`, `date_time`, `ticket_price_cents` (`>= 0`), `seats_available` (`>= 0`), `created_at`, `updated_at`
- **`bookings`**: `id`, `user_id` (FK → `users.id`), `event_id` (FK → `events.id`), `tickets` (`>= 1`), `unit_price_cents`, `total_price_cents`, `status` (`confirmed` / `cancelled`), `booked_at`, `cancelled_at`

### Enforced Business Rules
- **Unique Event Code**: Rejects creating or updating an event with an existing `eventCode` (`409 DUPLICATE_EVENT_CODE`).
- **Whole-Number Ticket Validation**: Rejects `0`, negative, or fractional ticket counts (`400 VALIDATION_ERROR`) and over-capacity requests (`409 INSUFFICIENT_SEATS`) without altering `seatsAvailable`.
- **No Past Events**: Rejects booking any event whose `dateTime <= now` (`409 PAST_EVENT`).
- **Price Snapshot**: Stores `unitPrice` and `totalPrice` at the moment of booking; later price changes do not affect past bookings.
- **Strict Cancellation Policy**: Only the booking owner can cancel (`403 FORBIDDEN` otherwise), only before event start (`409 EVENT_ALREADY_STARTED`), and never twice (`409 ALREADY_CANCELLED`).

---

## Quick Start & Demo Accounts

From the repository root (`EventTicketBookingSystem/`):

```bash
# 1. Install backend & frontend dependencies
npm run install:all

# 2. Seed SQLite with demo accounts & sample upcoming events
npm run seed

# 3. Start Frontend (:5173) — automatically starts Backend (:4000) too
npm run dev
```

*(You can also run them separately via `npm run dev:backend` and `npm run dev:frontend`.)*

### Seeded Accounts ([backend/src/db/seed.ts](backend/src/db/seed.ts))
| Role | Email | Password |
| --- | --- | --- |
| `ADMIN` | `admin@eventbooker.local` | `Admin@12345` |
| `USER` | `user@eventbooker.local` | `User@12345` |

---

## Project Structure

```text
EventTicketBookingSystem/
├── package.json                       # Root scripts for backend + frontend
├── README.md                          # Full-stack documentation (this file)
├── backend/
│   ├── README.md                      # Backend architecture & API guide
│   ├── postman_collection.json        # Importable Postman test collection
│   ├── .env.example                   # Backend environment template
│   ├── src/
│   │   ├── config/env.ts              # Environment & secret validation
│   │   ├── db/
│   │   │   ├── database.ts            # SQLite schema & BEGIN IMMEDIATE helper
│   │   │   └── seed.ts                # Demo users & events seeder
│   │   ├── middleware/                # JWT auth, Admin RBAC, Zod validation, error handler
│   │   ├── modules/
│   │   │   ├── auth/                  # Register, login, profile
│   │   │   ├── events/                # CRUD, upcoming, search, add-seats
│   │   │   └── bookings/              # Book, my bookings, cancel
│   │   ├── types/auth.ts              # Express Request.user typing
│   │   ├── utils/                     # AppError classes & asyncHandler
│   │   ├── app.ts                     # Express app factory
│   │   └── server.ts                  # HTTP server & graceful shutdown
│   └── tests/                         # Vitest + Supertest integration tests (33 tests)
└── frontend/
    ├── README.md                      # Frontend documentation
    ├── .env.example                   # Frontend environment template
    ├── vite.config.ts                 # Vite proxy + backend autostart plugin
    └── src/
        ├── api/                       # Typed fetch client & API modules
        ├── components/                # Navbar, EventCard, EventFilters, Modals, Toasts
        ├── context/                   # AuthContext & ToastContext
        ├── pages/                     # Login, Register, Events, MyBookings, AdminEvents
        ├── types/index.ts             # Shared TypeScript interfaces
        ├── utils/eventHelpers.ts      # Bookability, cancellability & currency helpers
        └── __tests__/                 # Vitest + React Testing Library tests (13 tests)
```

---

## Testing & Verification

Run all tests, typechecks, and production builds from the repository root:

```bash
npm test       # Runs backend (33 tests) + frontend (13 tests)
npm run typecheck
npm run build
```

- **Backend (`backend/tests/`)**: `3` suites, **33/33 tests passing** (`92.18%` statement/line coverage, `98.96%` function coverage via `npm --prefix backend run test:coverage`) against real temporary SQLite files, covering auth/RBAC, search filters, concurrency race protection, cancellation rules, and restart persistence.
- **Frontend (`frontend/src/__tests__/`)**: `5` suites, **13/13 tests passing** via Vitest + React Testing Library (`jsdom`), covering auth flows, disabled sold-out/past states, booking modal updates, cancellation UI, and admin event management.
- **TypeScript & Builds**: `npm run typecheck` and `npm run build` pass with zero errors.

See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for module-specific documentation.
