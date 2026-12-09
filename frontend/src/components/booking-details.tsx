'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useConfirm } from '@/components/ui';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';

type RefundPreview = {
  refundMinor: number;
  currency: string;
  refundPercent?: number;
  reason?: string;
  tiers?: { minDays: number; refundPercent: number }[];
};
type Refund = { id: string; amountMinor: number; status: 'Pending' | 'Refunded' | 'Failed'; reason?: string };
type Booking = {
  id: string;
  reference: string;
  status: string;
  totalMinor: number;
  currency: string;
  payment?: { status: string; refunds?: Refund[] } | null;
  legs?: {
    flightNumber: string;
    airlineName: string;
    origin: { iataCode: string; name: string; cityName: string; timezone: string };
    destination: { iataCode: string; name: string; cityName: string; timezone: string };
    departureAt: string;
    arrivalAt: string;
    cabinClass: string;
    fareMinor: number;
    baggageMinor: number;
  }[];
  passengers?: { firstName: string; lastName: string; type: string; ticketNumber?: string; extraBags: number }[];
  hotelName?: string;
  checkIn?: string;
  checkOut?: string;
  checkInTime?: string;
  checkOutTime?: string;
  nights?: number;
  guestCount?: number;
  rooms?: { roomLabel: string; roomType: string; adults: number; childrenAges: number[]; totalMinor: number }[];
  cancellation?: { refundMinor: number };
};

