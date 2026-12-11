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
├── prompts/
│   └── transcript_full.jsonl          # Unedited AI chat history export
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

## Test Report

Run all tests, typechecks, and production builds from the repository root:

```bash
npm test       # Runs backend (33 tests) + frontend (13 tests)
npm run typecheck
npm run build
```

### Summary (`46 / 46` Tests Passing)

| Layer | Runner | Suites | Passed | Coverage / Scope |
| --- | --- | --- | --- | --- |
| **Backend (`backend/tests/`)** | Vitest + Supertest (real file-backed SQLite) | 3 (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`) | **33 / 33** | **92.18%** statements/lines, **98.96%** functions, **79.00%** branches (`npm --prefix backend run test:coverage`) |
| **Frontend (`frontend/src/__tests__/`)** | Vitest + React Testing Library (`jsdom`) | 5 (`eventHelpers.test.ts`, `AuthPages.test.tsx`, `EventsPage.test.tsx`, `MyBookingsPage.test.tsx`, `AdminEventsPage.test.tsx`) | **13 / 13** | Pure helpers, auth validation, search/booking modal, cancellation rules, admin CRUD |
| **Static Typecheck & Build** | `tsc --noEmit`, `tsc -b`, `vite build` | Backend + Frontend | **Passed (0 errors)** | Strict TypeScript compilation & Vite production bundle |

### Backend Module Coverage (`npm --prefix backend run test:coverage`)

| Module | % Stmts | % Branch | % Funcs | % Lines |
| --- | --- | --- | --- | --- |
| `src/modules/auth` | 100.00% | 88.88% | 100.00% | 100.00% |
| `src/modules/events` | 94.42% | 82.56% | 100.00% | 94.42% |
| `src/modules/bookings` | 94.59% | 79.54% | 100.00% | 94.59% |
| `src/db/database.ts` | 90.32% | 60.00% | 100.00% | 90.32% |
| `src/utils` | 100.00% | 100.00% | 100.00% | 100.00% |
| **All Backend Files** | **92.18%** | **79.00%** | **98.96%** | **92.18%** |

---

## Screenshots

To preview the live application after running `npm run dev` at `http://localhost:5173`:
- **Login & Registration (`/login`, `/register`)**: Sign-in and registration views with validation and demo quick-fill buttons.
- **Upcoming Events Dashboard (`/`)**: Event grid with category badges, real-time seat availability, multi-criteria search/range filters, and disabled states for sold-out or past events.
- **Book Tickets Modal**: Quantity stepper with live price calculation and instant seat count update.
- **My Bookings (`/bookings`)**: Booking history with confirmed/cancelled badges and owner cancellation dialog.
- **Admin Console (`/admin`)**: Event creation, update, deletion, and `+ Seats` replenishment controls.

*(Place captured screenshots in a `screenshots/` folder and embed them here before final submission.)*

---

## My AI Usage

### AI Tools Used
- **Google Gemini (IDE Coding Assistant)**: Used throughout the assessment for architecture brainstorming, boilerplate generation, test authoring, debugging, and documentation.

### How I Used AI
- **API & Database Architecture**: Used Gemini to structure the modular Express + TypeScript backend (`schema` → `repository` → `service` → `controller` → `routes`), design the SQLite schema with `node:sqlite`, and implement Zod request/query validation and JWT + RBAC middleware.
- **Business Logic & Concurrency Safety**: Collaborated with Gemini to enforce atomic `BEGIN IMMEDIATE` transactions for zero-oversell ticket booking, store prices in integer cents with booking-time snapshots, and prevent privilege escalation on public registration.
- **Test Suites**: Used Gemini to scaffold Vitest + Supertest backend integration tests (33 tests covering auth, search filters, concurrency races, deterministic time boundaries, and restart persistence) and Vitest + React Testing Library frontend tests (13 tests).
- **Frontend SPA & Developer Experience**: Built the React + TypeScript + Tailwind CSS UI (`LoginPage`, `RegisterPage`, `EventsPage`, `MyBookingsPage`, `AdminEventsPage`), added a Vite proxy/autostart integration in `vite.config.ts`, and generated `backend/postman_collection.json`.
- **Debugging & Documentation**: Used Gemini to resolve TypeScript strict errors (`ImportMeta.env`, Express v5 `req.params` typing), fix React Testing Library query collisions, troubleshoot Postman requests, and organize project documentation.

### Reflection on Impact
Using Gemini significantly accelerated repetitive TypeScript wiring, validation schemas, and test boilerplate, letting me focus on verifying domain invariants (unique event codes, past-event guards, owner-only cancellations, concurrency safety) and testing endpoints manually in Postman and the browser. All code and tests were verified locally via `npm test` (`46/46` passing), `npm run typecheck`, and `npm run build`.

### Raw AI Chat History
The unedited session export is archived in [`prompts/transcript_full.jsonl`](prompts/transcript_full.jsonl).

---

See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for module-specific documentation.
