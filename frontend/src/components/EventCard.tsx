import React, { useState } from 'react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onEdit?: (event: EventItem) => void;
  onDelete?: (eventId: string) => Promise<void>;
  onAddSeats?: (eventId: string, seats: number) => Promise<void>;
}

export function EventCard({
  event,
  isAdmin,
  onBook,
  onEdit,
  onDelete,
  onAddSeats,
}: EventCardProps) {
  const [ticketCount, setTicketCount] = useState(1);
  const [extraSeats, setExtraSeats] = useState(20);
  const [busy, setBusy] = useState(false);

  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const bookingDisabled = hasStarted || isSoldOut || busy;

  const buttonLabel = hasStarted
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : busy
        ? 'Booking...'
        : `Book (${(event.ticketPrice * ticketCount).toFixed(0)})`;

  const handleBook = async () => {
    setBusy(true);
    try {
      await onBook(event.id, ticketCount);
      setTicketCount(1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
        </div>

        <h3 className="text-lg font-semibold text-slate-900">{event.name}</h3>
        <p className="text-sm text-slate-600 mt-1">{event.venue}</p>
        <p className="text-xs text-slate-500 mt-1">
          {new Date(event.dateTime).toLocaleString()}
        </p>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div>
            <span className="text-base font-bold text-slate-900">${event.ticketPrice}</span>
            <span className="text-xs text-slate-500"> / ticket</span>
          </div>
          <span
            className={`text-xs font-medium px-2 py-1 rounded ${
              isSoldOut
                ? 'bg-red-50 text-red-700'
                : event.seatsAvailable <= 5
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {event.seatsAvailable} seats left
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={Math.max(1, event.seatsAvailable)}
            disabled={bookingDisabled}
            value={ticketCount}
            onChange={(e) => setTicketCount(Math.max(1, Number(e.target.value)))}
            aria-label={`Tickets for ${event.name}`}
            className="w-20 px-2.5 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
          />
          <button
            type="button"
            disabled={bookingDisabled}
            onClick={handleBook}
            className="flex-1 py-2 px-3 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {buttonLabel}
          </button>
        </div>

        {isAdmin && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onEdit?.(event)}
                className="flex-1 py-1.5 px-2.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Edit Event
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(event.id)}
                className="py-1.5 px-2.5 text-xs font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
              >
                Delete
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={extraSeats}
                onChange={(e) => setExtraSeats(Math.max(1, Number(e.target.value)))}
                className="w-20 px-2 py-1 border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={() => onAddSeats?.(event.id, extraSeats)}
                className="flex-1 py-1.5 px-2.5 text-xs font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-900 cursor-pointer"
              >
                + Add Seats
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
