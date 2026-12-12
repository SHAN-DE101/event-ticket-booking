import { bookTickets } from '../src/services/bookingService';

describe('Booking business rules (TDD)', () => {
  it('rejects booking when requested tickets exceed available seats', async () => {
    await expect(
      bookTickets('user-1', 'event-limited', 5)
    ).rejects.toThrow(/seats/i);
  });

  it('rejects booking for an event whose date and time have already passed', async () => {
    await expect(
      bookTickets('user-1', 'event-past', 1)
    ).rejects.toThrow(/past|started/i);
  });
});
