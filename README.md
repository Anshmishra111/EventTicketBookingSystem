# Event Ticket Booking System

A full-stack **TDD Kata** Event Ticket Booking System built with a **TypeScript + Express + file-backed SQLite** REST API (`backend/`) and a **React + TypeScript + Tailwind CSS** single-page application (`frontend/`).

---

## Key Engineering Highlights

### Backend (`backend/`)
- **Zero-Oversell Concurrency Safety**: Ticket reservations and cancellations execute inside SQLite `BEGIN IMMEDIATE` transactions (`runInTransaction`), acquiring write locks upfront and performing conditional atomic updates (`WHERE seats_available >= ?`) so concurrent bookings cannot oversell seats.
- **Exact Financial Arithmetic & Price Snapshotting**: Prices and totals are stored in integer cents (`ticket_price_cents`, `unit_price_cents`, `total_price_cents`) to eliminate floating-point drift, and bookings snapshot `unit_price_cents` at purchase time so later event price updates never alter historical receipts.
- **Real File-Backed SQLite Persistence**: Uses Node's built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON`, `WAL` journal mode, `CHECK` constraints, and `COLLATE NOCASE` unique indexes on emails and event codes (in-memory `:memory:` databases are explicitly rejected).
- **Security & RBAC**: `bcryptjs` password hashing, stateless JWT Bearer auth, Admin RBAC middleware, parameterized SQL queries with escaped `LIKE` wildcards, and privilege-escalation protection on `/api/auth/register`.

### Frontend (`frontend/`)
- **Modern Responsive SPA**: Built with React 19, TypeScript, Vite, Tailwind CSS, React Router, and Lucide icons.
- **Full Workflow Coverage**: Registration & Login (with demo quick-fill buttons), Upcoming Events dashboard, multi-criteria Search & Range filtering, Ticket Booking modal with automatic disabled states (`Sold Out` / `Event Started`), My Bookings with eligible-only Cancellation, and an Admin Console for event CRUD and seat replenishment.
- **Seamless Dev Integration**: Vite dev proxy routes `/api/*` and `/health` directly to `http://localhost:4000` (with `VITE_API_BASE_URL` support for production).

---

## Quick Start (Single Command)

From the **repository root** (`EventTicketBookingSystem/`) or from **`frontend/`**:

```bash
npm run install:all
npm run seed
npm run dev
```

Running `npm run dev` (or `cd frontend && npm run dev`) starts the **Frontend SPA** on `http://localhost:5173` and **automatically starts the Backend API** on `http://localhost:4000` if it isn't already running (proxying `/api/*` and `/health` seamlessly).

*(If you prefer separate terminals, you can still run `npm run dev:backend` and `npm run dev:frontend` independently.)*

Then open **http://localhost:5173** in your browser. You can use the **Quick-Fill Demo Accounts** on the login screen:
- **Customer (`USER`)**: `user@eventbooker.local` / `User@12345`
- **Admin (`ADMIN`)**: `admin@eventbooker.local` / `Admin@12345`

---

## Project Structure

```text
EventTicketBookingSystem/
├── package.json                 # Root scripts for backend + frontend
├── README.md                    # Full-stack overview (this file)
├── backend/
│   ├── README.md                # Backend API reference, schema, and design notes
│   ├── postman_collection.json  # Importable Postman collection
│   ├── src/
│   │   ├── config/              # Environment config & production secret checks
│   │   ├── db/                  # SQLite schema, transactions, and seed script
│   │   ├── middleware/          # JWT auth, Admin RBAC, Zod validation, error handler
│   │   ├── modules/             # auth, events, bookings (schema/repo/service/controller/routes)
│   │   ├── app.ts               # Express app factory
│   │   └── server.ts            # HTTP server & graceful shutdown
│   └── tests/                   # Supertest + Vitest integration tests (33 tests)
└── frontend/
    ├── README.md                # Frontend documentation
    ├── vite.config.ts           # Vite config + /api proxy to backend:4000
    └── src/
        ├── api/                 # Typed fetch client & endpoint modules
        ├── components/          # Reusable UI modals, cards, filters, navbar
        ├── context/             # AuthContext & ToastContext
        ├── pages/               # Login, Register, Events, MyBookings, AdminEvents
        ├── utils/               # Pure bookability/cancellability & formatting helpers
        └── __tests__/           # Vitest + React Testing Library tests (13 tests)
```

---

## Testing & Verification

Run the **entire full-stack test suite, typechecks, and production builds** from the repository root:

```bash
npm test       # Runs backend (33 tests) + frontend (13 tests)
npm run typecheck
npm run build
```

- **Backend (`backend/tests/`)**: `3` files, `33/33` tests passing (`92.18%` statement/line coverage via `npm --prefix backend run test:coverage`) against real temporary SQLite files.
- **Frontend (`frontend/src/__tests__/`)**: `5` files, `13/13` tests passing via Vitest + React Testing Library (`jsdom`).

See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for detailed module documentation.

---

## My AI Usage

### AI Tools Used
- **Antigravity (powered by Google Gemini)**: Used as an agentic pair-programming assistant inside the IDE for architecture planning, implementation, test generation, debugging, and documentation.

### How I Used AI
- **Backend Architecture & Boilerplate**: Used Gemini/Antigravity to design and scaffold the modular Express + TypeScript structure (`schema` → `repository` → `service` → `controller` → `routes`), SQLite schema with `node:sqlite`, Zod request/query validation, and JWT/RBAC middleware.
- **Business Logic & Edge-Case Hardening**: Collaborated with the assistant to enforce atomic `BEGIN IMMEDIATE` transactions for zero-oversell bookings, store monetary amounts in integer cents with booking-time price snapshotting, and prevent admin privilege escalation during registration.
- **Testing (TDD Suites)**: Generated comprehensive Vitest + Supertest integration tests (`33` backend tests against isolated file-backed SQLite databases, including concurrent booking race tests and deterministic clock checks) and Vitest + React Testing Library UI tests (`13` frontend tests).
- **Frontend SPA & DX**: Built the React + TypeScript + Tailwind CSS UI (`Login`, `Register`, `Upcoming Events`, `My Bookings`, `Admin Console`), created a Vite plugin to auto-start the backend during `npm run dev`, and generated an importable Postman collection (`backend/postman_collection.json`).
- **Debugging & Documentation**: Used the assistant to troubleshoot TypeScript strict checks (`ImportMeta.env`, Express v5 `req.params` typing), fix test assertion collisions, diagnose Postman request issues (`:id` path variables and Bearer tokens), and structure clear technical documentation.

### Reflection on Impact
Using an AI coding assistant significantly accelerated boilerplate creation, multi-layer TypeScript wiring, and test suite breadth—allowing me to focus my review effort on verifying domain invariants (unique event codes, past-event guards, owner-only cancellations, concurrency safety), inspecting every error path, and manually validating endpoints in Postman and the browser. Every generated file was verified through automated tests (`46/46` passing), `tsc` typechecking, and production builds.

