import { z } from 'zod';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeDateTimeInput(value: string, endOfDayIfDateOnly = false): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix = endOfDayIfDateOnly ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const parsed = new Date(`${trimmed}${suffix}`);
    if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(trimmed)) {
      return null;
    }
    return parsed.toISOString();
  }

  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return new Date(timestamp).toISOString();
}

const isoDateTimeField = z
  .string({ required_error: 'dateTime is required' })
  .trim()
  .refine((val) => normalizeDateTimeInput(val) !== null, {
    message: 'dateTime must be a valid ISO-8601 date or date-time string',
  });

const optionalPriceQueryField = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  return Number(val);
}, z.number({ invalid_type_error: 'Price must be a valid number' }).finite().min(0, 'Price must be at least 0').optional());

export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'eventCode is required' })
    .trim()
    .min(1, 'eventCode cannot be empty')
    .max(64, 'eventCode must be at most 64 characters'),
  name: z
    .string({ required_error: 'name is required' })
    .trim()
    .min(1, 'name cannot be empty')
    .max(200, 'name must be at most 200 characters'),
  venue: z
    .string({ required_error: 'venue is required' })
    .trim()
    .min(1, 'venue cannot be empty')
    .max(200, 'venue must be at most 200 characters'),
  category: z
    .string({ required_error: 'category is required' })
    .trim()
    .min(1, 'category cannot be empty')
    .max(64, 'category must be at most 64 characters'),
  dateTime: isoDateTimeField,
  ticketPrice: z
    .number({ required_error: 'ticketPrice is required', invalid_type_error: 'ticketPrice must be a number' })
    .finite('ticketPrice must be finite')
    .min(0, 'ticketPrice cannot be negative'),
  seatsAvailable: z
    .number({ required_error: 'seatsAvailable is required', invalid_type_error: 'seatsAvailable must be a number' })
    .int('seatsAvailable must be a whole number')
    .min(0, 'seatsAvailable cannot be negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'seats is required', invalid_type_error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1'),
});

export const searchEventsSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    startDate: z
      .string()
      .trim()
      .refine((val) => normalizeDateTimeInput(val, false) !== null, {
        message: 'startDate must be a valid ISO date or date-time',
      })
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine((val) => normalizeDateTimeInput(val, true) !== null, {
        message: 'endDate must be a valid ISO date or date-time',
      })
      .optional(),
    minPrice: optionalPriceQueryField,
    maxPrice: optionalPriceQueryField,
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate) {
      const start = normalizeDateTimeInput(data.startDate, false)!;
      const end = normalizeDateTimeInput(data.endDate, true)!;
      if (start > end) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: 'startDate cannot be after endDate',
        });
      }
    }

    if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
