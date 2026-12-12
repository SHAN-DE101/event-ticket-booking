import { prisma } from '../lib/prisma';

export class BookingError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'BookingError';
    this.statusCode = statusCode;
  }
}

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number,
  now: Date = new Date()
) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new BookingError('Ticket count must be a whole number of at least 1', 400);
  }

  return await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BookingError('User not found', 404);
    }

    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new BookingError('Event not found', 404);
    }

    if (new Date(event.dateTime) <= now) {
      throw new BookingError('Cannot book tickets for an event that has already started or passed', 400);
    }

    if (tickets > event.seatsAvailable) {
      throw new BookingError('Requested tickets exceed available seats', 400);
    }

    await tx.event.update({
      where: { id: eventId },
      data: {
        seatsAvailable: {
          decrement: tickets,
        },
      },
    });

    return await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: Number((event.ticketPrice * tickets).toFixed(2)),
        status: 'CONFIRMED',
      },
    });
  });
}

export async function cancelBooking(
  userId: string,
  bookingId: string,
  now: Date = new Date()
) {
  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!booking) {
      throw new BookingError('Booking not found', 404);
    }

    if (booking.userId !== userId) {
      throw new BookingError('Only the user who made the booking can cancel it', 403);
    }

    if (booking.status === 'CANCELLED') {
      throw new BookingError('Booking has already been cancelled', 400);
    }

    if (new Date(booking.event.dateTime) <= now) {
      throw new BookingError('Cannot cancel a booking after the event has started', 400);
    }

    await tx.event.update({
      where: { id: booking.eventId },
      data: {
        seatsAvailable: {
          increment: booking.tickets,
        },
      },
    });

    return await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
      },
    });
  });
}
