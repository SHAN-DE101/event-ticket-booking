import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthView } from './components/AuthView';
import { EventCard } from './components/EventCard';
import { AdminEventModal } from './components/AdminEventModal';
import type { EventFormData } from './components/AdminEventModal';
import type { BookingItem, EventItem } from './types';

function BookingPortal() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<'events' | 'bookings'>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [nameFilter, setNameFilter] = useState('');
  const [venueFilter, setVenueFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  const showSuccess = (text: string) => setBanner({ type: 'success', text });
  const showError = (err: unknown, fallback: string) => {
    const msg =
      (err as { response?: { data?: { error?: string } } })?.response?.data?.error || fallback;
    setBanner({ type: 'error', text: msg });
  };

  const fetchEvents = useCallback(async () => {
    const hasFilter =
      nameFilter || venueFilter || categoryFilter || minPrice || maxPrice || startDate || endDate;
    if (!hasFilter) {
      const res = await api.get('/events');
      setEvents(res.data);
      return;
    }

    const params = new URLSearchParams();
    if (nameFilter) params.set('name', nameFilter);
    if (venueFilter) params.set('venue', venueFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (startDate) params.set('startDate', new Date(startDate).toISOString());
    if (endDate) params.set('endDate', new Date(endDate).toISOString());

    const res = await api.get(`/events/search?${params.toString()}`);
    setEvents(res.data);
  }, [nameFilter, venueFilter, categoryFilter, minPrice, maxPrice, startDate, endDate]);

  const fetchBookings = useCallback(async () => {
    const res = await api.get('/bookings/me');
    setBookings(res.data);
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchEvents().catch((err) => showError(err, 'Failed to load events'));
    fetchBookings().catch(() => {});
  }, [user, fetchEvents, fetchBookings]);

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4">
        <div className="max-w-md mx-auto text-center mb-6">
          <h1 className="text-3xl font-bold text-slate-900">TicketPulse</h1>
          <p className="text-sm text-slate-600 mt-1">Event Discovery & Instant Seat Reservation</p>
        </div>
        <AuthView />
      </div>
    );
  }

  const handleBook = async (eventId: string, tickets: number) => {
    try {
      await api.post(`/events/${eventId}/book`, { tickets });
      showSuccess(`Booked ${tickets} ticket(s) successfully.`);
      await Promise.all([fetchEvents(), fetchBookings()]);
    } catch (err) {
      showError(err, 'Booking failed');
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await api.post(`/bookings/${bookingId}/cancel`);
      showSuccess('Booking cancelled and seats returned.');
      await Promise.all([fetchBookings(), fetchEvents()]);
    } catch (err) {
      showError(err, 'Could not cancel booking');
    }
  };

  const handleSaveEvent = async (data: EventFormData, id?: string) => {
    try {
      if (id) {
        await api.put(`/events/${id}`, data);
        showSuccess('Event updated.');
      } else {
        await api.post('/events', data);
        showSuccess('Event created.');
      }
      await fetchEvents();
    } catch (err) {
      showError(err, 'Failed to save event');
      throw err;
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      await api.delete(`/events/${eventId}`);
      showSuccess('Event deleted.');
      await Promise.all([fetchEvents(), fetchBookings()]);
    } catch (err) {
      showError(err, 'Failed to delete event');
    }
  };

  const handleAddSeats = async (eventId: string, seats: number) => {
    try {
      await api.post(`/events/${eventId}/add-seats`, { seats });
      showSuccess(`Added ${seats} seats.`);
      await fetchEvents();
    } catch (err) {
      showError(err, 'Failed to add seats');
    }
  };

  const clearFilters = () => {
    setNameFilter('');
    setVenueFilter('');
    setCategoryFilter('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <span className="text-xl font-bold tracking-tight text-indigo-600">TicketPulse</span>
            <nav className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('events')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  tab === 'events'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Upcoming Events
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('bookings');
                  fetchBookings();
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  tab === 'bookings'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                My Bookings ({bookings.length})
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                + New Event
              </button>
            )}
            <span className="text-xs text-slate-600">
              {user.name} <strong className="uppercase text-indigo-700">({user.role})</strong>
            </span>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {banner && (
          <div
            className={`mb-6 p-3.5 rounded-lg text-sm flex items-center justify-between border ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {tab === 'events' ? (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-4 mb-6 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="Search by event name..."
                  value={nameFilter}
                  onChange={(e) => setNameFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  placeholder="Filter by venue..."
                  value={venueFilter}
                  onChange={(e) => setVenueFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">All Categories</option>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Min $"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-1/2 px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Max $"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="w-1/2 px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>
            </section>

            {events.length === 0 ? (
              <div className="text-center py-14 bg-white border border-slate-200 rounded-xl text-slate-500 text-sm">
                No matching events found.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isAdmin={user.role === 'ADMIN'}
                    onBook={handleBook}
                    onEdit={(ev) => {
                      setEditingEvent(ev);
                      setModalOpen(true);
                    }}
                    onDelete={handleDeleteEvent}
                    onAddSeats={handleAddSeats}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">My Bookings</h2>
            {bookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                You have no bookings yet.
              </div>
            ) : (
              bookings.map((b) => {
                const canCancel =
                  b.status === 'CONFIRMED' && new Date(b.event.dateTime) > new Date();
                return (
                  <div
                    key={b.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{b.event.name}</h3>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                            b.status === 'CONFIRMED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-1">
                        {b.event.venue} • Event Time: {new Date(b.event.dateTime).toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Tickets: <strong>{b.tickets}</strong> • Total Paid:{' '}
                        <strong>${b.totalPrice.toFixed(2)}</strong> • Booked:{' '}
                        {new Date(b.bookedAt).toLocaleString()}
                      </p>
                    </div>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b.id)}
                        className="px-4 py-2 text-sm font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </section>
        )}
      </main>

      <AdminEventModal
        open={modalOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BookingPortal />
    </AuthProvider>
  );
}
