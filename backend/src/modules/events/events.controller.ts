import type { Request, Response } from 'express';
import { EventsService } from './events.service';
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from './events.schema';

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = (req: Request, res: Response): void => {
    const event = this.service.createEvent(req.body as CreateEventInput);
    res.status(201).json({ event });
  };

  listUpcoming = (_req: Request, res: Response): void => {
    const events = this.service.listUpcomingEvents();
    res.status(200).json({ events });
  };

  getById = (req: Request, res: Response): void => {
    const event = this.service.getEventById(String(req.params.id));
    res.status(200).json({ event });
  };

  search = (_req: Request, res: Response): void => {
    const query = res.locals.validatedQuery as SearchEventsQuery;
    const events = this.service.searchEvents(query);
    res.status(200).json({ events });
  };

  update = (req: Request, res: Response): void => {
    const event = this.service.updateEvent(String(req.params.id), req.body as UpdateEventInput);
    res.status(200).json({ event });
  };

  remove = (req: Request, res: Response): void => {
    const result = this.service.deleteEvent(String(req.params.id));
    res.status(200).json(result);
  };

  addSeats = (req: Request, res: Response): void => {
    const event = this.service.addSeats(String(req.params.id), req.body as AddSeatsInput);
    res.status(200).json({ event });
  };
}
