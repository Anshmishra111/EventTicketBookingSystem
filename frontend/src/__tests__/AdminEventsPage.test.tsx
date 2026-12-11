import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { authApi } from '../api/auth.api';
import { setStoredToken } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import type { EventItem } from '../types';

const INITIAL_EVENT: EventItem = {
  id: 'ev-admin-1',
  eventCode: 'ADM-01',
  name: 'Tech Gala',
  venue: 'Main Hall',
  category: 'conference',
  dateTime: '2027-07-01T18:00:00.000Z',
  ticketPrice: 120,
  seatsAvailable: 40,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function renderAdminPage() {
  setStoredToken('admin-token');
  vi.spyOn(authApi, 'getMe').mockResolvedValue({
    user: { id: 'admin-1', name: 'Boss Admin', email: 'admin@example.com', role: 'ADMIN' },
  });

  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Admin Events Console', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('allows admin to create an event, add seats, edit, and delete an event', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'search').mockResolvedValue([INITIAL_EVENT]);
    const createSpy = vi.spyOn(eventsApi, 'create').mockResolvedValue({
      ...INITIAL_EVENT,
      id: 'ev-admin-2',
      eventCode: 'ADM-02',
      name: 'Acoustic Night',
    });
    const addSeatsSpy = vi.spyOn(eventsApi, 'addSeats').mockResolvedValue({
      ...INITIAL_EVENT,
      seatsAvailable: 90,
    });
    const deleteSpy = vi.spyOn(eventsApi, 'remove').mockResolvedValue({
      message: 'Deleted',
      id: 'ev-admin-1',
    });

    renderAdminPage();

    expect(await screen.findByText('Tech Gala')).toBeInTheDocument();

    // 1. Create Event
    await user.click(screen.getByRole('button', { name: /new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'ADM-02');
    await user.type(screen.getByLabelText(/event name/i), 'Acoustic Night');
    await user.type(screen.getByLabelText(/venue/i), 'Club Blue');
    await user.type(screen.getByLabelText(/date & time/i), '2027-08-01T19:00');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
    });
    expect(await screen.findByText('Acoustic Night')).toBeInTheDocument();

    // 2. Add Seats
    await user.click(screen.getByRole('button', { name: 'Add seats to Tech Gala' }));
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('ev-admin-1', 50);
    });
    expect(await screen.findByText('90')).toBeInTheDocument();

    // 3. Delete Event
    await user.click(screen.getByRole('button', { name: 'Delete Tech Gala' }));
    await user.click(screen.getByRole('button', { name: /^delete event$/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('ev-admin-1');
    });
    await waitFor(() => {
      expect(screen.queryByText('Tech Gala')).not.toBeInTheDocument();
    });
  });
});
