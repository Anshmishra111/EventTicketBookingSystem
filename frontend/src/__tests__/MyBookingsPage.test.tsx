import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { authApi } from '../api/auth.api';
import { bookingsApi } from '../api/bookings.api';
import { setStoredToken } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { BookingWithEvent } from '../types';

const SAMPLE_BOOKINGS: BookingWithEvent[] = [
  {
    id: 'bk-active',
    userId: 'u1',
    eventId: 'ev-1',
    tickets: 2,
    unitPrice: 50,
    totalPrice: 100,
    status: 'confirmed',
    bookedAt: '2026-12-15T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'ev-1',
      eventCode: 'EVT-FUT',
      name: 'Future Symphony',
      venue: 'Royal Hall',
      category: 'concert',
      dateTime: '2027-06-10T19:00:00.000Z',
    },
  },
  {
    id: 'bk-past',
    userId: 'u1',
    eventId: 'ev-2',
    tickets: 1,
    unitPrice: 40,
    totalPrice: 40,
    status: 'confirmed',
    bookedAt: '2020-01-01T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'ev-2',
      eventCode: 'EVT-OLD',
      name: 'Past Expo',
      venue: 'Expo Center',
      category: 'conference',
      dateTime: '2020-02-01T10:00:00.000Z',
    },
  },
];

describe('My Bookings Page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows Cancel button only for cancellable bookings and updates status on confirm', async () => {
    const user = userEvent.setup();
    setStoredToken('valid-token');
    vi.spyOn(authApi, 'getMe').mockResolvedValue({
      user: { id: 'u1', name: 'Jane User', email: 'jane@example.com', role: 'USER' },
    });
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue(SAMPLE_BOOKINGS);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancel').mockResolvedValue({
      booking: {
        ...SAMPLE_BOOKINGS[0],
        status: 'cancelled',
        cancelledAt: '2026-12-15T11:00:00.000Z',
      },
      event: {
        id: 'ev-1',
        eventCode: 'EVT-FUT',
        name: 'Future Symphony',
        venue: 'Royal Hall',
        category: 'concert',
        dateTime: '2027-06-10T19:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 52,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-15T11:00:00.000Z',
      },
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Future Symphony')).toBeInTheDocument();
    expect(screen.getByText('Past Expo')).toBeInTheDocument();

    // Only 1 active Cancel button (Future Symphony); Past Expo shows Event Started
    const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i });
    expect(cancelButtons).toHaveLength(1);
    expect(screen.getByText('Event Started')).toBeInTheDocument();

    await user.click(cancelButtons[0]);
    await user.click(await screen.findByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('bk-active');
    });
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  });
});
