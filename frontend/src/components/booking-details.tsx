'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  BookingStatusBadge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  DetailList,
  ErrorState,
  LoadingState,
  PageHeader,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useConfirm,
  useToast,
  type Tone,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { BookingStatus } from '@/lib/api/types';
import { formatDate, formatDuration, formatMoney, formatTime, pluralize } from '@/lib/format';

/**
 * Person 3: one booking (FLT-23, FLT-25, FLT-26, HTL-17, HTL-20, HTL-21, PAY-03).
 * Also the confirmation page after payment (confirmation = true).
 */

type RefundPreview = {
  refundMinor: number;
  currency: string;
  refundPercent?: number;
  reason?: string;
};
type Refund = { id: string; amountMinor: number; status: 'Pending' | 'Refunded' | 'Failed'; reason?: string };
type Booking = {
  id: string;
  reference: string;
  status: BookingStatus;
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

const REFUND_TONE: Record<Refund['status'], Tone> = { Pending: 'signal', Refunded: 'success', Failed: 'danger' };

function paymentBadge(status: string): { label: string; tone: Tone } {
  const s = status.toLowerCase();
  if (s === 'succeeded' || s === 'paid') return { label: 'Paid', tone: 'success' };
  if (s.includes('refund')) return { label: 'Refunded', tone: 'info' };
  if (s.includes('fail')) return { label: 'Failed', tone: 'danger' };
  return { label: status.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase()), tone: 'signal' };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
  const toast = useToast();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setBooking(await api.get<Booking>(`/${bookingType}-bookings/${bookingId}`));
  }, [bookingId, bookingType]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    load()
      .catch((reason) => active && setLoadError(errorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load]);

  async function showCancellationPreview() {
    setActionBusy(true);
    setError('');
    try {
      setPreview(await api.get<RefundPreview>(`/${bookingType}-bookings/${bookingId}/cancellation-preview`));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setActionBusy(false);
    }
  }

  async function cancelBooking() {
    if (!booking || !preview) return;
    const ok = await confirm({
      title: 'Cancel this booking?',
      description: `You will get ${formatMoney(preview.refundMinor, preview.currency || booking.currency)} back. This cannot be undone.`,
      confirmLabel: 'Cancel booking',
      cancelLabel: 'Keep booking',
      tone: 'danger',
    });
    if (!ok) return;
    setActionBusy(true);
    setError('');
    try {
      await api.post(`/${bookingType}-bookings/${bookingId}/cancel`, {});
      setPreview(null);
      await load();
      toast.success('Booking cancelled. Your refund is on its way.');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setActionBusy(false);
    }
  }

  async function downloadTicket() {
    if (!booking) return;
    try {
      await api.download(`/flight-bookings/${bookingId}/e-ticket`, `e-ticket-${booking.reference}.pdf`);
    } catch (reason) {
      toast.error(errorMessage(reason));
    }
  }

  if (loading) return <LoadingState label="Loading your booking…" />;
  if (loadError || !booking)
    return (
      <ErrorState
        title="This booking could not be shown"
        message={loadError || 'It may have been removed.'}
        action={
          <ButtonLink href="/bookings" variant="secondary">
            Go to my bookings
          </ButtonLink>
        }
      />
    );

  const legs = booking.legs ?? [];
  const title =
    bookingType === 'flight' && legs.length
      ? `${legs[0].origin.iataCode} → ${legs[0].destination.iataCode}${legs.length === 2 ? ' and back' : ''}`
      : (booking.hotelName ?? 'Hotel stay');
  const canTicket = bookingType === 'flight' && (booking.status === 'confirmed' || booking.status === 'completed');

  return (
    <>
      <PageHeader
        title={title}
        back={{ href: '/bookings', label: 'My bookings' }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Reference <strong className="text-ink">{booking.reference}</strong>
            <BookingStatusBadge status={booking.status} />
          </span>
        }
        actions={
          canTicket && (
            <Button variant="secondary" onClick={() => void downloadTicket()}>
              Download e-ticket
            </Button>
          )
        }
      />

      {confirmation &&
        (booking.status === 'confirmed' ? (
          <Alert tone="success" title="Booking confirmed" className="mb-6">
            Keep your reference {booking.reference}.{' '}
            {bookingType === 'flight' ? 'Your e-ticket is ready to download.' : 'Show it at check-in.'}
          </Alert>
        ) : booking.status === 'pending_payment' ? (
          <Alert
            tone="signal"
            title="Your payment is still being confirmed"
            className="mb-6"
            action={
              <Button size="sm" variant="secondary" onClick={() => void load()}>
                Check again
              </Button>
            }
          >
            This usually takes a few seconds.
          </Alert>
        ) : null)}

      {error && (
        <Alert tone="danger" className="mb-6">
          {error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {bookingType === 'flight' ? (
            <>
              <Card>
                <CardHeader title={legs.length === 2 ? 'Flights' : 'Flight'} />
                <CardBody className="flex flex-col divide-y divide-line py-0">
                  {legs.map((leg, i) => (
                    <div key={`${leg.flightNumber}-${i}`} className="py-5">
                      <p className="text-sm text-ink-soft">
                        {legs.length === 2 ? (i === 0 ? 'Outbound' : 'Return') : 'Flight'}: {leg.airlineName}{' '}
                        {leg.flightNumber}, {leg.cabinClass}
                      </p>
                      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-4">
                        <div>
                          <p className="font-display text-4xl font-bold">{leg.origin.iataCode}</p>
                          <p className="text-sm text-ink-soft">{leg.origin.cityName}</p>
                          <p className="mt-1 font-semibold">{formatTime(leg.departureAt, leg.origin.timezone)}</p>
                          <p className="text-sm text-ink-soft">
                            {formatDate(leg.departureAt, { timeZone: leg.origin.timezone })}
                          </p>
                        </div>
                        <p className="pb-6 text-sm text-ink-soft">
                          {formatDuration(
                            (new Date(leg.arrivalAt).getTime() - new Date(leg.departureAt).getTime()) / 60000,
                          )}
                        </p>
                        <div className="text-right">
                          <p className="font-display text-4xl font-bold">{leg.destination.iataCode}</p>
                          <p className="text-sm text-ink-soft">{leg.destination.cityName}</p>
                          <p className="mt-1 font-semibold">{formatTime(leg.arrivalAt, leg.destination.timezone)}</p>
                          <p className="text-sm text-ink-soft">
                            {formatDate(leg.arrivalAt, { timeZone: leg.destination.timezone })}
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 text-sm text-ink-faint">Times are local at each airport.</p>
                    </div>
                  ))}
                </CardBody>
              </Card>

              {!!booking.passengers?.length && (
                <section>
                  <h2 className="mb-3 text-xl font-semibold">Passengers</h2>
                  <Table>
                    <THead>
                      <tr>
                        <TH>Name</TH>
                        <TH>Type</TH>
                        <TH>Ticket number</TH>
                        <TH className="text-right">Extra bags</TH>
                      </tr>
                    </THead>
                    <TBody>
                      {booking.passengers.map((p, i) => (
                        <TR key={i}>
                          <TD className="font-semibold">
                            {p.firstName} {p.lastName}
                          </TD>
                          <TD>{capitalize(p.type)}</TD>
                          <TD>{p.ticketNumber ?? '—'}</TD>
                          <TD className="text-right">{p.extraBags}</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </section>
              )}
            </>
          ) : (
            <>
              <Card>
                <CardHeader title="Your stay" />
                <CardBody>
                  <DetailList
                    items={[
                      {
                        label: 'Check-in',
                        value: `${formatDate(booking.checkIn)}${booking.checkInTime ? `, from ${booking.checkInTime}` : ''}`,
                      },
                      {
                        label: 'Check-out',
                        value: `${formatDate(booking.checkOut)}${booking.checkOutTime ? `, by ${booking.checkOutTime}` : ''}`,
                      },
                      { label: 'Nights', value: booking.nights ?? '—' },
                      { label: 'Guests', value: booking.guestCount ?? '—' },
                    ]}
                  />
                </CardBody>
              </Card>
              {!!booking.rooms?.length && (
                <section>
                  <h2 className="mb-3 text-xl font-semibold">Rooms</h2>
                  <Table>
                    <THead>
                      <tr>
                        <TH>Room</TH>
                        <TH>Type</TH>
                        <TH>Guests</TH>
                        <TH className="text-right">Total</TH>
                      </tr>
                    </THead>
                    <TBody>
                      {booking.rooms.map((r, i) => (
                        <TR key={i}>
                          <TD className="font-semibold">{r.roomLabel}</TD>
                          <TD>{r.roomType}</TD>
                          <TD>
                            {pluralize(r.adults, 'adult')}
                            {r.childrenAges.length ? `, ${pluralize(r.childrenAges.length, 'child', 'children')}` : ''}
                          </TD>
                          <TD className="text-right">{formatMoney(r.totalMinor, booking.currency)}</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title="Payment" />
            <CardBody className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-ink-soft">Total</span>
                <span className="text-2xl font-semibold">{formatMoney(booking.totalMinor, booking.currency)}</span>
              </div>
              {booking.payment && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-ink-soft">Payment</span>
                  <Badge tone={paymentBadge(booking.payment.status).tone}>
                    {paymentBadge(booking.payment.status).label}
                  </Badge>
                </div>
              )}
              {booking.payment?.refunds?.map((refund) => (
                <div key={refund.id} className="flex items-center justify-between gap-4">
                  <span className="text-ink-soft">Refund of {formatMoney(refund.amountMinor, booking.currency)}</span>
                  <Badge tone={REFUND_TONE[refund.status]}>{refund.status}</Badge>
                </div>
              ))}
              {booking.cancellation && !booking.payment?.refunds?.length && (
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-ink-soft">Refund due</span>
                  <span className="font-semibold">
                    {formatMoney(booking.cancellation.refundMinor, booking.currency)}
                  </span>
                </div>
              )}

              {booking.status === 'pending_payment' && (
                <ButtonLink href={`/checkout/${bookingType}/${bookingId}`} block>
                  Continue to checkout
                </ButtonLink>
              )}

              {booking.status === 'confirmed' && !confirmation && (
                <div className="border-t border-line pt-4">
                  {!preview ? (
                    <Button
                      variant="secondary"
                      block
                      loading={actionBusy}
                      onClick={() => void showCancellationPreview()}
                    >
                      See refund if I cancel
                    </Button>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div>
                        <p className="text-sm text-ink-soft">If you cancel now you get back</p>
                        <p className="font-display text-3xl font-bold">
                          {formatMoney(preview.refundMinor, preview.currency || booking.currency)}
                        </p>
                        {typeof preview.refundPercent === 'number' && (
                          <p className="text-sm text-ink-soft">
                            {`${preview.refundPercent}% of the total, under the ${bookingType === 'flight' ? 'airline' : 'hotel'}’s cancellation policy.`}
                          </p>
                        )}
                      </div>
                      <Button variant="danger" block loading={actionBusy} onClick={() => void cancelBooking()}>
                        Cancel booking
                      </Button>
                      <Button variant="ghost" block onClick={() => setPreview(null)}>
                        Keep booking
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}
