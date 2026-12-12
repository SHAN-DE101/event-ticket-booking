import { prisma } from '../lib/prisma';

export class EventError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'EventError';
    this.statusCode = statusCode;
  }
}

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string | Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  startDate?: string;
  endDate?: string;
}

export async function createEvent(input: EventInput) {
  const existing = await prisma.event.findUnique({
    where: { eventCode: input.eventCode.trim() },
  });
  if (existing) {
    throw new EventError(`Event with code '${input.eventCode}' already exists`, 409);
  }

  if (!Number.isInteger(input.seatsAvailable) || input.seatsAvailable < 0) {
    throw new EventError('Seats available must be a non-negative whole number', 400);
  }

  if (typeof input.ticketPrice !== 'number' || Number.isNaN(input.ticketPrice) || input.ticketPrice < 0) {
    throw new EventError('Ticket price must be a non-negative number', 400);
  }

  const parsedDate = new Date(input.dateTime);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new EventError('Invalid event dateTime', 400);
  }

  return await prisma.event.create({
    data: {
      eventCode: input.eventCode.trim(),
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category.trim().toLowerCase(),
      dateTime: parsedDate,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
    },
  });
}

export async function listUpcomingEvents(now: Date = new Date()) {
  return await prisma.event.findMany({
    where: {
      dateTime: {
        gt: now,
      },
    },
    orderBy: {
      dateTime: 'asc',
    },
  });
}

export async function searchEvents(filters: EventSearchFilters) {
  const where: Record<string, unknown> = {};

  if (filters.name && filters.name.trim()) {
    where.name = { contains: filters.name.trim() };
  }

  if (filters.venue && filters.venue.trim()) {
    where.venue = { contains: filters.venue.trim() };
  }

  if (filters.category && filters.category.trim()) {
    where.category = filters.category.trim().toLowerCase();
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceFilter: { gte?: number; lte?: number } = {};
    if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
      priceFilter.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
      priceFilter.lte = filters.maxPrice;
    }
    where.ticketPrice = priceFilter;
  }

  if (filters.startDate || filters.endDate) {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      if (!Number.isNaN(start.getTime())) dateFilter.gte = start;
    }
    if (filters.endDate) {
      const end = new Date(filters.endDate);
      if (!Number.isNaN(end.getTime())) dateFilter.lte = end;
    }
    where.dateTime = dateFilter;
  }

  return await prisma.event.findMany({
    where,
    orderBy: {
      dateTime: 'asc',
    },
  });
}

export async function updateEvent(id: string, input: Partial<EventInput>) {
  const current = await prisma.event.findUnique({ where: { id } });
  if (!current) {
    throw new EventError('Event not found', 404);
  }

  if (input.eventCode && input.eventCode.trim() !== current.eventCode) {
    const conflict = await prisma.event.findUnique({
      where: { eventCode: input.eventCode.trim() },
    });
    if (conflict) {
      throw new EventError(`Event with code '${input.eventCode}' already exists`, 409);
    }
  }

  if (input.seatsAvailable !== undefined && (!Number.isInteger(input.seatsAvailable) || input.seatsAvailable < 0)) {
    throw new EventError('Seats available must be a non-negative whole number', 400);
  }

  if (input.ticketPrice !== undefined && (typeof input.ticketPrice !== 'number' || Number.isNaN(input.ticketPrice) || input.ticketPrice < 0)) {
    throw new EventError('Ticket price must be a non-negative number', 400);
  }

  const nextDateTime = input.dateTime ? new Date(input.dateTime) : current.dateTime;
  if (Number.isNaN(nextDateTime.getTime())) {
    throw new EventError('Invalid event dateTime', 400);
  }

  return await prisma.event.update({
    where: { id },
    data: {
      eventCode: input.eventCode ? input.eventCode.trim() : current.eventCode,
      name: input.name ? input.name.trim() : current.name,
      venue: input.venue ? input.venue.trim() : current.venue,
      category: input.category ? input.category.trim().toLowerCase() : current.category,
      dateTime: nextDateTime,
      ticketPrice: input.ticketPrice ?? current.ticketPrice,
      seatsAvailable: input.seatsAvailable ?? current.seatsAvailable,
    },
  });
}

export async function deleteEvent(id: string) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new EventError('Event not found', 404);
  }

  await prisma.booking.deleteMany({ where: { eventId: id } });
  return await prisma.event.delete({ where: { id } });
}

export async function addEventSeats(id: string, seats: number) {
  if (!Number.isInteger(seats) || seats < 1) {
    throw new EventError('Seats to add must be a whole number of at least 1', 400);
  }

  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new EventError('Event not found', 404);
  }

  return await prisma.event.update({
    where: { id },
    data: {
      seatsAvailable: {
        increment: seats,
      },
    },
  });
}
