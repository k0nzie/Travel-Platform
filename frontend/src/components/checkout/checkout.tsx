'use client';

/**
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  STAND-IN — Person 3 owns the real checkout (FLT-22, HTL-18, PAY-01, PAY-02, PAY-04).
 *  Person 4 added this so held hotel reservations have somewhere to go while it is being built.
 *  Replace this whole file with the Stripe Elements version and KEEP THE SAME PROPS:
 *      <Checkout bookingType="hotel" bookingId={id} />
 *  It already uses the real backend flow: GET policies → accept policies → POST /payments.
 *  The only stand-in part is paying: it uses the backend's test-mode card endpoint
 *  (POST /payments/:id/test-confirm) instead of a Stripe card form.
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 */

import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  ClockIcon,
  DetailList,
  ErrorState,
  LoadingState,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

export type CheckoutBookingType = 'flight' | 'hotel';

interface CheckoutInfo {
  bookingType: CheckoutBookingType;
  bookingId: string;
  reference: string;
  amountMinor: number;
  currency: string;
  holdExpiresAt: string;
  policies: Record<string, unknown>;
}

interface StartedPayment {
  paymentId: string;
  clientSecret: string | null;
}

interface PaymentResult {
  id: string;
  status: 'pending' | 'failed' | 'canceled' | 'succeeded' | 'partially_refunded' | 'refunded';
  lastError: string | null;
}

interface Tier {
  minDays: number;
  refundPercent: number;
}

/** Seconds left on the 10-minute hold, ticking every second. */
function useSecondsLeft(until: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return until ? Math.max(0, Math.floor((Date.parse(until) - now) / 1000)) : 0;
}

function PolicySummary({ type, policies }: { type: CheckoutBookingType; policies: Record<string, unknown> }) {
  const tiers = (policies.cancellationTiers as Tier[] | undefined) ?? [];
  const before = type === 'hotel' ? 'check-in' : 'departure';
  const tierLines = [...tiers]
    .sort((a, b) => b.minDays - a.minDays)
    .map((t) => `${pluralize(t.minDays, 'day')}+ before ${before}: ${t.refundPercent}% refund`);
  return (
    <div className="flex flex-col gap-3 text-sm text-ink-soft">
      {type === 'hotel' && (
        <p>
          Check-in {formatDate(policies.checkIn as string)} from {(policies.checkInTime as string) || '—'}; check-out{' '}
          {formatDate(policies.checkOut as string)} by {(policies.checkOutTime as string) || '—'}.
        </p>
      )}
      {type === 'flight' && <p>The airline&apos;s baggage allowance and cancellation tiers apply to every flight.</p>}
      <div>
        <p className="font-semibold text-ink">Cancellation</p>
        {tierLines.length ? (
          <ul className="mt-1 list-disc pl-5">
            {tierLines.map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li>Closer than that: no refund.</li>
          </ul>
        ) : (
          <p className="mt-1">No refund on cancellation.</p>
        )}
      </div>
    </div>
  );
}

export function Checkout({ bookingType, bookingId }: { bookingType: CheckoutBookingType; bookingId: string }) {
  const { data, error, loading } = useApiQuery<CheckoutInfo>(`/bookings/${bookingType}/${bookingId}/policies`);
  const secondsLeft = useSecondsLeft(data?.holdExpiresAt);
  const [accepted, setAccepted] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const searchHref = bookingType === 'hotel' ? '/hotels' : '/flights';

  async function pay(paymentMethod: 'pm_card_visa' | 'pm_card_chargeDeclined') {
    if (!accepted) {
      setAcceptError('Tick the box to accept the policies before paying.');
      return;
    }
    setPaying(true);
    setPayError(null);
    try {
      await api.post(`/bookings/${bookingType}/${bookingId}/accept-policies`, { accept: true });
      const started = await api.post<StartedPayment>('/payments', { bookingType, bookingId });
      const result = await api.post<PaymentResult>(`/payments/${started.paymentId}/test-confirm`, { paymentMethod });
      if (result.status === 'succeeded') setPaid(true);
      else setPayError(`${result.lastError ?? 'Your card was declined.'} You can try again while the hold lasts.`);
    } catch (err) {
      setPayError(
        err instanceof ApiError && err.isNotFound
          ? 'Card payments are not available yet: the payment form is still being built.'
          : errorMessage(err),
      );
    } finally {
      setPaying(false);
    }
  }

  if (loading) return <LoadingState label="Loading your booking…" />;
  if (paid) {
    return (
      <Alert tone="success" title="Payment received" action={<ButtonLink href="/bookings">See my bookings</ButtonLink>}>
        Booking {data?.reference} is confirmed. A notification with the details is on its way.
      </Alert>
    );
  }
  if (error || !data || secondsLeft === 0) {
    const expired = !error || error.code === 'HOLD_EXPIRED';
    return (
      <ErrorState
        title={expired ? 'Your hold has expired' : 'This booking cannot be paid for'}
        message={
          expired
            ? 'The 10 minutes are up, so the reservation was released. Start a new booking to try again.'
            : error.message
        }
        action={<ButtonLink href={searchHref}>Search again</ButtonLink>}
      />
    );
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="flex flex-col gap-6">
        <Alert tone="signal" title={`Held for ${minutes}:${seconds}`}>
          Pay before the timer runs out, or the reservation is released.
        </Alert>
        <Card>
          <CardHeader title="Policies" description="Read them before paying." />
          <CardBody className="flex flex-col gap-4">
            <PolicySummary type={bookingType} policies={data.policies} />
            <Checkbox
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked);
                setAcceptError(null);
              }}
              invalid={!!acceptError}
              label="I accept the cancellation policy and the provider's terms"
            />
            {acceptError && (
              <p className="text-sm text-danger" role="alert">
                {acceptError}
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Pay" />
        <CardBody className="flex flex-col gap-4">
          <DetailList
            columns={1}
            items={[
              { label: 'Reference', value: <span className="font-display text-xl">{data.reference}</span> },
              { label: 'Total', value: <strong>{formatMoney(data.amountMinor, data.currency)}</strong> },
              {
                label: 'Hold ends',
                value: (
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon className="size-4" />
                    {new Date(data.holdExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                ),
              },
            ]}
          />
          {payError && <Alert tone="danger">{payError}</Alert>}
          <Button block loading={paying} onClick={() => pay('pm_card_visa')}>
            Pay {formatMoney(data.amountMinor, data.currency)} with test card
          </Button>
          <Button variant="ghost" size="sm" disabled={paying} onClick={() => pay('pm_card_chargeDeclined')}>
            Try a declined test card
          </Button>
          <p className="text-xs text-ink-soft">Test mode only. The card form comes with the full checkout.</p>
        </CardBody>
      </Card>
    </div>
  );
}
