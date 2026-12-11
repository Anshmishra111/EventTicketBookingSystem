import type {
  CreateEventPayload,
  EventItem,
  EventSearchParams,
  UpdateEventPayload,
} from '../types';
import { apiRequest } from './client';

export const eventsApi = {
  async listUpcoming(): Promise<EventItem[]> {
    const data = await apiRequest<{ events: EventItem[] }>('/api/events');
    return data.events;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && String(value).trim() !== '') {
        query.set(key, String(value).trim());
      }
    }
    const qs = query.toString();
    const data = await apiRequest<{ events: EventItem[] }>(
      qs ? `/api/events/search?${qs}` : '/api/events/search',
    );
    return data.events;
  },

  async create(payload: CreateEventPayload): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: payload,
    });
    return data.event;
  },

  async update(id: string, payload: UpdateEventPayload): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return data.event;
  },

  async remove(id: string): Promise<{ message: string; id: string }> {
    return apiRequest<{ message: string; id: string }>(`/api/events/${id}`, {
      method: 'DELETE',
    });
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: { seats },
    });
    return data.event;
  },
};
