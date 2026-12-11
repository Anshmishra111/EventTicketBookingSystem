import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { loadConfig } from '../config/env';
import { createDatabase } from './database';
import { AuthRepository } from '../modules/auth/auth.repository';
import { dollarsToCents, EventsRepository } from '../modules/events/events.repository';

async function seed(): Promise<void> {
  const config = loadConfig();
  const db = createDatabase(config.databasePath);

  try {
    const authRepo = new AuthRepository(db);
    const eventsRepo = new EventsRepository(db);
    const nowIso = new Date().toISOString();

    const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@eventbooker.local';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

    if (!authRepo.findByEmail(adminEmail)) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      authRepo.create({
        id: crypto.randomUUID(),
        name: 'System Admin',
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      console.log(`Seeded admin account: ${adminEmail}`);
    } else {
      console.log(`Admin account already exists: ${adminEmail}`);
    }

    const demoEmail = process.env.SEED_USER_EMAIL ?? 'user@eventbooker.local';
    const demoPassword = process.env.SEED_USER_PASSWORD ?? 'User@12345';

    if (!authRepo.findByEmail(demoEmail)) {
      const passwordHash = await bcrypt.hash(demoPassword, 10);
      authRepo.create({
        id: crypto.randomUUID(),
        name: 'Demo Customer',
        email: demoEmail,
        passwordHash,
        role: 'USER',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      console.log(`Seeded user account: ${demoEmail}`);
    }

    const sampleEvents = [
      {
        eventCode: 'EVT-CONF-2027-01',
        name: 'Global TypeScript Summit',
        venue: 'Moscone Center, San Francisco',
        category: 'conference',
        dateTime: '2027-03-15T09:00:00.000Z',
        ticketPrice: 149.99,
        seatsAvailable: 250,
      },
      {
        eventCode: 'EVT-CONC-2027-02',
        name: 'Midnight Synthwave Live',
        venue: 'Madison Square Garden, New York',
        category: 'concert',
        dateTime: '2027-04-20T20:00:00.000Z',
        ticketPrice: 85.0,
        seatsAvailable: 500,
      },
      {
        eventCode: 'EVT-SPRT-2027-03',
        name: 'Championship Finals',
        venue: 'Wembley Stadium, London',
        category: 'sports',
        dateTime: '2027-05-10T18:30:00.000Z',
        ticketPrice: 120.5,
        seatsAvailable: 1000,
      },
      {
        eventCode: 'EVT-THTR-2027-04',
        name: 'Hamlet Modern Revival',
        venue: 'Royal National Theatre, London',
        category: 'theatre',
        dateTime: '2027-06-05T19:30:00.000Z',
        ticketPrice: 65.0,
        seatsAvailable: 180,
      },
    ];

    for (const item of sampleEvents) {
      if (!eventsRepo.findByEventCode(item.eventCode)) {
        eventsRepo.create({
          id: crypto.randomUUID(),
          eventCode: item.eventCode,
          name: item.name,
          venue: item.venue,
          category: item.category,
          dateTime: item.dateTime,
          ticketPriceCents: dollarsToCents(item.ticketPrice),
          seatsAvailable: item.seatsAvailable,
          nowIso,
        });
        console.log(`Seeded event: ${item.eventCode} - ${item.name}`);
      }
    }
  } finally {
    db.close();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
