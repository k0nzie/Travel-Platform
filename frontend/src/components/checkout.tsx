'use client';

import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  CheckCircleIcon,
  Checkbox,
  ErrorState,
  LoadingState,
  PageHeader,
  type Tone,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { formatDateTime, formatMoney } from '@/lib/format';
import { PolicySummary } from './bookings/policy-summary';

/**
 * Person 3: the shared checkout for flights and hotels (FLT-22, HTL-18, PAY-01, PAY-02).
 * 1. Show the held booking and its policies; the traveller must accept them (PAY-02).
 * 2. Start a Stripe PaymentIntent and collect the card with Stripe's Payment Element (PAY-01).
 * 3. After Stripe succeeds, sync with the backend, which confirms the booking.
 * The hold countdown comes from the server's holdExpiresAt.
 */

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

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

/** Stripe's card form, styled with our tokens so it matches the rest of the page. */
const stripeAppearance = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#0b7a75',
    colorText: '#13233a',
    colorDanger: '#b42318',
    borderRadius: '8px',
    fontFamily: 'Barlow, system-ui, sans-serif',
  },
};

function paymentTone(status: string): Tone {
  const s = status.toLowerCase();
  if (s.includes('fail')) return 'danger';
  if (s.includes('confirmed')) return 'success';
  return 'signal';
}

export function Checkout({ bookingType, bookingId }: { bookingType: BookingType; bookingId: string }) {
  const [checkout, setCheckout] = useState<CheckoutInfo | null>(null);
  const [intent, setIntent] = useState<PaymentIntentInfo | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');

  const noun = bookingType === 'flight' ? 'seats' : 'rooms';
  const searchHref = bookingType === 'flight' ? '/flights' : '/hotels';

  useEffect(() => {
    let active = true;
    api
      .get<CheckoutInfo>(`/bookings/${bookingType}/${bookingId}/policies`)
      .then((data) => active && setCheckout(data))
      .catch((reason) => active && setLoadError(errorMessage(reason)));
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

  const timerText = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const expired = !!checkout && remaining <= 0;

  async function startPayment() {
    if (!checkout || !accepted || expired) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/bookings/${bookingType}/${bookingId}/accept-policies`, { accept: true });
      setIntent(await api.post<PaymentIntentInfo>('/payments', { bookingType, bookingId }));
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
      <Card className="mx-auto max-w-xl text-center">
        <CardBody className="flex flex-col items-center py-10">
          <span className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircleIcon className="size-7" />
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold">Payment confirmed</h1>
          <p className="mt-2 text-ink-soft">
            Your booking <strong className="text-ink">{checkout?.reference}</strong> is confirmed. We have also sent it
            to your notifications.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <ButtonLink href={`/confirmation/${bookingType}/${bookingId}`}>View confirmation</ButtonLink>
            <ButtonLink href="/bookings" variant="secondary">
              My bookings
            </ButtonLink>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Checkout"
        description={`Read the policies, accept them, then pay to confirm your ${bookingType === 'flight' ? 'flight' : 'hotel stay'}.`}
        back={{ href: '/bookings', label: 'My bookings' }}
      />

      {loadError ? (
        <ErrorState
          title="This booking cannot be paid"
          message={loadError}
          action={
            <ButtonLink href="/bookings" variant="secondary">
              Go to my bookings
            </ButtonLink>
          }
        />
      ) : !checkout ? (
        <LoadingState label="Loading your booking…" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            {expired ? (
              <Alert
                tone="danger"
                title="This hold has expired"
                action={
                  <ButtonLink href={searchHref} size="sm" variant="secondary">
                    Search again
                  </ButtonLink>
                }
              >
                The {noun} were released. Search again to make a new booking.
              </Alert>
            ) : (
              <Alert tone="signal" title={`Your ${noun} are held for ${timerText}`}>
                Pay before the timer ends, or the {noun} go back on sale.
              </Alert>
            )}

            <Card>
              <CardHeader
                title="Policies"
                description="The rules that apply to this booking. Accept them to continue."
              />
              <CardBody className="flex flex-col gap-5">
                <PolicySummary bookingType={bookingType} policies={checkout.policies} currency={checkout.currency} />
                <Checkbox
                  label="I have read and accept the baggage, cancellation and booking policies"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  disabled={expired || !!intent}
                />
                {!intent && (
                  <Button
                    size="lg"
                    block
                    loading={busy}
                    disabled={!accepted || expired}
                    onClick={() => void startPayment()}
                  >
                    Continue to payment
                  </Button>
                )}
              </CardBody>
            </Card>

            {intent && (
              <Card>
                <CardHeader
                  title="Payment"
                  description="Your card details go straight to Stripe. We never see or store them."
                  actions={paymentStatus && <Badge tone={paymentTone(paymentStatus)}>{paymentStatus}</Badge>}
                />
                <CardBody className="flex flex-col gap-4">
                  {stripePromise ? (
                    <Elements
                      key={intent.clientSecret}
                      stripe={stripePromise}
                      options={{ clientSecret: intent.clientSecret, appearance: stripeAppearance }}
                    >
                      <StripePayment
                        paymentId={intent.paymentId}
                        amountLabel={formatMoney(intent.amountMinor, intent.currency)}
                        disabled={expired}
                        onPaid={() => setDone(true)}
                        onStatus={setPaymentStatus}
                        onError={setError}
                      />
                    </Elements>
                  ) : (
                    <Alert tone="danger" title="Card payment is not set up">
                      Add <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> to <code>frontend/.env.local</code> and
                      restart the frontend.
                    </Alert>
                  )}
                  {paymentStatus.toLowerCase().includes('fail') && (
                    <Button variant="secondary" loading={busy} disabled={expired} onClick={() => void retryPayment()}>
                      Try again
                    </Button>
                  )}
                </CardBody>
              </Card>
            )}

            {error && <Alert tone="danger">{error}</Alert>}
          </div>

          <aside className="lg:sticky lg:top-24">
            <Card>
              <CardBody>
                <p className="text-sm text-ink-soft">Booking reference</p>
                <p className="font-display text-3xl font-bold tracking-wide">{checkout.reference}</p>
                <div className="my-4 border-t-2 border-dashed border-line" />
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-ink-soft">Total to pay</span>
                  <span className="text-2xl font-semibold">{formatMoney(checkout.amountMinor, checkout.currency)}</span>
                </div>
                <p className="mt-3 text-sm text-ink-soft">
                  Held until {formatDateTime(checkout.holdExpiresAt)}. The price was calculated by the server and is
                  checked again before payment.
                </p>
              </CardBody>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}

function StripePayment({
  paymentId,
  amountLabel,
  disabled,
  onPaid,
  onError,
  onStatus,
}: {
  paymentId: string;
  amountLabel: string;
  disabled: boolean;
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
      onError(result.error.message ?? 'The payment did not go through. Check the card details and try again.');
      return;
    }
    if (result.paymentIntent?.status === 'succeeded') {
      onStatus('Confirming booking');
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
      onStatus('Payment processing');
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void pay();
      }}
    >
      <PaymentElement />
      <Button type="submit" size="lg" block loading={busy} disabled={!stripe || disabled}>
        Pay {amountLabel}
      </Button>
    </form>
  );
}
