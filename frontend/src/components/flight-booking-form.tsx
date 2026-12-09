'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { formatMoney, formatDateTime } from '@/lib/format';

type Passenger = {
  type: 'adult' | 'child' | 'infant';
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  nationality: string;
  passportNumber: string;
  extraBags: number;
};
type Quote = {
  currency: string;
  seatCount: number;
  totalMinor: number;
  legs: {
    flightNumber: string;
    origin: { iataCode: string; cityName: string; timezone: string };
    destination: { iataCode: string; cityName: string; timezone: string };
    departureAt: string;
    arrivalAt: string;
    cabinClass: string;
    fareMinor: number;
    baggageMinor: number;
  }[];
};

const blankPassenger = (): Passenger => ({
  type: 'adult',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  nationality: '',
  passportNumber: '',
  extraBags: 0,
});

export function FlightBookingForm() {
  const router = useRouter();
  const params = useSearchParams();
  const ids = [
    params.get('outbound') ?? params.get('flightId'),
    params.get('inbound') ?? params.get('returnFlightId'),
  ].filter((id): id is string => !!id);
  const cabins = [
    params.get('outboundCabin') ?? params.get('cabinClass'),
    params.get('inboundCabin') ?? params.get('returnCabinClass'),
  ].filter((item): item is string => !!item);
  const [legs, setLegs] = useState(() =>
    ids.map((flightId, index) => ({ flightId, cabinClass: cabins[index] || cabins[0] || 'Economy' })),
  );
  const [passengers, setPassengers] = useState<Passenger[]>(() => {
    const counts: Array<[Passenger['type'], number]> = [
      ['adult', Number(params.get('adults') ?? 1)],
      ['child', Number(params.get('children') ?? 0)],
      ['infant', Number(params.get('infants') ?? 0)],
    ];
    const initial = counts.flatMap(([type, count]) =>
      Array.from({ length: Math.min(Math.max(count || 0, 0), 9) }, () => ({ ...blankPassenger(), type })),
    );
    return initial.length ? initial.slice(0, 9) : [blankPassenger()];
  });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updatePassenger(index: number, key: keyof Passenger, value: string | number) {
    setPassengers((all) => all.map((person, i) => (i === index ? { ...person, [key]: value } : person)));
  }

  async function getQuote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const adults = passengers.filter((person) => person.type === 'adult').length;
    const infants = passengers.filter((person) => person.type === 'infant').length;
    if (!adults || infants > adults) {
      setError('Include at least one adult, and no more than one infant per adult.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api.post<Quote>('/flight-bookings', { legs, passengers });
      setQuote(result);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function holdSeats() {
    setBusy(true);
    setError('');
    try {
      const booking = await api.post<{ id: string }>('/flight-bookings/hold', { legs, passengers });
      router.push(`/checkout/flight/${booking.id}`);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell narrow-page">
      <Link className="back-link" href="/flights">
        ← Flight search
      </Link>
      <p className="eyebrow">FLIGHT BOOKING · FLT-19 / FLT-21</p>
      <h1>Passenger details</h1>
      <p className="page-intro">
        Enter each traveller exactly as shown on their passport. Your booking is checked and priced by the server before
        seats are held.
      </p>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {!legs.length && <div className="alert alert-info">Select a flight in flight search to start a booking.</div>}
      <form className="form-stack" onSubmit={getQuote}>
        <section className="card form-card">
          <div className="section-head">
            <div>
              <p className="eyebrow">YOUR FLIGHT</p>
              <h2>Selected itinerary</h2>
            </div>
          </div>
          {!legs.length && (
            <p className="muted">
              No flight selected.{' '}
              <Link href="/flights" className="text-button">
                Search flights →
              </Link>
            </p>
          )}
          {legs.map((leg, index) => (
            <div className="leg-row" key={`${leg.flightId}-${index}`}>
              <div className="leg-index">{index + 1}</div>
              <div className="field grow">
                <label htmlFor={`flight-${index}`}>Flight ID</label>
                <input id={`flight-${index}`} value={leg.flightId} readOnly required />
              </div>
              <div className="field cabin-field">
                <label htmlFor={`cabin-${index}`}>Cabin</label>
                <select
                  id={`cabin-${index}`}
                  value={leg.cabinClass}
                  onChange={(e) =>
                    setLegs((all) =>
                      all.map((item, i) => (i === index ? { ...item, cabinClass: e.target.value } : item)),
                    )
                  }
                >
                  <option>Economy</option>
                  <option>Premium Economy</option>
                  <option>Business</option>
                  <option>First</option>
                </select>
              </div>
              {index > 0 && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Remove return flight"
                  onClick={() => setLegs((all) => all.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {legs.length === 1 && (
            <button
              className="text-button"
              type="button"
              onClick={() => setLegs((all) => [...all, { flightId: '', cabinClass: all[0].cabinClass }])}
            >
              + Add return flight
            </button>
          )}
        </section>

        <section className="card form-card">
          <div className="section-head">
            <div>
              <p className="eyebrow">TRAVELLERS</p>
              <h2>Passenger information</h2>
            </div>
            <span className="muted">Up to 9 people</span>
          </div>
          {passengers.map((person, index) => (
            <fieldset className="passenger-block" key={index}>
              <legend>Passenger {index + 1}</legend>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor={`type-${index}`}>Passenger type</label>
                  <select
                    id={`type-${index}`}
                    value={person.type}
                    onChange={(e) => updatePassenger(index, 'type', e.target.value)}
                  >
                    <option value="adult">Adult</option>
                    <option value="child">Child (2–11)</option>
                    <option value="infant">Infant (under 2)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`dob-${index}`}>Date of birth</label>
                  <input
                    id={`dob-${index}`}
                    type="date"
                    value={person.dateOfBirth}
                    required
                    onChange={(e) => updatePassenger(index, 'dateOfBirth', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`first-${index}`}>First name</label>
                  <input
                    id={`first-${index}`}
                    autoComplete="given-name"
                    value={person.firstName}
                    required
                    maxLength={60}
                    onChange={(e) => updatePassenger(index, 'firstName', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`last-${index}`}>Last name</label>
                  <input
                    id={`last-${index}`}
                    autoComplete="family-name"
                    value={person.lastName}
                    required
                    maxLength={60}
                    onChange={(e) => updatePassenger(index, 'lastName', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`nationality-${index}`}>Nationality (ISO country code)</label>
                  <input
                    id={`nationality-${index}`}
                    value={person.nationality}
                    required
                    minLength={2}
                    maxLength={2}
                    pattern="[A-Za-z]{2}"
                    placeholder="EG"
                    onChange={(e) => updatePassenger(index, 'nationality', e.target.value.toUpperCase())}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`passport-${index}`}>Passport number</label>
                  <input
                    id={`passport-${index}`}
                    value={person.passportNumber}
                    required
                    minLength={5}
                    maxLength={20}
                    pattern="[A-Za-z0-9]{5,20}"
                    onChange={(e) => updatePassenger(index, 'passportNumber', e.target.value.toUpperCase())}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`bags-${index}`}>Extra bags</label>
                  <input
                    id={`bags-${index}`}
                    type="number"
                    min="0"
                    step="1"
                    value={person.extraBags}
                    onChange={(e) => updatePassenger(index, 'extraBags', Number(e.target.value))}
                  />
                  <small>Beyond the included allowance; airline limits apply.</small>
                </div>
              </div>
              {passengers.length > 1 && (
                <button
                  className="text-button remove-link"
                  type="button"
                  onClick={() => setPassengers((all) => all.filter((_, i) => i !== index))}
                >
                  Remove passenger
                </button>
              )}
            </fieldset>
          ))}
          {passengers.length < 9 && (
            <button
              type="button"
              className="text-button"
              onClick={() => setPassengers((all) => [...all, blankPassenger()])}
            >
              + Add another passenger
            </button>
          )}
        </section>

        {!quote && (
          <button className="button button-primary" type="submit" disabled={busy || !legs.length}>
            {busy ? 'Checking fares…' : 'Review booking summary'}
          </button>
        )}
      </form>
      {quote && (
        <section className="card quote-card">
          <div>
            <p className="eyebrow">BOOKING SUMMARY · FLT-21</p>
            <h2>Ready to hold your seats?</h2>
          </div>
          <div className="quote-legs">
            {quote.legs.map((leg, index) => (
              <div className="quote-leg" key={`${leg.flightNumber}-${index}`}>
                <strong>
                  {leg.origin.iataCode} <span>→</span> {leg.destination.iataCode}
                </strong>
                <span>
                  {leg.flightNumber} · {leg.cabinClass}
                </span>
                <span>{formatDateTime(leg.departureAt, leg.origin.timezone)}</span>
                <span>
                  Fare {formatMoney(leg.fareMinor, quote.currency)} · bags{' '}
                  {formatMoney(leg.baggageMinor, quote.currency)}
                </span>
              </div>
            ))}
          </div>
          <div className="summary-line quote-total">
            <span>{quote.seatCount} seats</span>
            <strong>{formatMoney(quote.totalMinor, quote.currency)}</strong>
          </div>
          <p className="muted small">The server calculated this quote. It may be recalculated when seats are held.</p>
          <button className="button button-primary" type="button" disabled={busy} onClick={holdSeats}>
            {busy ? 'Holding seats…' : 'Hold seats for 10 minutes'}
          </button>
        </section>
      )}
    </div>
  );
}
