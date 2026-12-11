# StagePass — Event Ticket Booking System (Frontend)

Modern single-page application built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS**, **React Router**, and **Vitest + React Testing Library**.

## Features

- **Authentication (`/login`, `/register`)**: Registration and sign-in with validation, API error handling, in-memory JWT session (so every fresh visit opens `/login` first), and quick-fill demo account buttons.
- **Upcoming Events Dashboard (`/`)**: Displays upcoming events with category badges, price, venue, date/time, and real-time seat counts.
- **Search & Filter**: Filter events by `name`, `venue`, `category`, `startDate`/`endDate`, and `minPrice`/`maxPrice` via `GET /api/events/search`.
- **Interactive Booking Modal**: Choose whole-number ticket quantities (`1..seatsAvailable`) with live total price calculation. The **Book** button automatically disables (`Sold Out` or `Event Started`) when unavailable.
- **My Bookings (`/bookings`)**: View booking history, status (`Confirmed` / `Cancelled`), and cancel upcoming confirmed reservations with confirmation dialog and instant seat restoration.
- **Admin Console (`/admin`)**: Role-gated management table and modals to create, edit, delete events, and replenish seats (`POST /api/events/:id/add-seats`).

## Backend Connection

- In development (`npm run dev`), Vite automatically starts the backend API on `http://localhost:4000` (if port `4000` is not already in use) and proxies `/api/*` and `/health` to it (configured in [vite.config.ts](vite.config.ts)).
- For separate-origin deployments, set `VITE_API_BASE_URL` in `.env` (see [.env.example](.env.example)).

## Scripts

```bash
cd frontend
npm install
npm run dev        # Start Vite dev server at http://localhost:5174
npm test           # Run Vitest + React Testing Library suite
npm run typecheck  # TypeScript check
npm run build      # Production build to dist/
```
