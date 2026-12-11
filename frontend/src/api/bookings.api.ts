import type { BookingRecord, BookingWithEvent, EventItem } from '../types';
import { apiRequest } from './client';

export interface BookingResponse {
  booking: BookingRecord;
  event: EventItem;
}

export const bookingsApi = {
  book(eventId: string, tickets: number): Promise<BookingResponse> {
    return apiRequest<BookingResponse>(`/api/events/${eventId}/book`, {
      method: 'POST',
      body: { tickets },
    });
  },

  async getMyBookings(): Promise<BookingWithEvent[]> {
    const data = await apiRequest<{ bookings: BookingWithEvent[] }>('/api/bookings/me');
    return data.bookings;
  },

  cancel(bookingId: string): Promise<BookingResponse> {
    return apiRequest<BookingResponse>(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  },
};