export function BookingDetails({
  bookingType,
  bookingId,
  confirmation = false,
}: {
  bookingType: 'flight' | 'hotel';
  bookingId: string;
  confirmation?: boolean;
}) {
  const confirm = useConfirm();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [busy, setBusy] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    const result = await api.get<Booking>(`/${bookingType}-bookings/${bookingId}`);
    setBooking(result);
  }

  useEffect(() => {
    let active = true;
    api
      .get<Booking>(`/${bookingType}-bookings/${bookingId}`)
      .then((result) => {
        if (active) setBooking(result);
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
  }, [bookingId, bookingType]);

  async function showCancellationPreview() {
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      setPreview(await api.get<RefundPreview>(`/${bookingType}-bookings/${bookingId}/cancellation-preview`));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setActionBusy(false);
    }
  }

  async function cancelBooking() {
    if (
      !(await confirm({
        title: 'Cancel this booking?',
        description: 'The refund shown above will be processed under the booking policy.',
        confirmLabel: 'Cancel booking',
        tone: 'danger',
      }))
    )
      return;
    setActionBusy(true);
    setError('');
    try {
      await api.post(`/${bookingType}-bookings/${bookingId}/cancel`, {});
      setNotice('Booking cancelled. Refund processing status is shown below.');
      setPreview(null);
      await refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setActionBusy(false);
    }
  }

  if (busy)
    return (
      <div className="shell narrow-page">
        <div className="empty-state">
          <div className="spinner" />
          <p>Loading booking…</p>
        </div>
      </div>
    );
  if (error && !booking)
    return (
      <div className="shell narrow-page">
        <div className="alert alert-error">{error}</div>
        <Link className="text-button" href="/bookings">
          ← Return to My bookings
        </Link>
      </div>
    );
  if (!booking) return null;

  return (
    <div className="shell details-page">
      <Link className="back-link" href="/bookings">
        ← My bookings
      </Link>
      {confirmation && (
        <div className="confirmation-banner">
          <span className="success-icon small-icon">✓</span>
          <div>
            <strong>{booking.status === 'confirmed' ? 'Booking confirmed' : 'Booking details'}</strong>
            <p>Your reference is ready. Keep it for your trip.</p>
          </div>
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}
      <div className="page-heading details-heading">
        <div>
          <p className="eyebrow">{bookingType === 'flight' ? 'FLIGHT BOOKING' : 'HOTEL RESERVATION'}</p>
          <h1>{bookingType === 'flight' ? 'Your itinerary' : booking.hotelName}</h1>
          <p className="page-intro">
            Reference <strong>{booking.reference}</strong> ·{' '}
            <span className={`status-pill status-${booking.status}`}>{booking.status.replaceAll('_', ' ')}</span>
          </p>
        </div>
        {bookingType === 'flight' && (
          <button
            className="button button-secondary"
            onClick={() =>
              api
                .download(`/flight-bookings/${bookingId}/e-ticket`, `e-ticket-${booking.reference}.pdf`)
                .catch((reason) => setError(errorMessage(reason)))
            }
          >
            ↓ Download e-ticket
          </button>
        )}
      </div>
      <div className="details-grid">
        <section className="card detail-card">
          <p className="eyebrow">TRIP DETAILS</p>
          {bookingType === 'flight' ? (
            <div className="detail-list">
              {booking.legs?.map((leg, index) => (
                <div className="flight-detail" key={index}>
                  <div className="detail-leg-header">
                    <span>
                      LEG {index + 1} · {leg.flightNumber}
                    </span>
                    <span>{leg.cabinClass}</span>
                  </div>
                  <div className="route-points">
                    <div>
                      <strong>{leg.origin.iataCode}</strong>
                      <span>{leg.origin.cityName}</span>
                      <small>{formatDateTime(leg.departureAt, leg.origin.timezone)}</small>
                    </div>
                    <div className="route-line">────────→</div>
                    <div>
                      <strong>{leg.destination.iataCode}</strong>
                      <span>{leg.destination.cityName}</span>
                      <small>{formatDateTime(leg.arrivalAt, leg.destination.timezone)}</small>
                    </div>
                  </div>
                  <p className="muted">{leg.airlineName}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="hotel-stay">
              <span className="stay-art">⌂</span>
              <div>
                <h2>{booking.hotelName}</h2>
                <p>
                  {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)} · {booking.nights} night
                  {booking.nights === 1 ? '' : 's'}
                </p>
                <p className="muted">
                  Check-in {booking.checkInTime} · Check-out {booking.checkOutTime}
                </p>
              </div>
            </div>
          )}
          {bookingType === 'hotel' &&
            booking.rooms?.map((room, index) => (
              <div className="room-detail" key={index}>
                <div>
                  <strong>{room.roomLabel}</strong>
                  <span>
                    {room.roomType} · {room.adults} adults
                    {room.childrenAges.length ? ` · ${room.childrenAges.length} children` : ''}
                  </span>
                </div>
                <strong>{formatMoney(room.totalMinor, booking.currency)}</strong>
              </div>
            ))}
          {bookingType === 'flight' && booking.passengers?.length ? (
            <div className="passenger-list">
              <h3>Passengers</h3>
              {booking.passengers.map((passenger, index) => (
                <div className="room-detail" key={index}>
                  <div>
                    <strong>
                      {passenger.firstName} {passenger.lastName}
                    </strong>
                    <span>
                      {passenger.type}
                      {passenger.ticketNumber ? ` · Ticket ${passenger.ticketNumber}` : ''}
                    </span>
                  </div>
                  <span>
                    {passenger.extraBags} extra bag{passenger.extraBags === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </section>
        <aside className="card detail-card total-card">
          <p className="eyebrow">PAYMENT SUMMARY</p>
          <div className="summary-line">
            <span>Booking total</span>
            <strong>{formatMoney(booking.totalMinor, booking.currency)}</strong>
          </div>
          <div className="summary-line">
            <span>Payment</span>
            <span className={`status-pill status-${booking.payment?.status ?? booking.status}`}>
              {(booking.payment?.status ?? booking.status).replaceAll('_', ' ')}
            </span>
          </div>
          {booking.payment?.refunds?.map((refund) => (
            <div className="refund-row" key={refund.id}>
              <span>Refund · {formatMoney(refund.amountMinor, booking.currency)}</span>
              <strong className={`refund-${refund.status.toLowerCase()}`}>{refund.status}</strong>
            </div>
          ))}
          {booking.cancellation && (
            <div className="refund-row">
              <span>Refund due</span>
              <strong>{formatMoney(booking.cancellation.refundMinor, booking.currency)}</strong>
            </div>
          )}
          {booking.status === 'pending_payment' && (
            <>
              <div className="summary-divider" />
              <Link className="button button-primary full-width" href={`/checkout/${bookingType}/${bookingId}`}>
                Continue checkout
              </Link>
            </>
          )}
          {booking.status === 'confirmed' && !confirmation && (
            <>
              <div className="summary-divider" />
              <p className="muted small">Cancellation availability and refund amounts depend on the saved policy.</p>
              {!preview ? (
                <button
                  className="button button-secondary full-width"
                  disabled={actionBusy}
                  onClick={showCancellationPreview}
                >
                  {actionBusy ? 'Checking policy…' : 'Preview cancellation refund'}
                </button>
              ) : (
                <div className="cancel-preview">
                  <p className="eyebrow">REFUND PREVIEW</p>
                  <strong className="preview-amount">
                    {formatMoney(preview.refundMinor, preview.currency || booking.currency)}
                  </strong>
                  {typeof preview.refundPercent === 'number' && (
                    <p>{preview.refundPercent}% of the booking total under the cancellation policy.</p>
                  )}
                  <div className="preview-actions">
                    <button className="button button-danger" disabled={actionBusy} onClick={cancelBooking}>
                      {actionBusy ? 'Cancelling…' : 'Confirm cancellation'}
                    </button>
                    <button className="text-button" onClick={() => setPreview(null)}>
                      Keep booking
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
