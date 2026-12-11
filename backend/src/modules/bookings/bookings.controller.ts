import type { Request, Response } from 'express';
import { BookingsService } from './bookings.service';
import type { BookTicketsInput } from './bookings.schema';

export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  book = (req: Request, res: Response): void => {
    const result = this.service.bookTickets(
      req.user!.id,
      String(req.params.id),
      req.body as BookTicketsInput,
    );
    res.status(201).json(result);
  };

  myBookings = (req: Request, res: Response): void => {
    const bookings = this.service.getMyBookings(req.user!.id);
    res.status(200).json({ bookings });
  };

  cancel = (req: Request, res: Response): void => {
    const result = this.service.cancelBooking(req.user!.id, String(req.params.id));
    res.status(200).json(result);
  };
}
