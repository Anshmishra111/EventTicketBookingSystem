import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { authApi } from '../api/auth.api';
import { bookingsApi } from '../api/bookings.api';
import { setStoredToken } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { EventItem } from '../types';

const SAMPLE_EVENTS: EventItem[] = [
  {
    id: 'ev-1',
    eventCode: 'EVT-LIVE-1',
    name: 'Synthwave Live',
    venue: 'Neon Arena',
    category: 'concert',
    dateTime: '2027-08-10T20:00:00.000Z',
    ticketPrice: 60,
    seatsAvailable: 10,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ev-2',
    eventCode: 'EVT-SOLD-2',
    name: 'Sold Out Derby',
    venue: 'City Stadium',
    category: 'sports',
    dateTime: '2027-09-10T18:00:00.000Z',
    ticketPrice: 90,
    seatsAvailable: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ev-3',
    eventCode: 'EVT-PAST-3',
    name: 'Past Summit',
    venue: 'Old Hall',
    category: 'conference',
    dateTime: '2020-01-10T09:00:00.000Z',
    ticketPrice: 40,
    seatsAvailable: 25,
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  },
];

function renderEventsPage() {
  setStoredToken('valid-token');
  vi.spyOn(authApi, 'getMe').mockResolvedValue({
    user: { id: 'u1', name: 'Jane User', email: 'jane@example.com', role: 'USER' },
  });

  return render(
    <MemoryRouter initialEntries={['/']}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Events Dashboard & Booking Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays events and disables Book button when sold out or already started', async () => {
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue(SAMPLE_EVENTS);

    renderEventsPage();

    expect(await screen.findByText('Synthwave Live')).toBeInTheDocument();

    const bookAvailable = screen.getByRole('button', { name: 'Book Synthwave Live' });
    const bookSoldOut = screen.getByRole('button', { name: 'Book Sold Out Derby' });
    const bookPast = screen.getByRole('button', { name: 'Book Past Summit' });

    expect(bookAvailable).toBeEnabled();
    expect(bookSoldOut).toBeDisabled();
    expect(bookSoldOut).toHaveTextContent('Sold Out');
    expect(bookPast).toBeDisabled();
    expect(bookPast).toHaveTextContent('Event Started');
  });

  it('searches events via filters and updates seats after booking tickets', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue([SAMPLE_EVENTS[0]]);
    const searchSpy = vi.spyOn(eventsApi, 'search').mockResolvedValue([SAMPLE_EVENTS[0]]);
    const bookSpy = vi.spyOn(bookingsApi, 'book').mockResolvedValue({
      booking: {
        id: 'bk-1',
        userId: 'u1',
        eventId: 'ev-1',
        tickets: 3,
        unitPrice: 60,
        totalPrice: 180,
        status: 'confirmed',
        bookedAt: '2026-12-15T12:00:00.000Z',
        cancelledAt: null,
      },
      event: { ...SAMPLE_EVENTS[0], seatsAvailable: 7 },
    });

    renderEventsPage();

    expect(await screen.findByText('Synthwave Live')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Synthwave');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(expect.objectContaining({ name: 'Synthwave' }));
    });

    await user.click(screen.getByRole('button', { name: 'Book Synthwave Live' }));
    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');
    expect(screen.getByText('$180.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('ev-1', 3);
    });
    expect(await screen.findByText('7 seats available')).toBeInTheDocument();
  });
});
