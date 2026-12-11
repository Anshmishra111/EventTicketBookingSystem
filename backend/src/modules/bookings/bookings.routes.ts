import { Router, type RequestHandler } from 'express';
import { BookingsController } from './bookings.controller';

export function createBookingsRouter(
  controller: BookingsController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', controller.myBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
