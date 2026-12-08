'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatMoney } from '@/lib/format';
import type { Page } from '@/lib/api/types';

type Scope = 'upcoming' | 'past' | 'cancelled';
type Flight = {
  id: string;
  reference: string;
  status: string;
  totalMinor: number;
  currency: string;
  departureAt: string;
  legs: {
    flightNumber: string;
    origin: { iataCode: string; cityName: string };
    destination: { iataCode: string; cityName: string };
  }[];
};
type Hotel = {
  id: string;
  reference: string;
  status: string;
  totalMinor: number;
  currency: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guestCount: number;
};

export function MyBookings() {
  const [scope, setScope] = useState<Scope>('upcoming');
  const [kind, setKind] = useState<'all' | 'flights' | 'stays'>('all');
  const [flights, setFlights] = useState<Flight[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const query = { scope, page: 1, limit: 50 };
    Promise.all([
      api.get<Page<Flight>>('/flight-bookings', { query }),
      api.get<Page<Hotel>>('/hotel-bookings', { query }),
    ])
      .then(([flightPage, hotelPage]) => {
        if (active) {
          setError('');
          setFlights(flightPage.items ?? []);
          setHotels(hotelPage.items ?? []);
        }
      })
      .catch((reason) => {
        if (active) setError(errorMessage(reason));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [scope]);

  const rows = [
    ...(kind !== 'stays' ? flights.map((item) => ({ type: 'flight' as const, item, date: item.departureAt })) : []),
    ...(kind !== 'flights' ? hotels.map((item) => ({ type: 'hotel' as const, item, date: item.checkIn })) : []),
  ].sort((a, b) => (scope === 'upcoming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));

  return (
    <div className="shell bookings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR TRIPS</p>
          <h1>My bookings</h1>
          <p className="page-intro">Flights and stays, all in one place.</p>
        </div>
        <Link className="button button-primary" href="/checkout/flight/new">
          Book a flight <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <div className="booking-controls">
        <div className="segmented" role="tablist" aria-label="Booking status">
          {(['upcoming', 'past', 'cancelled'] as Scope[]).map((item) => (
            <button
              key={item}
              role="tab"
              aria-selected={scope === item}
              className={scope === item ? 'selected' : ''}
              onClick={() => setScope(item)}
            >
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
        <label className="filter-select">
          <span className="visually-hidden">Booking type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">All trips</option>
            <option value="flights">Flights</option>
            <option value="stays">Stays</option>
          </select>
        </label>
      </div>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <p className="small">Sign in using the project login before viewing your bookings.</p>
        </div>
      )}
      {busy ? (
        <div className="empty-state">
          <div className="spinner" />
          <p>Loading your bookings…</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-illustration">✳</div>
          <h2>No {scope} bookings here</h2>
          <p>When a trip is booked, it will show up in this list.</p>
          <Link className="text-button" href="/checkout/flight/new">
            Find your next trip →
          </Link>
        </div>
      ) : (
        <div className="booking-grid">
          {rows.map((row) =>
            row.type === 'flight' ? (
              <BookingCard key={`flight-${row.item.id}`} type="flight" item={row.item} />
            ) : (
              <BookingCard key={`hotel-${row.item.id}`} type="hotel" item={row.item} />
            ),
          )}
        </div>
      )}
    </div>
  );
}

function BookingCard({ type, item }: { type: 'flight'; item: Flight } | { type: 'hotel'; item: Hotel }) {
  const status = item.status.replaceAll('_', ' ');
  const title =
    type === 'flight'
      ? item.legs.map((leg) => `${leg.origin.iataCode} → ${leg.destination.iataCode}`).join(' · ')
      : item.hotelName;
  const date =
    type === 'flight' ? formatDate(item.departureAt) : `${formatDate(item.checkIn)} – ${formatDate(item.checkOut)}`;
  return (
    <article className="booking-card card">
      <div className="booking-card-top">
        <span className={`trip-icon ${type}`}>{type === 'flight' ? '↗' : '⌂'}</span>
        <span className={`status-pill status-${item.status}`}>{status}</span>
      </div>
      <p className="eyebrow">
        {type === 'flight' ? 'FLIGHT' : 'HOTEL STAY'} · {item.reference}
      </p>
      <h2>{title || (type === 'flight' ? 'Flight booking' : 'Hotel booking')}</h2>
      <p className="booking-date">{date}</p>
      <div className="summary-divider" />
      <div className="summary-line">
        <span>
          {type === 'flight'
            ? `${item.legs.length} flight${item.legs.length === 1 ? '' : 's'}`
            : `${item.guestCount} guest${item.guestCount === 1 ? '' : 's'}`}
        </span>
        <strong>{formatMoney(item.totalMinor, item.currency)}</strong>
      </div>
      <Link className="card-link" href={`/bookings/${type}/${item.id}`}>
        View details <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}
