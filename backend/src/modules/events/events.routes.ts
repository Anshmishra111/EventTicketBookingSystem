import { Router, type RequestHandler } from 'express';
import { validateBody, validateQuery } from '../../middleware/validate.middleware';
import { requireAdmin } from '../../middleware/auth.middleware';
import { EventsController } from './events.controller';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from './events.schema';

export interface EventsRouteHandlers {
  eventsController: EventsController;
  bookTicketsHandler: RequestHandler;
  bookTicketsValidator: RequestHandler;
}

export function createEventsRouter(
  handlers: EventsRouteHandlers,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  const { eventsController, bookTicketsHandler, bookTicketsValidator } = handlers;

  router.use(authenticate);

  // Register /search before /:id so "search" is never matched as an event ID
  router.get('/search', validateQuery(searchEventsSchema), eventsController.search);
  router.get('/', eventsController.listUpcoming);
  router.get('/:id', eventsController.getById);

  router.post('/', requireAdmin, validateBody(createEventSchema), eventsController.create);
  router.put('/:id', requireAdmin, validateBody(updateEventSchema), eventsController.update);
  router.delete('/:id', requireAdmin, eventsController.remove);
  router.post(
    '/:id/add-seats',
    requireAdmin,
    validateBody(addSeatsSchema),
    eventsController.addSeats,
  );

  router.post('/:id/book', bookTicketsValidator, bookTicketsHandler);

  return router;
}
