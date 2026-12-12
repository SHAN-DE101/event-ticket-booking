import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Event Ticket Booking API Integration', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = adminRes.body.token;

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@test.com',
      password: 'Password123!',
      role: 'USER',
    });
    userToken = userRes.body.token;

    const otherRes = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@test.com',
      password: 'Password123!',
      role: 'USER',
    });
    otherUserToken = otherRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects non-admin event creation and enforces unique eventCode', async () => {
    const forbidden = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        eventCode: 'CON-2027',
        name: 'Rock Night',
        venue: 'Stadium',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 1500,
        seatsAvailable: 100,
      });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-2027',
        name: 'Rock Night',
        venue: 'Stadium',
        category: 'concert',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 1500,
        seatsAvailable: 100,
      });
    expect(created.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CON-2027',
        name: 'Duplicate Code Event',
        venue: 'Hall',
        category: 'theatre',
        dateTime: new Date(Date.now() + 172800000).toISOString(),
        ticketPrice: 500,
        seatsAvailable: 50,
      });
    expect(duplicate.status).toBe(409);
  });

  it('supports search, seat addition, booking, my-bookings, and owner cancellation', async () => {
    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SPT-101',
        name: 'City Derby',
        venue: 'Arena',
        category: 'sports',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 800,
        seatsAvailable: 10,
      });

    const eventId = eventRes.body.id;

    const searchRes = await request(app)
      .get('/api/events/search?category=sports&minPrice=500&maxPrice=1000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body).toHaveLength(1);

    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.seatsAvailable).toBe(15);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.totalPrice).toBe(2400);

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body).toHaveLength(1);

    const otherCancel = await request(app)
      .post(`/api/bookings/${bookRes.body.id}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherCancel.status).toBe(403);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookRes.body.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('CANCELLED');
  });
});
