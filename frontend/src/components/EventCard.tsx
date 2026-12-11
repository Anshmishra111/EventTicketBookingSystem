import { Calendar, Edit3, MapPin, PlusCircle, Ticket, Trash2, Users } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDateTime, getEventBookability } from '../utils/eventHelpers';
import { CategoryBadge } from './CategoryBadge';

interface EventCardProps {
  event: EventItem;
  isAdmin?: boolean;
  onBook: (event: EventItem) => void;
  onEdit?: (event: EventItem) => void;
  onAddSeats?: (event: EventItem) => void;
  onDelete?: (event: EventItem) => void;
}

export function EventCard({
  event,
  isAdmin = false,
  onBook,
  onEdit,
  onAddSeats,
  onDelete,
}: EventCardProps) {
  const { bookable, reason, label } = getEventBookability(event);
  const lowSeats = event.seatsAvailable > 0 && event.seatsAvailable <= 10;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <CategoryBadge category={event.category} />
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold leading-snug text-slate-900 group-hover:text-indigo-700">
          {event.name}
        </h3>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span
              className={
                event.seatsAvailable === 0
                  ? 'font-semibold text-rose-600'
                  : lowSeats
                    ? 'font-semibold text-amber-600'
                    : 'font-medium text-slate-700'
              }
            >
              {event.seatsAvailable === 0
                ? '0 seats left'
                : `${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Ticket Price
            </p>
            <p className="text-xl font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          </div>

          <button
            type="button"
            disabled={!bookable}
            onClick={() => onBook(event)}
            aria-label={`Book ${event.name}`}
            title={reason === 'SOLD_OUT' ? 'Sold Out' : reason === 'EVENT_STARTED' ? 'Event Started' : 'Book Tickets'}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition ${
              bookable
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.99]'
                : 'cursor-not-allowed bg-slate-100 text-slate-400 shadow-none'
            }`}
          >
            <Ticket className="h-4 w-4" />
            {label}
          </button>
        </div>

        {isAdmin && (
          <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
            {onAddSeats && (
              <button
                type="button"
                onClick={() => onAddSeats(event)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Add Seats
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(event)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(event)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
