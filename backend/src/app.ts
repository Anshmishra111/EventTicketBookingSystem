import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { loadConfig, type AppConfig } from './config/env';
import { createDatabase, type DbClient } from './db/database';
import { createAuthenticateMiddleware } from './middleware/auth.middleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { validateBody } from './middleware/validate.middleware';
import { AuthController } from './modules/auth/auth.controller';
import { AuthRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { BookingsController } from './modules/bookings/bookings.controller';
import { BookingsRepository } from './modules/bookings/bookings.repository';
import { createBookingsRouter } from './modules/bookings/bookings.routes';
import { bookTicketsSchema } from './modules/bookings/bookings.schema';
import { BookingsService } from './modules/bookings/bookings.service';
import { EventsController } from './modules/events/events.controller';
import { EventsRepository } from './modules/events/events.repository';
import { createEventsRouter } from './modules/events/events.routes';
import { EventsService } from './modules/events/events.service';

export interface CreateAppOptions extends Partial<AppConfig> {
  bcryptRounds?: number;
  now?: () => Date;
}

export interface AppContext {
  app: Express;
  db: DbClient;
  config: AppConfig;
  authRepo: AuthRepository;
  close: () => void;
}

export function createApp(options: CreateAppOptions = {}): AppContext {
  const config = loadConfig(options);
  const db = createDatabase(config.databasePath);
  const now = options.now ?? (() => new Date());

  const authRepo = new AuthRepository(db);
  const eventsRepo = new EventsRepository(db);
  const bookingsRepo = new BookingsRepository(db);

  const authService = new AuthService(authRepo, {
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    adminRegistrationSecret: config.adminRegistrationSecret,
    bcryptRounds: options.bcryptRounds ?? (config.nodeEnv === 'test' ? 4 : 10),
    now,
  });
  const eventsService = new EventsService(eventsRepo, now);
  const bookingsService = new BookingsService(db, bookingsRepo, eventsRepo, now);

  const authController = new AuthController(authService);
  const eventsController = new EventsController(eventsService);
  const bookingsController = new BookingsController(bookingsService);

  const authenticate = createAuthenticateMiddleware(config.jwtSecret, authRepo);

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'Event Ticket Booking System API',
      status: 'running',
      health: '/health',
      endpoints: {
        auth: '/api/auth',
        events: '/api/events',
        bookings: '/api/bookings',
      },
    });
  });

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.get('/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.status(200).json({ status: 'ok', database: 'connected' });
  });

  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use(
    '/api/events',
    createEventsRouter(
      {
        eventsController,
        bookTicketsValidator: validateBody(bookTicketsSchema),
        bookTicketsHandler: bookingsController.book,
      },
      authenticate,
    ),
  );
  app.use('/api/bookings', createBookingsRouter(bookingsController, authenticate));

  app.use(notFoundHandler);
  app.use(errorHandler);

  let closed = false;

  return {
    app,
    db,
    config,
    authRepo,
    close: () => {
      if (!closed) {
        closed = true;
        db.close();
      }
    },
  };
}
