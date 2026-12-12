import fs from 'fs';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { prisma } from './lib/prisma';
import { requireAuth, requireAdmin, signToken } from './middleware/auth';
import {
  createEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
  addEventSeats,
  EventError,
} from './services/eventService';
import { bookTickets, cancelBooking, BookingError } from './services/bookingService';

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Auth endpoints
app.post('/api/auth/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name, role } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ error: 'Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const assignedRole = role === 'ADMIN' ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        password: hashedPassword,
        name: String(name).trim(),
        role: assignedRole,
      },
    });

    const token = signToken({ userId: user.id, email: user.email, role: user.role as 'USER' | 'ADMIN' });
    return res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/auth/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(String(password), user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken({ userId: user.id, email: user.email, role: user.role as 'USER' | 'ADMIN' });
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Event endpoints
app.post('/api/events', requireAuth, requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await createEvent({
      eventCode: req.body.eventCode,
      name: req.body.name,
      venue: req.body.venue,
      category: req.body.category,
      dateTime: req.body.dateTime,
      ticketPrice: Number(req.body.ticketPrice),
      seatsAvailable: Number(req.body.seatsAvailable),
    });
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/events', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const events = await listUpcomingEvents();
    return res.json(events);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/events/search', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const results = await searchEvents({
      name: req.query.name as string | undefined,
      venue: req.query.venue as string | undefined,
      category: req.query.category as string | undefined,
      minPrice: req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
    });
    return res.json(results);
  } catch (err) {
    return next(err);
  }
});

app.put('/api/events/:id', requireAuth, requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await updateEvent(String(req.params.id), {
      ...(req.body.eventCode !== undefined ? { eventCode: req.body.eventCode } : {}),
      ...(req.body.name !== undefined ? { name: req.body.name } : {}),
      ...(req.body.venue !== undefined ? { venue: req.body.venue } : {}),
      ...(req.body.category !== undefined ? { category: req.body.category } : {}),
      ...(req.body.dateTime !== undefined ? { dateTime: req.body.dateTime } : {}),
      ...(req.body.ticketPrice !== undefined ? { ticketPrice: Number(req.body.ticketPrice) } : {}),
      ...(req.body.seatsAvailable !== undefined ? { seatsAvailable: Number(req.body.seatsAvailable) } : {}),
    });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/events/:id', requireAuth, requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteEvent(String(req.params.id));
    return res.status(200).json({ message: 'Event deleted successfully' });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/events/:id/add-seats', requireAuth, requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await addEventSeats(String(req.params.id), Number(req.body.seats));
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

// Booking endpoints
app.post('/api/events/:id/book', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await bookTickets(req.user!.userId, String(req.params.id), Number(req.body.tickets));
    return res.status(201).json(booking);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/bookings/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
    return res.json(bookings);
  } catch (err) {
    return next(err);
  }
});

app.post('/api/bookings/:id/cancel', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cancelled = await cancelBooking(req.user!.userId, String(req.params.id));
    return res.json(cancelled);
  } catch (err) {
    return next(err);
  }
});

// Serve built React SPA if frontend/dist exists (single-origin local deployment)
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Centralized error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof BookingError || err instanceof EventError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});
