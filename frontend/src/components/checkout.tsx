'use client';

import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Stripe as StripeClient } from '@stripe/stripe-js';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatMoney } from '@/lib/format';

type BookingType = 'flight' | 'hotel';
type CheckoutInfo = {
  reference: string;
  amountMinor: number;
  currency: string;
  holdExpiresAt: string;
  policies: unknown;
};
type PaymentIntentInfo = {
  paymentId: string;
  clientSecret: string;
  amountMinor: number;
  currency: string;
  holdExpiresAt: string;
};

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : Promise.resolve(null as unknown as StripeClient | null);

export function Checkout({ bookingType, bookingId }: { bookingType: BookingType; bookingId: string }) {
  const [checkout, setCheckout] = useState<CheckoutInfo | null>(null);
  const [intent, setIntent] = useState<PaymentIntentInfo | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get<CheckoutInfo>(`/bookings/${bookingType}/${bookingId}/policies`)
      .then((data) => {
        if (active) setCheckout(data);
      })
      .catch((reason) => {
        if (active) setError(errorMessage(reason));
      });
    return () => {
      active = false;
    };
  }, [bookingId, bookingType]);

  useEffect(() => {
    if (!checkout?.holdExpiresAt) return;
    const update = () =>
      setRemaining(Math.max(0, Math.floor((new Date(checkout.holdExpiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [checkout?.holdExpiresAt]);

  const timerText = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;

  async function startPayment() {
    if (!checkout || !accepted || remaining <= 0) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/bookings/${bookingType}/${bookingId}/accept-policies`, { accept: true });
      const next = await api.post<PaymentIntentInfo>('/payments', { bookingType, bookingId });
      setIntent(next);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function retryPayment() {
    if (!intent) return;
    setBusy(true);
    setError('');
    try {
      setIntent(await api.post<PaymentIntentInfo>(`/payments/${intent.paymentId}/retry`));
      setPaymentStatus('');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className="card success-card">
        <div className="success-icon">✓</div>
        <p className="eyebrow">PAYMENT CONFIRMED</p>
        <h1>You’re all set.</h1>
        <p>
          Your booking reference is <strong>{checkout?.reference}</strong>.
        </p>
        <div className="hero-actions">
          <Link className="button button-primary" href={`/confirmation/${bookingType}/${bookingId}`}>
            View confirmation
          </Link>
          <Link className="button button-secondary" href="/bookings">
            My bookings
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="checkout-layout">
      <section className="card checkout-main">
        <Link className="back-link" href="/bookings">
          ← My bookings
        </Link>
        <p className="eyebrow">SECURE CHECKOUT</p>
        <h1>Complete your {bookingType} booking</h1>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        {!checkout && !error && <p className="muted">Loading booking details…</p>}
        {checkout && (
          <>
            <div className={`hold-banner ${remaining === 0 ? 'hold-expired' : ''}`}>
              <span className="hold-pulse" />
              {remaining > 0 ? (
                <>
                  Your hold expires in <strong>{timerText}</strong>
                </>
              ) : (
                <strong>This hold has expired. Return to booking and choose availability again.</strong>
              )}
            </div>
            <h2>Booking policies</h2>
            <PolicyList policies={checkout.policies} />
            <label className="accept-row">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                disabled={remaining <= 0 || !!intent}
              />
              <span>I have read and accept the booking and cancellation policies.</span>
            </label>
            {!intent && (
              <button
                className="button button-primary full-width"
                onClick={startPayment}
                disabled={busy || !accepted || remaining <= 0}
              >
                {busy
                  ? 'Preparing secure payment…'
                  : `Continue to pay ${formatMoney(checkout.amountMinor, checkout.currency)}`}
              </button>
            )}
            {intent && (
              <>
                <div className="payment-heading">
                  <div>
                    <h2>Payment details</h2>
                    <p className="muted">Your card information is collected securely by Stripe.</p>
                  </div>
                  {paymentStatus && <span className="status-pill">{paymentStatus}</span>}
                </div>
                {stripePromise ? (
                  <Elements
                    key={intent.clientSecret}
                    stripe={stripePromise}
                    options={{
                      clientSecret: intent.clientSecret,
                      appearance: {
                        theme: 'stripe',
                        variables: {
                          colorPrimary: '#135c52',
                          borderRadius: '12px',
                          fontFamily: 'Inter, Arial, sans-serif',
                        },
                      },
                    }}
                  >
                    <StripePayment
                      paymentId={intent.paymentId}
                      onPaid={() => setDone(true)}
                      onStatus={setPaymentStatus}
                      onError={setError}
                    />
                  </Elements>
                ) : (
                  <div className="alert alert-error">
                    Add your Stripe publishable key to <code>frontend/.env.local</code> to enable card payment.
                  </div>
                )}
                {paymentStatus.toLowerCase().includes('fail') && (
                  <button className="button button-secondary" disabled={busy || remaining <= 0} onClick={retryPayment}>
                    {busy ? 'Retrying…' : 'Retry payment'}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </section>
      <aside className="card checkout-summary">
        <p className="eyebrow">YOUR RESERVATION</p>
        <p className="reference-label">Reference</p>
        <h2>{checkout?.reference ?? '—'}</h2>
        <div className="summary-divider" />
        <div className="summary-line">
          <span>Total due</span>
          <strong>{checkout ? formatMoney(checkout.amountMinor, checkout.currency) : '—'}</strong>
        </div>
        <p className="summary-footnote">
          Price is held until {formatDate(checkout?.holdExpiresAt)}. The server validates your reservation before
          payment.
        </p>
      </aside>
    </div>
  );
}

function PolicyList({ policies }: { policies: unknown }) {
  const rows = flattenPolicy(policies);
  if (!rows.length) return <p className="muted policy-empty">No additional provider policy details were supplied.</p>;
  return (
    <ul className="policy-list">
      {rows.map(([name, value], index) => (
        <li key={`${name}-${index}`}>
          <span className="policy-check">✓</span>
          <span>
            <strong>{name}</strong>
            {value ? `: ${value}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

function flattenPolicy(value: unknown, path = ''): [string, string][] {
  if (Array.isArray(value))
    return value.flatMap((item, index) => flattenPolicy(item, `${path}${path ? ' ' : ''}${index + 1}`));
  if (value && typeof value === 'object')
    return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
      flattenPolicy(item, `${path}${path ? ' · ' : ''}${key.replace(/([A-Z])/g, ' $1').toLowerCase()}`),
    );
  if (value === undefined || value === null || value === '') return [];
  return [[path || 'Policy', String(value)]];
}

function StripePayment({
  paymentId,
  onPaid,
  onError,
  onStatus,
}: {
  paymentId: string;
  onPaid: () => void;
  onError: (message: string) => void;
  onStatus: (status: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  async function pay() {
    if (!stripe || !elements) return;
    setBusy(true);
    onError('');
    const result = await stripe.confirmPayment({ elements, redirect: 'if_required' });
    setBusy(false);
    if (result.error) {
      onStatus('Payment failed');
      onError(result.error.message ?? 'Your payment could not be completed. Please retry.');
      return;
    }
    if (result.paymentIntent?.status === 'succeeded') {
      onStatus('Confirming booking…');
      try {
        const synced = await api.post<{ status?: string }>(`/payments/${paymentId}/sync`);
        if (synced.status && synced.status !== 'succeeded') {
          onStatus('Payment processing');
          return;
        }
        onStatus('Payment confirmed');
        onPaid();
      } catch (reason) {
        onStatus('Payment processing');
        onError(errorMessage(reason));
      }
    } else {
      onStatus(result.paymentIntent?.status ?? 'Payment processing');
    }
  }

  return (
    <form
      className="stripe-form"
      onSubmit={(event) => {
        event.preventDefault();
        void pay();
      }}
    >
      <PaymentElement />
      <button className="button button-primary full-width" type="submit" disabled={!stripe || busy}>
        {busy ? 'Confirming payment…' : 'Pay securely'}
      </button>
    </form>
  );
}
