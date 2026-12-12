import { prisma } from '../src/lib/prisma';
import { bookTickets, cancelBooking } from '../src/services/bookingService';

describe('Booking & cancellation business rules', () => {
  let userAId: string;
  let userBId: string;
  let upcomingEventId: string;
  let pastEventId: string;

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const userA = await prisma.user.create({
      data: {
        email: 'alice@example.com',
        password: 'hashed-password',
        name: 'Alice',
        role: 'USER',
      },
    });

    const userB = await prisma.user.create({
      data: {
        email: 'bob@example.com',
        password: 'hashed-password',
        name: 'Bob',
        role: 'USER',
      },
    });

    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const upcomingEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-LIVE-101',
        name: 'Tech Summit',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 500,
        seatsAvailable: 4,
      },
    });

    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-PAST-001',
        name: 'Past Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: pastDate,
        ticketPrice: 1000,
        seatsAvailable: 20,
      },
    });

    userAId = userA.id;
    userBId = userB.id;
    upcomingEventId = upcomingEvent.id;
    pastEventId = pastEvent.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('books tickets, calculates totalPrice, and decrements seatsAvailable', async () => {
    const booking = await bookTickets(userAId, upcomingEventId, 2);

    expect(booking.status).toBe('CONFIRMED');
    expect(booking.tickets).toBe(2);
    expect(booking.totalPrice).toBe(1000);

    const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(updatedEvent?.seatsAvailable).toBe(2);
  });

  it('rejects non-positive or non-integer ticket counts without changing seats', async () => {
    await expect(bookTickets(userAId, upcomingEventId, 0)).rejects.toThrow(/whole number/i);
    await expect(bookTickets(userAId, upcomingEventId, -1)).rejects.toThrow(/whole number/i);
    await expect(bookTickets(userAId, upcomingEventId, 1.5)).rejects.toThrow(/whole number/i);

    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(4);
  });

  it('rejects booking when requested tickets exceed available seats', async () => {
    await expect(bookTickets(userAId, upcomingEventId, 5)).rejects.toThrow(/seats/i);

    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(4);
  });

  it('rejects booking for an event whose date and time have already passed', async () => {
    await expect(bookTickets(userAId, pastEventId, 1)).rejects.toThrow(/started|passed/i);
  });

  it('allows the booking owner to cancel before event start and restores seats', async () => {
    const booking = await bookTickets(userAId, upcomingEventId, 3);
    const cancelled = await cancelBooking(userAId, booking.id);

    expect(cancelled.status).toBe('CANCELLED');

    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(4);
  });

  it('prevents another user from cancelling or cancelling an already cancelled booking', async () => {
    const booking = await bookTickets(userAId, upcomingEventId, 1);

    await expect(cancelBooking(userBId, booking.id)).rejects.toThrow(/only the user/i);

    await cancelBooking(userAId, booking.id);
    await expect(cancelBooking(userAId, booking.id)).rejects.toThrow(/already been cancelled/i);
  });
});
